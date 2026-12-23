const ApiError = require('../utils/ApiError');

const notFound = (req, _res, next) => {
  next(new ApiError(404, 'Route not found', [
    { field: 'route', message: `${req.method} ${req.originalUrl} is not available` }
  ]));
};

module.exports = notFound;
