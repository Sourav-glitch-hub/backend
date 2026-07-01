const mongoose = require('mongoose');

const favouriteSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Listing',
      required: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate favourites of the same listing by the same student
favouriteSchema.index({ studentId: 1, listingId: 1 }, { unique: true });

module.exports = mongoose.model('Favourite', favouriteSchema);
