const { body, param } = require('express-validator');

const createReportValidator = [
  body('listingId').isMongoId().withMessage('Valid listing id is required'),
  body('reason')
    .isIn([
      'Fake Listing',
      'Misleading Information',
      'Already Rented',
      'Inappropriate Content',
      'Owner Unresponsive',
      'Other',
    ])
    .withMessage('Invalid report reason'),
  body('description').optional().trim().isLength({ max: 1000 }),
];

const reviewReportValidator = [
  param('id').isMongoId().withMessage('Invalid report id'),
  body('status').isIn(['reviewed', 'dismissed', 'action_taken']).withMessage('Invalid status'),
  body('adminNote').optional().trim().isLength({ max: 1000 }),
];

module.exports = { createReportValidator, reviewReportValidator };
