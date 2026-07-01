const ApiError = require('../utils/ApiError');

/**
 * Centralized error-handling middleware. Converts known error types
 * (Mongoose, JWT, Multer) into ApiError instances, then returns a
 * consistent JSON error response.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  let error = err;

  // Normalize non-ApiError errors into ApiError
  if (!(error instanceof ApiError)) {
    let statusCode = error.statusCode || 500;
    let message = error.message || 'Internal Server Error';
    let errors = [];

    // Mongoose bad ObjectId
    if (error.name === 'CastError') {
      statusCode = 400;
      message = `Invalid value for field '${error.path}'`;
    }

    // Mongoose duplicate key
    if (error.code === 11000) {
      statusCode = 409;
      const field = Object.keys(error.keyValue || {}).join(', ');
      message = `Duplicate value for field: ${field}`;
    }

    // Mongoose validation error
    if (error.name === 'ValidationError') {
      statusCode = 422;
      errors = Object.values(error.errors).map((e) => ({ field: e.path, message: e.message }));
      message = 'Validation failed';
    }

    // Multer file size / upload errors
    if (error.name === 'MulterError') {
      statusCode = 400;
      message = error.message;
    }

    // JWT errors (fallback, most are already handled in auth middleware)
    if (error.name === 'JsonWebTokenError') {
      statusCode = 401;
      message = 'Invalid token';
    }
    if (error.name === 'TokenExpiredError') {
      statusCode = 401;
      message = 'Token expired';
    }

    error = new ApiError(statusCode, message, errors, error.stack);
  }

  const response = {
    success: false,
    message: error.message,
    errors: error.errors && error.errors.length ? error.errors : undefined,
    // Stack trace only in development for debugging
    stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
  };

  if (process.env.NODE_ENV === 'development') {
    console.error(`[Error] ${req.method} ${req.originalUrl} -> ${error.statusCode}: ${error.message}`);
  }

  res.status(error.statusCode || 500).json(response);
};

module.exports = errorHandler;
