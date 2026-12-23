const success = (res, { statusCode = 200, message = 'Operation successful', data = {}, meta = null } = {}) =>
  res.status(statusCode).json({
    success: true,
    message,
    data,
    meta,
    timestamp: new Date().toISOString()
  });

const failure = (res, { statusCode = 500, message = 'Operation failed', errors = [] }) =>
  res.status(statusCode).json({
    success: false,
    message,
    data: null,
    errors,
    timestamp: new Date().toISOString()
  });

module.exports = { success, failure };
