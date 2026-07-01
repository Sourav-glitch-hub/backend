const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Chat = require('../models/Chat');
const Message = require('../models/Message');

/**
 * Authenticates an incoming socket connection using the JWT access token
 * passed via `socket.handshake.auth.token`.
 */
const socketAuthMiddleware = async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
    if (!token) return next(new Error('Authentication token missing'));

    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) return next(new Error('User not found'));
    if (user.isBlocked) return next(new Error('User is blocked'));

    socket.user = user;
    next();
  } catch (err) {
    next(new Error('Invalid or expired token'));
  }
};

/**
 * Registers all Socket.IO event handlers. Called once from server.js with
 * the io instance.
 */
const registerSocketHandlers = (io) => {
  io.use(socketAuthMiddleware);

  io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();
    console.log(`[Socket.IO] User connected: ${userId} (${socket.user.role})`);

    // Mark user online and join their personal room (for cross-device notifications)
    socket.join(`user:${userId}`);
    await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() });
    socket.broadcast.emit('user_online', { userId });

    // ---------- Join a specific chat room ----------
    socket.on('join_chat', async ({ chatId }) => {
      try {
        const chat = await Chat.findById(chatId);
        if (!chat) return socket.emit('error_message', { message: 'Chat not found' });

        const isParticipant = chat.participants.some((p) => p.toString() === userId);
        if (!isParticipant) return socket.emit('error_message', { message: 'Not authorized for this chat' });

        socket.join(`chat:${chatId}`);
        socket.emit('joined_chat', { chatId });
      } catch (err) {
        socket.emit('error_message', { message: 'Failed to join chat' });
      }
    });

    socket.on('leave_chat', ({ chatId }) => {
      socket.leave(`chat:${chatId}`);
    });

    // ---------- Send message in real-time ----------
    socket.on('send_message', async (payload, callback) => {
      try {
        const { chatId, messageType = 'text', text, sharedContact, sharedLocation } = payload;

        const chat = await Chat.findById(chatId);
        if (!chat) throw new Error('Chat not found');

        const isParticipant = chat.participants.some((p) => p.toString() === userId);
        if (!isParticipant) throw new Error('Not authorized for this chat');

        if (chat.blockedBy.length > 0) {
          throw new Error('This conversation is blocked');
        }

        // Only owners may send contact/location share messages
        if ((messageType === 'contact' || messageType === 'location') && socket.user.role !== 'owner') {
          throw new Error('Only the property owner can share contact or location details');
        }

        const message = await Message.create({
          chatId,
          senderId: userId,
          messageType,
          text: messageType === 'text' ? text : undefined,
          sharedContact: messageType === 'contact' ? sharedContact : undefined,
          sharedLocation: messageType === 'location' ? sharedLocation : undefined,
        });

        chat.lastMessage = message._id;
        chat.lastMessageAt = new Date();
        await chat.save();

        io.to(`chat:${chatId}`).emit('new_message', message);
        if (callback) callback({ success: true, message });
      } catch (err) {
        if (callback) callback({ success: false, error: err.message });
        else socket.emit('error_message', { message: err.message });
      }
    });

    // ---------- Typing indicator ----------
    socket.on('typing', ({ chatId }) => {
      socket.to(`chat:${chatId}`).emit('typing', { chatId, userId });
    });

    socket.on('stop_typing', ({ chatId }) => {
      socket.to(`chat:${chatId}`).emit('stop_typing', { chatId, userId });
    });

    // ---------- Read receipts ----------
    socket.on('mark_read', async ({ chatId }) => {
      try {
        await Message.updateMany(
          { chatId, senderId: { $ne: userId }, isRead: false },
          { isRead: true, readAt: new Date() }
        );
        io.to(`chat:${chatId}`).emit('messages_read', { chatId, readBy: userId });
      } catch (err) {
        socket.emit('error_message', { message: 'Failed to mark messages as read' });
      }
    });

    // ---------- Disconnect ----------
    socket.on('disconnect', async () => {
      console.log(`[Socket.IO] User disconnected: ${userId}`);
      await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });
      socket.broadcast.emit('user_offline', { userId, lastSeen: new Date() });
    });
  });
};

module.exports = registerSocketHandlers;
