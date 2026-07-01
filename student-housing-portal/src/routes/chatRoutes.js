const express = require('express');
const {
  startChat,
  getMyChats,
  getChatHistory,
  sendMessage,
  shareContact,
  shareLocation,
  markAsRead,
  blockChatUser,
  unblockChatUser,
} = require('../controllers/chatController');
const {
  startChatValidator,
  sendMessageValidator,
  shareContactValidator,
  shareLocationValidator,
  chatIdParamValidator,
} = require('../validators/chatValidator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const { uploadChatImage } = require('../middleware/upload');

const router = express.Router();

router.use(protect);

router.post('/', startChatValidator, validate, startChat);
router.get('/', getMyChats);
router.get('/:chatId/messages', chatIdParamValidator, validate, getChatHistory);
router.post('/:chatId/messages', uploadChatImage, sendMessageValidator, validate, sendMessage);
router.post('/:chatId/share-contact', shareContactValidator, validate, shareContact);
router.post('/:chatId/share-location', shareLocationValidator, validate, shareLocation);
router.patch('/:chatId/read', chatIdParamValidator, validate, markAsRead);
router.post('/:chatId/block', chatIdParamValidator, validate, blockChatUser);
router.post('/:chatId/unblock', chatIdParamValidator, validate, unblockChatUser);

module.exports = router;
