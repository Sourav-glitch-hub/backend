const mongoose = require('mongoose');

/**
 * Represents a one-to-one conversation between a student and an owner,
 * optionally linked to a specific listing for context.
 */
const chatSchema = new mongoose.Schema(
  {
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
    ],
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Listing',
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
    },
    lastMessageAt: { type: Date, default: Date.now },

    // Per-user block list - if either party blocks, messaging is disabled
    blockedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

// Ensure quick lookup of a chat between two specific participants (+ listing)
chatSchema.index({ participants: 1 });
chatSchema.index({ listingId: 1 });

module.exports = mongoose.model('Chat', chatSchema);
