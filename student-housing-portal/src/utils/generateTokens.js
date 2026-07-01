const jwt = require('jsonwebtoken');

/**
 * Generates a short-lived access token carrying the user's id and role.
 * @param {Object} user - mongoose User document
 */
const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m' }
  );
};

/**
 * Generates a long-lived refresh token carrying only the user's id.
 * @param {Object} user - mongoose User document
 */
const generateRefreshToken = (user) => {
  return jwt.sign(
    { id: user._id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES || '7d' }
  );
};

/**
 * Issues both tokens at once - convenience helper used by auth controller.
 */
const generateTokens = (user) => ({
  accessToken: generateAccessToken(user),
  refreshToken: generateRefreshToken(user),
});

module.exports = { generateAccessToken, generateRefreshToken, generateTokens };
