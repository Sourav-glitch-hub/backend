const User = require('../models/User');
const Listing = require('../models/Listing');
const Report = require('../models/Report');
const Chat = require('../models/Chat');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const cloudinary = require('../config/cloudinary');

// @desc    Admin dashboard summary
// @route   GET /api/v1/admin/dashboard
// @access  Private (admin)
const getDashboard = asyncHandler(async (_req, res) => {
  const [
    totalStudents,
    totalOwners,
    verifiedOwners,
    totalListings,
    pendingListings,
    approvedListings,
    occupiedListings,
    totalReports,
    pendingReports,
    blockedUsers,
    totalChats,
  ] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'owner' }),
    User.countDocuments({ role: 'owner', 'ownerDetails.isVerified': true }),
    Listing.countDocuments({ isActive: true }),
    Listing.countDocuments({ isActive: true, approvalStatus: 'pending' }),
    Listing.countDocuments({ isActive: true, approvalStatus: 'approved' }),
    Listing.countDocuments({ isActive: true, status: 'occupied' }),
    Report.countDocuments({}),
    Report.countDocuments({ status: 'pending' }),
    User.countDocuments({ isBlocked: true }),
    Chat.countDocuments({}),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        users: { totalStudents, totalOwners, verifiedOwners, blockedUsers },
        listings: { totalListings, pendingListings, approvedListings, occupiedListings },
        reports: { totalReports, pendingReports },
        engagement: { totalChats },
      },
      'Dashboard data fetched successfully'
    )
  );
});

// @desc    List all students (with optional search/pagination)
// @route   GET /api/v1/admin/students
// @access  Private (admin)
const getAllStudents = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search } = req.query;
  const filter = { role: 'student' };
  if (search) filter.$or = [{ name: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];

  const skip = (Number(page) - 1) * Number(limit);
  const [students, total] = await Promise.all([
    User.find(filter).skip(skip).limit(Number(limit)).sort({ createdAt: -1 }),
    User.countDocuments(filter),
  ]);

  res
    .status(200)
    .json(new ApiResponse(200, { students, total, page: Number(page), limit: Number(limit) }, 'Students fetched'));
});

// @desc    List all owners (with optional search/pagination)
// @route   GET /api/v1/admin/owners
// @access  Private (admin)
const getAllOwners = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search, verified } = req.query;
  const filter = { role: 'owner' };
  if (search) filter.$or = [{ name: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
  if (verified !== undefined) filter['ownerDetails.isVerified'] = verified === 'true';

  const skip = (Number(page) - 1) * Number(limit);
  const [owners, total] = await Promise.all([
    User.find(filter).skip(skip).limit(Number(limit)).sort({ createdAt: -1 }),
    User.countDocuments(filter),
  ]);

  res
    .status(200)
    .json(new ApiResponse(200, { owners, total, page: Number(page), limit: Number(limit) }, 'Owners fetched'));
});

// @desc    Verify an owner account (unlocks listing creation)
// @route   PATCH /api/v1/admin/owners/:id/verify
// @access  Private (admin)
const verifyOwner = asyncHandler(async (req, res) => {
  const owner = await User.findOne({ _id: req.params.id, role: 'owner' });
  if (!owner) throw new ApiError(404, 'Owner not found');

  owner.ownerDetails.isVerified = true;
  await owner.save({ validateBeforeSave: false });

  res.status(200).json(new ApiResponse(200, owner, 'Owner verified successfully'));
});

// @desc    Revoke owner verification
// @route   PATCH /api/v1/admin/owners/:id/unverify
// @access  Private (admin)
const unverifyOwner = asyncHandler(async (req, res) => {
  const owner = await User.findOne({ _id: req.params.id, role: 'owner' });
  if (!owner) throw new ApiError(404, 'Owner not found');

  owner.ownerDetails.isVerified = false;
  await owner.save({ validateBeforeSave: false });

  res.status(200).json(new ApiResponse(200, owner, 'Owner verification revoked'));
});

// @desc    Block any user (student or owner)
// @route   PATCH /api/v1/admin/users/:id/block
// @access  Private (admin)
const blockUser = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  if (user.role === 'admin') throw new ApiError(400, 'Cannot block an admin account');

  user.isBlocked = true;
  user.blockedReason = reason || 'Violation of platform policy';
  user.refreshTokens = []; // force logout everywhere
  await user.save({ validateBeforeSave: false });

  res.status(200).json(new ApiResponse(200, user, 'User blocked successfully'));
});

// @desc    Unblock a user
// @route   PATCH /api/v1/admin/users/:id/unblock
// @access  Private (admin)
const unblockUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');

  user.isBlocked = false;
  user.blockedReason = '';
  await user.save({ validateBeforeSave: false });

  res.status(200).json(new ApiResponse(200, user, 'User unblocked successfully'));
});

