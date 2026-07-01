const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const { generateTokens, generateAccessToken } = require('../utils/generateTokens');
const sendEmail = require('../utils/sendEmail');

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

/**
 * Helper: persist a refresh token on the user doc (supports multi-device)
 * and set it as an httpOnly cookie.
 */
const issueTokens = async (res, user) => {
  const { accessToken, refreshToken } = generateTokens(user);
  user.refreshTokens = user.refreshTokens || [];
  user.refreshTokens.push(refreshToken);
  await user.save({ validateBeforeSave: false });
  res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS);
  return { accessToken, refreshToken };
};

// @desc    Register a new student (must use official college email)
// @route   POST /api/v1/auth/register/student
// @access  Public
const registerStudent = asyncHandler(async (req, res) => {
  const { name, email, password, phone, studentDetails } = req.body;

  const existing = await User.findOne({ email });
  if (existing) throw new ApiError(409, 'An account with this email already exists');

  const user = await User.create({
    name,
    email,
    password,
    phone,
    role: 'student',
    studentDetails,
  });

  // Generate + email verification token (optional flow)
  const rawToken = user.generateEmailVerificationToken();
  await user.save({ validateBeforeSave: false });

  const verifyUrl = `${process.env.CLIENT_URL}/verify-email?token=${rawToken}`;
  await sendEmail({
    to: user.email,
    subject: 'Verify your GNIT Housing Portal account',
    html: `<p>Hi ${user.name},</p><p>Welcome to the GNIT Student Housing Portal. Please verify your email by clicking the link below:</p><p><a href="${verifyUrl}">Verify Email</a></p><p>This link expires in 24 hours.</p>`,
  });

  const { accessToken, refreshToken } = await issueTokens(res, user);

  res
    .status(201)
    .json(new ApiResponse(201, { user, accessToken, refreshToken }, 'Student registered successfully. Please verify your email.'));
});

// @desc    Register a new owner (pending admin verification)
// @route   POST /api/v1/auth/register/owner
// @access  Public
const registerOwner = asyncHandler(async (req, res) => {
  const { name, email, password, phone, ownerDetails } = req.body;

  const existing = await User.findOne({ email });
  if (existing) throw new ApiError(409, 'An account with this email already exists');

  const user = await User.create({
    name,
    email,
    password,
    phone,
    role: 'owner',
    ownerDetails: { ...ownerDetails, isVerified: false },
  });

  const rawToken = user.generateEmailVerificationToken();
  await user.save({ validateBeforeSave: false });

  const verifyUrl = `${process.env.CLIENT_URL}/verify-email?token=${rawToken}`;
  await sendEmail({
    to: user.email,
    subject: 'Verify your GNIT Housing Portal owner account',
    html: `<p>Hi ${user.name},</p><p>Thanks for registering as a property owner. Verify your email here:</p><p><a href="${verifyUrl}">Verify Email</a></p><p>Note: Your account also requires admin verification before you can list properties.</p>`,
  });

  const { accessToken, refreshToken } = await issueTokens(res, user);

  res
    .status(201)
    .json(
      new ApiResponse(
        201,
        { user, accessToken, refreshToken },
        'Owner registered successfully. Awaiting admin verification before listings can be published.'
      )
    );
});

// @desc    Login (any role)
// @route   POST /api/v1/auth/login
// @access  Public
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user) throw new ApiError(401, 'Invalid email or password');

  if (user.isBlocked) throw new ApiError(403, 'Your account has been blocked. Contact support.');

  const isMatch = await user.comparePassword(password);
  if (!isMatch) throw new ApiError(401, 'Invalid email or password');

  user.isOnline = true;
  const { accessToken, refreshToken } = await issueTokens(res, user);

  res.status(200).json(new ApiResponse(200, { user, accessToken, refreshToken }, 'Login successful'));
});

// @desc    Refresh access token using refresh token (cookie or body)
// @route   POST /api/v1/auth/refresh-token
// @access  Public
const refreshAccessToken = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!incomingToken) throw new ApiError(401, 'Refresh token missing');

  let decoded;
  try {
    decoded = jwt.verify(incomingToken, process.env.JWT_REFRESH_SECRET);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const user = await User.findById(decoded.id).select('+refreshTokens');
  if (!user) throw new ApiError(401, 'User not found');

  if (!user.refreshTokens || !user.refreshTokens.includes(incomingToken)) {
    throw new ApiError(401, 'Refresh token is not recognized. Please log in again.');
  }

  const accessToken = generateAccessToken(user);
  res.status(200).json(new ApiResponse(200, { accessToken }, 'Access token refreshed'));
});

// @desc    Logout - invalidate refresh token
// @route   POST /api/v1/auth/logout
// @access  Private
const logout = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.refreshToken || req.body?.refreshToken;

  if (incomingToken) {
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { refreshTokens: incomingToken },
    });
  }

  req.user.isOnline = false;
  req.user.lastSeen = new Date();
  await req.user.save({ validateBeforeSave: false });

  res.clearCookie('refreshToken', REFRESH_COOKIE_OPTIONS);
  res.status(200).json(new ApiResponse(200, null, 'Logged out successfully'));
});

// @desc    Verify email using token sent via email
// @route   POST /api/v1/auth/verify-email
// @access  Public
const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.body;
  if (!token) throw new ApiError(400, 'Verification token is required');

  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    emailVerificationToken: hashedToken,
    emailVerificationExpires: { $gt: Date.now() },
  }).select('+emailVerificationToken +emailVerificationExpires');

  if (!user) throw new ApiError(400, 'Verification link is invalid or has expired');

  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save({ validateBeforeSave: false });

  res.status(200).json(new ApiResponse(200, null, 'Email verified successfully'));
});

// @desc    Request password reset link
// @route   POST /api/v1/auth/forgot-password
// @access  Public
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  // Always respond with success to avoid leaking which emails are registered
  if (!user) {
    return res
      .status(200)
      .json(new ApiResponse(200, null, 'If an account exists with that email, a reset link has been sent.'));
  }

  const rawToken = user.generatePasswordResetToken();
  await user.save({ validateBeforeSave: false });

  const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${rawToken}`;
  await sendEmail({
    to: user.email,
    subject: 'Reset your GNIT Housing Portal password',
    html: `<p>Hi ${user.name},</p><p>You requested a password reset. Click below to set a new password. This link expires in 30 minutes.</p><p><a href="${resetUrl}">Reset Password</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
  });

  res
    .status(200)
    .json(new ApiResponse(200, null, 'If an account exists with that email, a reset link has been sent.'));
});

// @desc    Reset password using token
// @route   POST /api/v1/auth/reset-password
// @access  Public
const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) throw new ApiError(400, 'Reset link is invalid or has expired');

  user.password = password; // pre-save hook will hash it
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.refreshTokens = []; // invalidate all existing sessions for security
  await user.save();

  res.status(200).json(new ApiResponse(200, null, 'Password reset successfully. Please log in again.'));
});

module.exports = {
  registerStudent,
  registerOwner,
  login,
  refreshAccessToken,
  logout,
  verifyEmail,
  forgotPassword,
  resetPassword,
};
