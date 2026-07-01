const { body, query, param } = require('express-validator');

const createListingValidator = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 120 }),
  body('description').trim().notEmpty().withMessage('Description is required').isLength({ max: 3000 }),
  body('rent').isFloat({ min: 0 }).withMessage('Rent must be a positive number'),
  body('securityDeposit').optional().isFloat({ min: 0 }),
  body('propertyType')
    .isIn(['PG', 'Mess', 'Rental Room', 'Flat', 'Hostel'])
    .withMessage('Invalid property type'),
  body('roomType')
    .optional()
    .isIn(['Single', 'Double Sharing', 'Triple Sharing', 'Dormitory', 'NA']),
  body('genderPreference').optional().isIn(['Male', 'Female', 'Any']),
  body('foodAvailable').optional().isBoolean().toBoolean(),
  body('wifi').optional().isBoolean().toBoolean(),
  body('attachedBathroom').optional().isBoolean().toBoolean(),
  body('AC').optional().isBoolean().toBoolean(),
  body('availableSeats').optional().isInt({ min: 0 }),
  body('availableFrom').optional().isISO8601().toDate(),
  body('area').trim().notEmpty().withMessage('Area is required'),
  body('landmark').optional().trim(),
  body('approximateLatitude').optional().isFloat({ min: -90, max: 90 }),
  body('approximateLongitude').optional().isFloat({ min: -180, max: 180 }),
];

const updateListingValidator = [
  param('id').isMongoId().withMessage('Invalid listing id'),
  body('title').optional().trim().isLength({ max: 120 }),
  body('description').optional().trim().isLength({ max: 3000 }),
  body('rent').optional().isFloat({ min: 0 }),
  body('securityDeposit').optional().isFloat({ min: 0 }),
  body('propertyType').optional().isIn(['PG', 'Mess', 'Rental Room', 'Flat', 'Hostel']),
  body('roomType').optional().isIn(['Single', 'Double Sharing', 'Triple Sharing', 'Dormitory', 'NA']),
  body('genderPreference').optional().isIn(['Male', 'Female', 'Any']),
  body('availableSeats').optional().isInt({ min: 0 }),
  body('status').optional().isIn(['available', 'occupied']),
];

const listingIdParamValidator = [param('id').isMongoId().withMessage('Invalid listing id')];

const searchListingValidator = [
  query('area').optional().trim(),
  query('landmark').optional().trim(),
  query('minRent').optional().isFloat({ min: 0 }),
  query('maxRent').optional().isFloat({ min: 0 }),
  query('propertyType').optional().isIn(['PG', 'Mess', 'Rental Room', 'Flat', 'Hostel']),
  query('roomType').optional().isIn(['Single', 'Double Sharing', 'Triple Sharing', 'Dormitory', 'NA']),
  query('genderPreference').optional().isIn(['Male', 'Female', 'Any']),
  query('wifi').optional().isBoolean().toBoolean(),
  query('foodAvailable').optional().isBoolean().toBoolean(),
  query('AC').optional().isBoolean().toBoolean(),
  query('attachedBathroom').optional().isBoolean().toBoolean(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
];

module.exports = {
  createListingValidator,
  updateListingValidator,
  listingIdParamValidator,
  searchListingValidator,
};