// @desc    Get all listings pending approval
// @route   GET /api/v1/admin/listings/pending
// @access  Private (admin)
const getPendingListings = asyncHandler(async (req, res) => {
  const listings = await Listing.find({ approvalStatus: 'pending', isActive: true })
    .populate('ownerId', 'name email phone ownerDetails.isVerified')
    .sort({ createdAt: 1 });

  res.status(200).json(new ApiResponse(200, listings, 'Pending listings fetched'));
});

// @desc    Approve a listing
// @route   PATCH /api/v1/admin/listings/:id/approve
// @access  Private (admin)
const approveListing = asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Listing not found');

  listing.approvalStatus = 'approved';
  listing.verified = true;
  listing.rejectionReason = '';
  await listing.save();

  res.status(200).json(new ApiResponse(200, listing, 'Listing approved successfully'));
});

// @desc    Reject a listing with reason
// @route   PATCH /api/v1/admin/listings/:id/reject
// @access  Private (admin)
const rejectListing = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const listing = await Listing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Listing not found');

  listing.approvalStatus = 'rejected';
  listing.verified = false;
  listing.rejectionReason = reason || 'Did not meet platform guidelines';
  await listing.save();

  res.status(200).json(new ApiResponse(200, listing, 'Listing rejected'));
});

// @desc    Remove a fake listing entirely (deletes Cloudinary images too)
// @route   DELETE /api/v1/admin/listings/:id
// @access  Private (admin)
const removeFakeListing = asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Listing not found');

  for (const img of listing.images) {
    await cloudinary.uploader.destroy(img.publicId).catch(() => null);
  }
  await listing.deleteOne();

  // Mark any related reports as action_taken
  await Report.updateMany(
    { listingId: req.params.id, status: 'pending' },
    { status: 'action_taken', adminNote: 'Listing removed by admin', reviewedAt: new Date() }
  );

  res.status(200).json(new ApiResponse(200, null, 'Fake listing removed successfully'));
});

// @desc    Get all reports (filterable by status)
// @route   GET /api/v1/admin/reports
// @access  Private (admin)
const getAllReports = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (status) filter.status = status;

  const skip = (Number(page) - 1) * Number(limit);
  const [reports, total] = await Promise.all([
    Report.find(filter)
      .populate('listingId', 'title area rent images ownerId')
      .populate('reportedBy', 'name email')
      .skip(skip)
      .limit(Number(limit))
      .sort({ createdAt: -1 }),
    Report.countDocuments(filter),
  ]);

  res
    .status(200)
    .json(new ApiResponse(200, { reports, total, page: Number(page), limit: Number(limit) }, 'Reports fetched'));
});

// @desc    Review a report (mark reviewed/dismissed/action_taken)
// @route   PATCH /api/v1/admin/reports/:id
// @access  Private (admin)
const reviewReport = asyncHandler(async (req, res) => {
  const { status, adminNote } = req.body;
  const report = await Report.findById(req.params.id);
  if (!report) throw new ApiError(404, 'Report not found');

  report.status = status;
  report.adminNote = adminNote || '';
  report.reviewedBy = req.user._id;
  report.reviewedAt = new Date();
  await report.save();

  res.status(200).json(new ApiResponse(200, report, 'Report updated successfully'));
});

// @desc    Platform analytics (basic aggregations - extend as needed)
// @route   GET /api/v1/admin/analytics
// @access  Private (admin)
const getAnalytics = asyncHandler(async (_req, res) => {
  const listingsByType = await Listing.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$propertyType', count: { $sum: 1 } } },
  ]);

  const listingsByArea = await Listing.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$area', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 10 },
  ]);

  const avgRentByType = await Listing.aggregate([
    { $match: { isActive: true, approvalStatus: 'approved' } },
    { $group: { _id: '$propertyType', avgRent: { $avg: '$rent' } } },
  ]);

  const newUsersLast30Days = await User.countDocuments({
    createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
  });

  const topReportedListings = await Report.aggregate([
    { $group: { _id: '$listingId', reportCount: { $sum: 1 } } },
    { $sort: { reportCount: -1 } },
    { $limit: 5 },
    {
      $lookup: {
        from: 'listings',
        localField: '_id',
        foreignField: '_id',
        as: 'listing',
      },
    },
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      { listingsByType, listingsByArea, avgRentByType, newUsersLast30Days, topReportedListings },
      'Analytics fetched successfully'
    )
  );
});

module.exports = {
  getDashboard,
  getAllStudents,
  getAllOwners,
  verifyOwner,
  unverifyOwner,
  blockUser,
  unblockUser,
  getPendingListings,
  approveListing,
  rejectListing,
  removeFakeListing,
  getAllReports,
  reviewReport,
  getAnalytics,
};
