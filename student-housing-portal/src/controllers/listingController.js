const Listing = require('../models/Listing');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const cloudinary = require('../config/cloudinary');
const { uploadBufferToCloudinary } = require('./userController');

// @desc    Create a new listing
// @route   POST /api/v1/listings
// @access  Private (owner, must be admin-verified)
const createListing = asyncHandler(async (req, res) => {
  if (!req.user.ownerDetails?.isVerified) {
    throw new ApiError(
      403,
      'Your owner account must be verified by an admin before you can create listings'
    );
  }

  let images = [];
  if (req.files && req.files.length > 0) {
    for (const file of req.files) {
      const result = await uploadBufferToCloudinary(file.buffer, 'gnit-housing/listings');
      images.push({ url: result.secure_url, publicId: result.public_id });
    }
  }

  const listing = await Listing.create({
    ...req.body,
    images,
    ownerId: req.user._id,
    approvalStatus: 'pending', // every new listing requires admin approval
    verified: false,
  });

  res
    .status(201)
    .json(new ApiResponse(201, listing, 'Listing created successfully. Awaiting admin approval.'));
});

// @desc    Update a listing (owner of listing only)
// @route   PATCH /api/v1/listings/:id
// @access  Private (owner)
const updateListing = asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Listing not found');

  if (listing.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new ApiError(403, 'You are not authorized to update this listing');
  }

  const editableFields = [
    'title',
    'description',
    'rent',
    'securityDeposit',
    'propertyType',
    'roomType',
    'genderPreference',
    'foodAvailable',
    'wifi',
    'attachedBathroom',
    'AC',
    'availableSeats',
    'availableFrom',
    'area',
    'landmark',
    'approximateLatitude',
    'approximateLongitude',
  ];

  editableFields.forEach((field) => {
    if (req.body[field] !== undefined) listing[field] = req.body[field];
  });

  // Any substantive edit by the owner should be re-reviewed by admin
  if (req.user.role === 'owner') {
    listing.approvalStatus = 'pending';
    listing.verified = false;
  }

  await listing.save();

  res.status(200).json(new ApiResponse(200, listing, 'Listing updated successfully'));
});

// @desc    Delete a listing (soft delete) - owner or admin
// @route   DELETE /api/v1/listings/:id
// @access  Private (owner/admin)
const deleteListing = asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Listing not found');

  if (listing.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new ApiError(403, 'You are not authorized to delete this listing');
  }

  listing.isActive = false;
  await listing.save();

  res.status(200).json(new ApiResponse(200, null, 'Listing deleted successfully'));
});

// @desc    Permanently remove listing + Cloudinary images (admin only - fake listing cleanup)
// @route   DELETE /api/v1/listings/:id/permanent
// @access  Private (admin)
const permanentlyDeleteListing = asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Listing not found');

  for (const img of listing.images) {
    await cloudinary.uploader.destroy(img.publicId).catch(() => null);
  }

  await listing.deleteOne();

  res.status(200).json(new ApiResponse(200, null, 'Listing permanently removed'));
});

// @desc    Add more images to an existing listing
// @route   POST /api/v1/listings/:id/images
// @access  Private (owner)
const addListingImages = asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Listing not found');

  if (listing.ownerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'You are not authorized to modify this listing');
  }

  if (!req.files || req.files.length === 0) throw new ApiError(400, 'No images provided');

  for (const file of req.files) {
    const result = await uploadBufferToCloudinary(file.buffer, 'gnit-housing/listings');
    listing.images.push({ url: result.secure_url, publicId: result.public_id });
  }

  await listing.save();

  res.status(200).json(new ApiResponse(200, listing, 'Images added successfully'));
});

// @desc    Remove a single image from a listing
// @route   DELETE /api/v1/listings/:id/images/:imageId
// @access  Private (owner)
const removeListingImage = asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Listing not found');

  if (listing.ownerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'You are not authorized to modify this listing');
  }

  const image = listing.images.id(req.params.imageId);
  if (!image) throw new ApiError(404, 'Image not found on this listing');

  await cloudinary.uploader.destroy(image.publicId).catch(() => null);
  image.deleteOne();
  await listing.save();

  res.status(200).json(new ApiResponse(200, listing, 'Image removed successfully'));
});

// @desc    Mark listing available/occupied
// @route   PATCH /api/v1/listings/:id/status
// @access  Private (owner)
const updateListingStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['available', 'occupied'].includes(status)) {
    throw new ApiError(400, "Status must be 'available' or 'occupied'");
  }

  const listing = await Listing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Listing not found');

  if (listing.ownerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'You are not authorized to modify this listing');
  }

  listing.status = status;
  await listing.save();

  res.status(200).json(new ApiResponse(200, listing, `Listing marked as ${status}`));
});

