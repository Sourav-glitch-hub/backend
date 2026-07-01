const express = require('express');
const { getMe, updateProfile, uploadProfilePhoto, submitVerificationDocs } = require('../controllers/userController');
const protect = require('../middleware/auth');
const authorize = require('../middleware/role');
const { uploadSingle, uploadVerificationDocs } = require('../middleware/upload');

const router = express.Router();

router.use(protect); // all routes below require authentication

router.get('/me', getMe);
router.patch('/me', updateProfile);
router.post('/me/photo', uploadSingle, uploadProfilePhoto);
router.post('/me/verification-docs', authorize('owner'), uploadVerificationDocs, submitVerificationDocs);

module.exports = router;
