const express = require('express');
const {
  createListing,
  updateListing,
  deleteListing,
  permanentlyDeleteListing,
  addListingImages,
  removeListingImage,
  updateListingStatus,
  getListingById,
  getListings,
  getMyListings,
  markInterested,
  getInterestedStudents,
} = require('../controllers/listingController');
const {
  createListingValidator,
  updateListingValidator,
  listingIdParamValidator,
  searchListingValidator,
} = require('../validators/listingValidator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const authorize = require('../middleware/role');
const { uploadMultiple } = require('../middleware/upload');

const router = express.Router();

// ---------- Public routes (optionalAuth not strictly required, kept simple) ----------
router.get('/', searchListingValidator, validate, getListings);

// ---------- Owner-only routes (must come before /:id to avoid route clash) ----------
router.get('/my-listings', protect, authorize('owner'), getMyListings);

router.post(
  '/',
  protect,
  authorize('owner'),
  uploadMultiple,
  createListingValidator,
  validate,
  createListing
);

router.patch('/:id', protect, authorize('owner', 'admin'), updateListingValidator, validate, updateListing);
router.delete('/:id', protect, authorize('owner', 'admin'), listingIdParamValidator, validate, deleteListing);
router.delete(
  '/:id/permanent',
  protect,
  authorize('admin'),
  listingIdParamValidator,
  validate,
  permanentlyDeleteListing
);

router.post(
  '/:id/images',
  protect,
  authorize('owner'),
  listingIdParamValidator,
  validate,
  uploadMultiple,
  addListingImages
);
router.delete(
  '/:id/images/:imageId',
  protect,
  authorize('owner'),
  listingIdParamValidator,
  validate,
  removeListingImage
);

router.patch('/:id/status', protect, authorize('owner'), listingIdParamValidator, validate, updateListingStatus);

router.post('/:id/interested', protect, authorize('student'), listingIdParamValidator, validate, markInterested);
router.get(
  '/:id/interested-students',
  protect,
  authorize('owner', 'admin'),
  listingIdParamValidator,
  validate,
  getInterestedStudents
);

// Public single listing fetch - kept last so it doesn't swallow the routes above
router.get('/:id', listingIdParamValidator, validate, getListingById);

module.exports = router;
