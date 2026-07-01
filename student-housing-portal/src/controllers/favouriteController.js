const Favourite = require('../models/Favourite');
const Listing = require('../models/Listing');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');

// @desc    Save a listing to favourites
// @route   POST /api/v1/favourites/:listingId
// @access  Private (student)
const addFavourite = asyncHandler(async (req, res) => {
  const { listingId } = req.params;

  const listing = await Listing.findById(listingId);
  if (!listing || !listing.isActive) throw new ApiError(404, 'Listing not found');

  const existing = await Favourite.findOne({ studentId: req.user._id, listingId });
  if (existing) {
    return res.status(200).json(new ApiResponse(200, existing, 'Listing already in favourites'));
  }

  const favourite = await Favourite.create({ studentId: req.user._id, listingId });
  res.status(201).json(new ApiResponse(201, favourite, 'Listing added to favourites'));
});

// @desc    Remove a listing from favourites
// @route   DELETE /api/v1/favourites/:listingId
// @access  Private (student)
const removeFavourite = asyncHandler(async (req, res) => {
  const { listingId } = req.params;

  const result = await Favourite.findOneAndDelete({ studentId: req.user._id, listingId });
  if (!result) throw new ApiError(404, 'Favourite not found');

  res.status(200).json(new ApiResponse(200, null, 'Listing removed from favourites'));
});

// @desc    Get all favourites for the logged-in student
// @route   GET /api/v1/favourites
// @access  Private (student)
const getMyFavourites = asyncHandler(async (req, res) => {
  const favourites = await Favourite.find({ studentId: req.user._id })
    .populate({
      path: 'listingId',
      match: { isActive: true },
      populate: { path: 'ownerId', select: 'name phone profilePhoto' },
    })
    .sort({ createdAt: -1 });

  // Filter out favourites whose listing was deleted (populate returns null)
  const validFavourites = favourites.filter((f) => f.listingId !== null);

  res.status(200).json(new ApiResponse(200, validFavourites, 'Favourites fetched successfully'));
});

module.exports = { addFavourite, removeFavourite, getMyFavourites };
