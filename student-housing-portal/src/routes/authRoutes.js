const express = require('express');
const {
  registerStudent,
  registerOwner,
  login,
  refreshAccessToken,
  logout,
  verifyEmail,
  forgotPassword,
  resetPassword,
} = require('../controllers/authController');
const {
  registerStudentValidator,
  registerOwnerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
} = require('../validators/authValidator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/register/student', authLimiter, registerStudentValidator, validate, registerStudent);
router.post('/register/owner', authLimiter, registerOwnerValidator, validate, registerOwner);
router.post('/login', authLimiter, loginValidator, validate, login);
router.post('/refresh-token', refreshAccessToken);
router.post('/logout', protect, logout);
router.post('/verify-email', verifyEmail);
router.post('/forgot-password', authLimiter, forgotPasswordValidator, validate, forgotPassword);
router.post('/reset-password', authLimiter, resetPasswordValidator, validate, resetPassword);

module.exports = router;
