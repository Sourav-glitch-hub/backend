const Chat = require('../models/Chat');
const Message = require('../models/Message');
const User = require('../models/User');
const Listing = require('../models/Listing');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const cloudinary = require('../config/cloudinary');
const { uploadBufferToCloudinary } = require('./userController');

/**
 * Emits a socket.io event to all sockets in a chat room, if io is available.
 * The io instance is attached to the Express app in server.js.
 */
const emitToChat = (req, chatId, event, payload) => {
  const io = req.app.get('io');
  if (io) io.to(`chat:${chatId}`).emit(event, payload);
};

// @desc    Start (or fetch existing) one-to-one chat between student and owner
// @route   POST /api/v1/chats
// @access  Private (student initiates; owner can also re-open)
const startChat = asyncHandler(async (req, res) => {
  const { ownerId, listingId } = req.body;

  const otherUser = await User.findById(ownerId);
  if (!otherUser) throw new ApiError(404, 'Owner not found');

  if (req.user._id.toString() === ownerId) {
    throw new ApiError(400, 'You cannot start a chat with yourself');
  }

  const query = {
    participants: { $all: [req.user._id, ownerId], $size: 2 },
  };
  if (listingId) query.listingId = listingId;

  let chat = await Chat.findOne(query);

  if (!chat) {
    chat = await Chat.create({
      participants: [req.user._id, ownerId],
      listingId: listingId || undefined,
    });

    // Track interest automatically when a student starts a chat about a listing
    if (listingId) {
      await Listing.findByIdAndUpdate(listingId, { $addToSet: { interestedStudents: req.user._id } });
    }
  }

  res.status(200).json(new ApiResponse(200, chat, 'Chat ready'));
});

// @desc    Get all chats for the logged-in user
// @route   GET /api/v1/chats
// @access  Private
const getMyChats = asyncHandler(async (req, res) => {
  const chats = await Chat.find({ participants: req.user._id })
    .populate('participants', 'name profilePhoto role isOnline lastSeen')
    .populate('listingId', 'title images rent')
    .populate('lastMessage')
    .sort({ lastMessageAt: -1 });

  res.status(200).json(new ApiResponse(200, chats, 'Chats fetched successfully'));
});

/** Helper: verify the requesting user belongs to the chat and isn't blocked */
const getAuthorizedChat = async (chatId, userId) => {
  const chat = await Chat.findById(chatId);
  if (!chat) throw new ApiError(404, 'Chat not found');

  if (!chat.participants.some((p) => p.toString() === userId.toString())) {
    throw new ApiError(403, 'You are not a participant of this chat');
  }

  if (chat.blockedBy.some((id) => id.toString() === userId.toString())) {
    throw new ApiError(403, 'You have blocked this conversation. Unblock to continue chatting.');
  }

  const otherParticipant = chat.blockedBy.find((id) => id.toString() !== userId.toString());
  if (otherParticipant) {
    throw new ApiError(403, 'The other user has blocked this conversation.');
  }

  return chat;
};

// @desc    Get message history for a chat (paginated)
// @route   GET /api/v1/chats/:chatId/messages
// @access  Private
const getChatHistory = asyncHandler(async (req, res) => {
  const chat = await getAuthorizedChat(req.params.chatId, req.user._id);

  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Number(req.query.limit) || 30, 100);
  const skip = (page - 1) * limit;

  const [messages, total] = await Promise.all([
    Message.find({ chatId: chat._id }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Message.countDocuments({ chatId: chat._id }),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        messages: messages.reverse(), // chronological order
        pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
      },
      'Chat history fetched successfully'
    )
  );
});

// @desc    Send a text/image message (REST fallback; primary path is Socket.IO)
// @route   POST /api/v1/chats/:chatId/messages
// @access  Private
const sendMessage = asyncHandler(async (req, res) => {
  const chat = await getAuthorizedChat(req.params.chatId, req.user._id);
  const { text, messageType = 'text' } = req.body;

  let image;
  if (messageType === 'image') {
    if (!req.file) throw new ApiError(400, 'Image file is required for image messages');
    const result = await uploadBufferToCloudinary(req.file.buffer, 'gnit-housing/chat-images');
    image = { url: result.secure_url, publicId: result.public_id };
  } else if (!text || !text.trim()) {
    throw new ApiError(400, 'Message text cannot be empty');
  }

  const message = await Message.create({
    chatId: chat._id,
    senderId: req.user._id,
    messageType,
    text: messageType === 'text' ? text : undefined,
    image,
  });

  chat.lastMessage = message._id;
  chat.lastMessageAt = new Date();
  await chat.save();

  emitToChat(req, chat._id, 'new_message', message);

  res.status(201).json(new ApiResponse(201, message, 'Message sent successfully'));
});

