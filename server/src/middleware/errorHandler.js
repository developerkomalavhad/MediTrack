const env = require('../config/env');
const { failure } = require('../utils/responses');

const errorHandler = (err, _req, res, _next) => {
  const statusCode = Number.isInteger(err.statusCode) ? err.statusCode : 500;
  const isServerError = statusCode >= 500;
  const message = isServerError ? 'Operation failed' : err.message || 'Operation failed';
  const errors =
    Array.isArray(err.errors) && err.errors.length > 0
      ? err.errors
      : isServerError && env.nodeEnv === 'development'
        ? [{ field: 'server', message: err.message }]
        : [];

  if (isServerError) {
    console.error(err);
  }

  return failure(res, { statusCode, message, errors });
};

module.exports = errorHandler;
