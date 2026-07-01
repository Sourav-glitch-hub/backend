const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    chatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Chat',
      required: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    messageType: {
      type: String,
      enum: ['text', 'image', 'contact', 'location'],
      default: 'text',
    },
    text: {
      type: String,
      trim: true,
      maxlength: [2000, 'Message cannot exceed 2000 characters'],
    },
    image: {
      url: { type: String },
      publicId: { type: String },
    },
    // Sent only when owner manually decides to share contact details
    sharedContact: {
      phone: { type: String },
    },
    // Sent only when owner manually decides to share exact location
    sharedLocation: {
      latitude: { type: Number },
      longitude: { type: Number },
      label: { type: String },
    },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
  },
  { timestamps: true }
);

messageSchema.index({ chatId: 1, createdAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
