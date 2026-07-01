const { body, param } = require('express-validator');

const startChatValidator = [
  body('ownerId').isMongoId().withMessage('Valid owner id is required'),
  body('listingId').optional().isMongoId().withMessage('Invalid listing id'),
];

const sendMessageValidator = [
  param('chatId').isMongoId().withMessage('Invalid chat id'),
  body('messageType').optional().isIn(['text', 'image', 'contact', 'location']),
  body('text').optional().trim().isLength({ max: 2000 }),
];

const shareContactValidator = [
  param('chatId').isMongoId().withMessage('Invalid chat id'),
  body('phone').matches(/^[0-9]{10}$/).withMessage('Phone must be a valid 10-digit number'),
];

const shareLocationValidator = [
  param('chatId').isMongoId().withMessage('Invalid chat id'),
  body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Valid latitude is required'),
  body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Valid longitude is required'),
  body('label').optional().trim(),
];

const chatIdParamValidator = [param('chatId').isMongoId().withMessage('Invalid chat id')];

module.exports = {
  startChatValidator,
  sendMessageValidator,
  shareContactValidator,
  shareLocationValidator,
  chatIdParamValidator,
};
