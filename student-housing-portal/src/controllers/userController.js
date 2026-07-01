const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const cloudinary = require('../config/cloudinary');

/**
 * Uploads a buffer to Cloudinary using an upload_stream (works with Multer memoryStorage).
 */
const uploadBufferToCloudinary = (buffer, folder) =>
  new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream({ folder, resource_type: 'image' }, (error, result) => {
      if (error) return reject(error);
      resolve(result);
    });
    require('stream').Readable.from(buffer).pipe(uploadStream);
  });

// @desc    Get currently logged-in user's profile
// @route   GET /api/v1/users/me
// @access  Private
const getMe = asyncHandler(async (req, res) => {
  res.status(200).json(new ApiResponse(200, req.user, 'Profile fetched successfully'));
});

// @desc    Update profile details (name, phone, student/owner specific fields)
// @route   PATCH /api/v1/users/me
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = ['name', 'phone'];
  const updates = {};

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  if (req.user.role === 'student' && req.body.studentDetails) {
    updates.studentDetails = { ...req.user.studentDetails?.toObject?.(), ...req.body.studentDetails };
  }

  if (req.user.role === 'owner' && req.body.ownerDetails) {
    // Owners cannot self-toggle isVerified - only admin can
    const { isVerified, ...safeOwnerDetails } = req.body.ownerDetails;
    updates.ownerDetails = { ...req.user.ownerDetails?.toObject?.(), ...safeOwnerDetails };
  }

  const updatedUser = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  });

  res.status(200).json(new ApiResponse(200, updatedUser, 'Profile updated successfully'));
});

// @desc    Upload/update profile photo
// @route   POST /api/v1/users/me/photo
// @access  Private
const uploadProfilePhoto = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'No image file provided');

  // Remove previous photo from Cloudinary if it exists
  if (req.user.profilePhoto?.publicId) {
    await cloudinary.uploader.destroy(req.user.profilePhoto.publicId).catch(() => null);
  }

  const result = await uploadBufferToCloudinary(req.file.buffer, 'gnit-housing/profile-photos');

  req.user.profilePhoto = { url: result.secure_url, publicId: result.public_id };
  await req.user.save({ validateBeforeSave: false });

  res.status(200).json(new ApiResponse(200, req.user, 'Profile photo updated successfully'));
});

// @desc    Owner submits verification documents for admin review
// @route   POST /api/v1/users/me/verification-docs
// @access  Private (owner)
const submitVerificationDocs = asyncHandler(async (req, res) => {
  if (!req.files || req.files.length === 0) {
    throw new ApiError(400, 'At least one document image is required');
  }

  const uploadedDocs = [];
  for (const file of req.files) {
    const result = await uploadBufferToCloudinary(file.buffer, 'gnit-housing/owner-verification');
    uploadedDocs.push({ url: result.secure_url, publicId: result.public_id });
  }

  req.user.ownerDetails.verificationDocs.push(...uploadedDocs);
  await req.user.save({ validateBeforeSave: false });

  res
    .status(200)
    .json(new ApiResponse(200, req.user, 'Verification documents submitted. Awaiting admin review.'));
});

module.exports = { getMe, updateProfile, uploadProfilePhoto, submitVerificationDocs, uploadBufferToCloudinary };
