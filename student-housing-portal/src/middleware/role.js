const ApiError = require('../utils/ApiError');

/**
 * Restricts a route to specific roles. Must be used AFTER `protect`
 * so that req.user is already populated.
 *
 * Usage: router.post('/listings', protect, authorize('owner'), createListing)
 */
const authorize =
  (...allowedRoles) =>
  (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Not authorized. Please log in.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, `Role '${req.user.role}' is not permitted to perform this action.`)
      );
    }
    next();
  };

module.exports = authorize;
