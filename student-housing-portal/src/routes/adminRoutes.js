const express = require('express');
const { param, body } = require('express-validator');
const {
  getDashboard,
  getAllStudents,
  getAllOwners,
  verifyOwner,
  unverifyOwner,
  blockUser,
  unblockUser,
  getPendingListings,
  approveListing,
  rejectListing,
  removeFakeListing,
  getAllReports,
  reviewReport,
  getAnalytics,
} = require('../controllers/adminController');
const { reviewReportValidator } = require('../validators/reportValidator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const authorize = require('../middleware/role');

const router = express.Router();

router.use(protect, authorize('admin')); // every route below is admin-only

const mongoIdParam = (name) => [param(name).isMongoId().withMessage(`Invalid ${name}`)];

// Dashboard & analytics
router.get('/dashboard', getDashboard);
router.get('/analytics', getAnalytics);

// Student & owner management
router.get('/students', getAllStudents);
router.get('/owners', getAllOwners);
router.patch('/owners/:id/verify', mongoIdParam('id'), validate, verifyOwner);
router.patch('/owners/:id/unverify', mongoIdParam('id'), validate, unverifyOwner);

// Block / unblock any user
router.patch(
  '/users/:id/block',
  mongoIdParam('id'),
  body('reason').optional().trim().isLength({ max: 300 }),
  validate,
  blockUser
);
router.patch('/users/:id/unblock', mongoIdParam('id'), validate, unblockUser);

// Listing moderation
router.get('/listings/pending', getPendingListings);
router.patch('/listings/:id/approve', mongoIdParam('id'), validate, approveListing);
router.patch(
  '/listings/:id/reject',
  mongoIdParam('id'),
  body('reason').optional().trim().isLength({ max: 500 }),
  validate,
  rejectListing
);
router.delete('/listings/:id', mongoIdParam('id'), validate, removeFakeListing);

// Reports
router.get('/reports', getAllReports);
router.patch('/reports/:id', reviewReportValidator, validate, reviewReport);

module.exports = router;
