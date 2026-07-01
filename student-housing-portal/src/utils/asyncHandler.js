/**
 * Wraps an async Express route/controller function and forwards any
 * rejected promise / thrown error to the centralized error handler,
 * removing the need for repetitive try/catch blocks in controllers.
 *
 * @param {Function} requestHandler - async (req, res, next) => {}
 */
const asyncHandler = (requestHandler) => (req, res, next) => {
  Promise.resolve(requestHandler(req, res, next)).catch(next);
};

module.exports = asyncHandler;