// @desc    Get single listing by id (public, only approved+active shown to non-owners)
// @route   GET /api/v1/listings/:id
// @access  Public
const getListingById = asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id).populate(
    'ownerId',
    'name phone profilePhoto ownerDetails.isVerified ownerDetails.businessName'
  );

  if (!listing || !listing.isActive) throw new ApiError(404, 'Listing not found');

  const isOwnerOrAdmin =
    req.user && (req.user.role === 'admin' || listing.ownerId._id.toString() === req.user._id.toString());

  if (!isOwnerOrAdmin && listing.approvalStatus !== 'approved') {
    throw new ApiError(404, 'Listing not found');
  }

  // Increment view count (fire and forget)
  listing.viewsCount += 1;
  listing.save({ validateBeforeSave: false }).catch(() => null);

  res.status(200).json(new ApiResponse(200, listing, 'Listing fetched successfully'));
});

// @desc    Browse/search/filter listings with pagination
// @route   GET /api/v1/listings
// @access  Public
const getListings = asyncHandler(async (req, res) => {
  const {
    keyword,
    area,
    landmark,
    minRent,
    maxRent,
    propertyType,
    roomType,
    genderPreference,
    wifi,
    foodAvailable,
    AC,
    attachedBathroom,
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    order = 'desc',
  } = req.query;

  const filter = { isActive: true, approvalStatus: 'approved' };

  // Admins can view all listings regardless of approval status via ?all=true
  if (req.user?.role === 'admin' && req.query.all === 'true') {
    delete filter.approvalStatus;
  }

  if (keyword) filter.$text = { $search: keyword };
  if (area) filter.area = { $regex: area, $options: 'i' };
  if (landmark) filter.landmark = { $regex: landmark, $options: 'i' };
  if (propertyType) filter.propertyType = propertyType;
  if (roomType) filter.roomType = roomType;
  if (genderPreference) filter.genderPreference = genderPreference;
  if (wifi !== undefined) filter.wifi = wifi === 'true';
  if (foodAvailable !== undefined) filter.foodAvailable = foodAvailable === 'true';
  if (AC !== undefined) filter.AC = AC === 'true';
  if (attachedBathroom !== undefined) filter.attachedBathroom = attachedBathroom === 'true';

  if (minRent || maxRent) {
    filter.rent = {};
    if (minRent) filter.rent.$gte = Number(minRent);
    if (maxRent) filter.rent.$lte = Number(maxRent);
  }

  const pageNum = Math.max(Number(page), 1);
  const limitNum = Math.min(Number(limit), 100);
  const skip = (pageNum - 1) * limitNum;

  const sortOrder = order === 'asc' ? 1 : -1;
  const sortOptions = { [sortBy]: sortOrder };

  const [listings, total] = await Promise.all([
    Listing.find(filter)
      .populate('ownerId', 'name phone profilePhoto ownerDetails.isVerified')
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNum),
    Listing.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        listings,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        },
      },
      'Listings fetched successfully'
    )
  );
});

// @desc    Get all listings created by the logged-in owner
// @route   GET /api/v1/listings/my-listings
// @access  Private (owner)
const getMyListings = asyncHandler(async (req, res) => {
  const listings = await Listing.find({ ownerId: req.user._id, isActive: true }).sort({ createdAt: -1 });
  res.status(200).json(new ApiResponse(200, listings, 'Your listings fetched successfully'));
});

// @desc    Student expresses interest in a listing (auto-tracked when chat starts, but also exposed directly)
// @route   POST /api/v1/listings/:id/interested
// @access  Private (student)
const markInterested = asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Listing not found');

  if (!listing.interestedStudents.includes(req.user._id)) {
    listing.interestedStudents.push(req.user._id);
    await listing.save({ validateBeforeSave: false });
  }

  res.status(200).json(new ApiResponse(200, null, 'Marked as interested'));
});

// @desc    Owner views students interested in their listing
// @route   GET /api/v1/listings/:id/interested-students
// @access  Private (owner)
const getInterestedStudents = asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id).populate(
    'interestedStudents',
    'name email phone profilePhoto studentDetails'
  );

  if (!listing) throw new ApiError(404, 'Listing not found');

  if (listing.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new ApiError(403, 'You are not authorized to view this information');
  }

  res
    .status(200)
    .json(new ApiResponse(200, listing.interestedStudents, 'Interested students fetched successfully'));
});

module.exports = {
  createListing,
  updateListing,
  deleteListing,
  permanentlyDeleteListing,
  addListingImages,
  removeListingImage,
  updateListingStatus,
  getListingById,
  getListings,
  getMyListings,
  markInterested,
  getInterestedStudents,
};
