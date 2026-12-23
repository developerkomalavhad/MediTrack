const express = require('express');
const { success } = require('../utils/responses');
const ApiError = require('../utils/ApiError');
const { verifyDatabaseConnection } = require('../config/database');

const router = express.Router();

router.get('/health', (_req, res) => {
  return success(res, {
    message: 'MediTrack API is healthy',
    data: {
      service: 'meditrack-api',
      status: 'healthy'
    }
  });
});

router.get('/health/ready', async (_req, res, next) => {
  try {
    await verifyDatabaseConnection();
    return success(res, {
      message: 'MediTrack API is ready',
      data: {
        service: 'meditrack-api',
        status: 'ready',
        database: 'connected'
      }
    });
  } catch {
    return next(new ApiError(503, 'Database unavailable'));
  }
});

module.exports = router;
