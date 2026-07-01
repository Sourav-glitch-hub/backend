const Report = require('../models/Report');
const Listing = require('../models/Listing');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');

// @desc    Report a listing as fake/misleading
// @route   POST /api/v1/reports
// @access  Private (student)
const createReport = asyncHandler(async (req, res) => {
  const { listingId, reason, description } = req.body;

  const listing = await Listing.findById(listingId);
  if (!listing) throw new ApiError(404, 'Listing not found');

  const report = await Report.create({
    listingId,
    reportedBy: req.user._id,
    reason,
    description,
  });

  res.status(201).json(new ApiResponse(201, report, 'Report submitted. Our team will review it shortly.'));
});

// @desc    Get reports submitted by the logged-in student
// @route   GET /api/v1/reports/my-reports
// @access  Private (student)
const getMyReports = asyncHandler(async (req, res) => {
  const reports = await Report.find({ reportedBy: req.user._id })
    .populate('listingId', 'title area rent images')
    .sort({ createdAt: -1 });

  res.status(200).json(new ApiResponse(200, reports, 'Your reports fetched successfully'));
});

module.exports = { createReport, getMyReports };
