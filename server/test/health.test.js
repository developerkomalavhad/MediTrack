jest.mock('../src/config/database', () => ({
  verifyDatabaseConnection: jest.fn()
}));

const request = require('supertest');
const app = require('../src/app');
const { verifyDatabaseConnection } = require('../src/config/database');

afterEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

describe('GET /api/v1/health', () => {
  it('returns the standardized success response', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.objectContaining({
      success: true,
      message: 'MediTrack API is healthy',
      data: expect.objectContaining({
        service: 'meditrack-api',
        status: 'healthy'
      }),
      meta: null
    }));
    expect(response.body.timestamp).toEqual(expect.any(String));
  });

  it('remains healthy when the database is unavailable', async () => {
    verifyDatabaseConnection.mockRejectedValue(
      new Error('Database connection failed')
    );

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(verifyDatabaseConnection).not.toHaveBeenCalled();
  });
});

describe('GET /api/v1/health/ready', () => {
  it('returns a standardized success response when the database is connected', async () => {
    verifyDatabaseConnection.mockResolvedValue({ connected: true });

    const response = await request(app).get('/api/v1/health/ready');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.objectContaining({
      success: true,
      message: 'MediTrack API is ready',
      data: {
        service: 'meditrack-api',
        status: 'ready',
        database: 'connected'
      },
      meta: null
    }));
    expect(response.body.timestamp).toEqual(expect.any(String));
    expect(verifyDatabaseConnection).toHaveBeenCalledTimes(1);
  });

  it('returns a sanitized standardized 503 response when the database is unavailable', async () => {
    const sensitiveError = 'ER_ACCESS_DENIED_ERROR DB_PASSWORD=must-not-leak';
    verifyDatabaseConnection.mockRejectedValue(new Error(sensitiveError));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).get('/api/v1/health/ready');
    const responseBody = JSON.stringify(response.body);

    expect(response.status).toBe(503);
    expect(response.body).toEqual(expect.objectContaining({
      success: false,
      message: 'Operation failed',
      data: null
    }));
    expect(Array.isArray(response.body.errors)).toBe(true);
    expect(response.body.timestamp).toEqual(expect.any(String));
    expect(responseBody).not.toContain(sensitiveError);
    expect(responseBody).not.toContain('DB_PASSWORD');
    expect(responseBody).not.toContain('ER_ACCESS_DENIED_ERROR');
    expect(verifyDatabaseConnection).toHaveBeenCalledTimes(1);
  });
});

describe('unknown route', () => {
  it('returns the standardized error response', async () => {
    const response = await request(app).get('/api/v1/not-a-route');

    expect(response.status).toBe(404);
    expect(response.body).toEqual(expect.objectContaining({
      success: false,
      message: 'Route not found',
      data: null
    }));
    expect(Array.isArray(response.body.errors)).toBe(true);
    expect(response.body.timestamp).toEqual(expect.any(String));
  });
});
