const ApiError = require('../utils/ApiError');

/**
 * Catches any request that didn't match a defined route and forwards
 * a 404 ApiError to the centralized error handler.
 */
const notFound = (req, _res, next) => {
  next(new ApiError(404, `Route not found - ${req.originalUrl}`));
};

module.exports = notFound;
