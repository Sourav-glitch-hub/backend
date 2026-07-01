const mongoose = require('mongoose');

const listingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    rent: {
      type: Number,
      required: [true, 'Rent is required'],
      min: [0, 'Rent cannot be negative'],
    },
    securityDeposit: {
      type: Number,
      default: 0,
      min: 0,
    },
    propertyType: {
      type: String,
      enum: ['PG', 'Mess', 'Rental Room', 'Flat', 'Hostel'],
      required: [true, 'Property type is required'],
    },
    roomType: {
      type: String,
      enum: ['Single', 'Double Sharing', 'Triple Sharing', 'Dormitory', 'NA'],
      default: 'NA',
    },
    genderPreference: {
      type: String,
      enum: ['Male', 'Female', 'Any'],
      default: 'Any',
    },
    foodAvailable: { type: Boolean, default: false },
    wifi: { type: Boolean, default: false },
    attachedBathroom: { type: Boolean, default: false },
    AC: { type: Boolean, default: false },

    availableSeats: {
      type: Number,
      default: 1,
      min: [0, 'Available seats cannot be negative'],
    },
    availableFrom: {
      type: Date,
      default: Date.now,
    },

    area: {
      type: String,
      required: [true, 'Area is required'],
      trim: true,
    },
    landmark: {
      type: String,
      trim: true,
    },

    // Approximate coordinates only - exact pin shared manually by owner in chat
    approximateLatitude: { type: Number },
    approximateLongitude: { type: Number },
    exactLocationHidden: { type: Boolean, default: true },

    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String, required: true },
      },
    ],

    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    status: {
      type: String,
      enum: ['available', 'occupied'],
      default: 'available',
    },

    // Admin moderation
    verified: { type: Boolean, default: false }, // admin-approved listing
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    rejectionReason: { type: String, default: '' },
    isActive: { type: Boolean, default: true }, // soft delete / removed by admin

    // Engagement
    interestedStudents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    viewsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Text index for keyword search across title/description/area/landmark
listingSchema.index({ title: 'text', description: 'text', area: 'text', landmark: 'text' });
// Compound indexes for common filters
listingSchema.index({ rent: 1 });
listingSchema.index({ propertyType: 1 });
listingSchema.index({ approvalStatus: 1, isActive: 1, status: 1 });
listingSchema.index({ ownerId: 1 });

module.exports = mongoose.model('Listing', listingSchema);