// @desc    Owner manually shares phone number after conversation
// @route   POST /api/v1/chats/:chatId/share-contact
// @access  Private (owner)
const shareContact = asyncHandler(async (req, res) => {
  const chat = await getAuthorizedChat(req.params.chatId, req.user._id);

  if (req.user.role !== 'owner') {
    throw new ApiError(403, 'Only property owners can share contact details');
  }

  const { phone } = req.body;

  const message = await Message.create({
    chatId: chat._id,
    senderId: req.user._id,
    messageType: 'contact',
    sharedContact: { phone },
  });

  chat.lastMessage = message._id;
  chat.lastMessageAt = new Date();
  await chat.save();

  emitToChat(req, chat._id, 'new_message', message);

  res.status(201).json(new ApiResponse(201, message, 'Contact shared successfully'));
});

// @desc    Owner manually shares exact Google Map location after conversation
// @route   POST /api/v1/chats/:chatId/share-location
// @access  Private (owner)
const shareLocation = asyncHandler(async (req, res) => {
  const chat = await getAuthorizedChat(req.params.chatId, req.user._id);

  if (req.user.role !== 'owner') {
    throw new ApiError(403, 'Only property owners can share the exact location');
  }

  const { latitude, longitude, label } = req.body;

  const message = await Message.create({
    chatId: chat._id,
    senderId: req.user._id,
    messageType: 'location',
    sharedLocation: { latitude, longitude, label },
  });

  chat.lastMessage = message._id;
  chat.lastMessageAt = new Date();
  await chat.save();

  emitToChat(req, chat._id, 'new_message', message);

  res.status(201).json(new ApiResponse(201, message, 'Location shared successfully'));
});

// @desc    Mark all messages in a chat as read by the current user
// @route   PATCH /api/v1/chats/:chatId/read
// @access  Private
const markAsRead = asyncHandler(async (req, res) => {
  const chat = await getAuthorizedChat(req.params.chatId, req.user._id);

  await Message.updateMany(
    { chatId: chat._id, senderId: { $ne: req.user._id }, isRead: false },
    { isRead: true, readAt: new Date() }
  );

  emitToChat(req, chat._id, 'messages_read', { chatId: chat._id, readBy: req.user._id });

  res.status(200).json(new ApiResponse(200, null, 'Messages marked as read'));
});

// @desc    Block the other participant in a chat
// @route   POST /api/v1/chats/:chatId/block
// @access  Private
const blockChatUser = asyncHandler(async (req, res) => {
  const chat = await Chat.findById(req.params.chatId);
  if (!chat) throw new ApiError(404, 'Chat not found');

  if (!chat.participants.some((p) => p.toString() === req.user._id.toString())) {
    throw new ApiError(403, 'You are not a participant of this chat');
  }

  if (!chat.blockedBy.some((id) => id.toString() === req.user._id.toString())) {
    chat.blockedBy.push(req.user._id);
    await chat.save();
  }

  res.status(200).json(new ApiResponse(200, chat, 'User blocked for this conversation'));
});

// @desc    Unblock the other participant in a chat
// @route   POST /api/v1/chats/:chatId/unblock
// @access  Private
const unblockChatUser = asyncHandler(async (req, res) => {
  const chat = await Chat.findById(req.params.chatId);
  if (!chat) throw new ApiError(404, 'Chat not found');

  chat.blockedBy = chat.blockedBy.filter((id) => id.toString() !== req.user._id.toString());
  await chat.save();

  res.status(200).json(new ApiResponse(200, chat, 'User unblocked'));
});

module.exports = {
  startChat,
  getMyChats,
  getChatHistory,
  sendMessage,
  shareContact,
  shareLocation,
  markAsRead,
  blockChatUser,
  unblockChatUser,
};
