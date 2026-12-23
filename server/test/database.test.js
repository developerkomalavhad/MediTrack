const mockConnection = {
  execute: jest.fn(),
  release: jest.fn()
};

const mockPool = {
  getConnection: jest.fn(),
  end: jest.fn()
};

const mockEnv = {
  nodeEnv: 'development',
  database: {
    host: 'db.example.test',
    port: 3307,
    user: 'meditrack_test',
    password: 'test-password',
    name: 'meditrack_test',
    connectionLimit: 4,
    sslEnabled: false,
    sslCa: '',
    sslRejectUnauthorized: true
  }
};

jest.mock('mysql2/promise', () => ({
  createPool: jest.fn(() => mockPool)
}));

jest.mock('../src/config/env', () => mockEnv);

const loadDatabaseModule = () => {
  jest.resetModules();
  return {
    database: require('../src/config/database'),
    mysql: require('mysql2/promise')
  };
};

describe('database pool', () => {
  let database;
  let mysql;

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.nodeEnv = 'development';
    mockEnv.database.sslEnabled = false;
    mockEnv.database.sslCa = '';
    mockEnv.database.sslRejectUnauthorized = true;
    mockPool.getConnection.mockResolvedValue(mockConnection);
    mockPool.end.mockResolvedValue(undefined);
    mockConnection.execute.mockResolvedValue([[{ '1': 1 }], []]);
    ({ database, mysql } = loadDatabaseModule());
  });

  it('creates one reusable pool with the configured connection options', () => {
    expect(mysql.createPool).toHaveBeenCalledTimes(1);
    expect(mysql.createPool).toHaveBeenCalledWith({
      host: 'db.example.test',
      port: 3307,
      user: 'meditrack_test',
      password: 'test-password',
      database: 'meditrack_test',
      waitForConnections: true,
      connectionLimit: 4,
      queueLimit: 4,
      connectTimeout: 10000
    });
    expect(database.pool).toBe(mockPool);
  });

  it('configures TLS when enabled without a CA file', () => {
    mockEnv.database.sslEnabled = true;
    mockEnv.database.sslRejectUnauthorized = false;
    ({ database, mysql } = loadDatabaseModule());

    expect(mysql.createPool).toHaveBeenCalledWith(expect.objectContaining({
      ssl: { rejectUnauthorized: false }
    }));
  });

  it('rejects production configuration without a CA certificate', () => {
    mockEnv.nodeEnv = 'production';
    mockEnv.database.sslEnabled = true;
    mockEnv.database.sslRejectUnauthorized = true;
    mockEnv.database.sslCa = '';

    expect(() => loadDatabaseModule()).toThrow(
      'Production database TLS must be enabled with certificate verification'
    );
  });

  it('verifies connectivity with SELECT 1 and releases the connection', async () => {
    await expect(database.verifyDatabaseConnection()).resolves.toEqual({
      connected: true
    });

    expect(mockPool.getConnection).toHaveBeenCalledTimes(1);
    expect(mockConnection.execute).toHaveBeenCalledWith('SELECT 1');
    expect(mockConnection.release).toHaveBeenCalledTimes(1);
  });

  it('returns a safe error when a connection cannot be acquired', async () => {
    mockPool.getConnection.mockRejectedValue(
      new Error('sensitive driver failure')
    );

    await expect(database.verifyDatabaseConnection()).rejects.toMatchObject({
      name: 'DatabaseConnectionError',
      message: 'Database connection verification failed'
    });
    expect(mockConnection.release).not.toHaveBeenCalled();
  });

  it('releases the connection when the verification query fails', async () => {
    mockConnection.execute.mockRejectedValue(
      new Error('sensitive query failure')
    );

    await expect(database.verifyDatabaseConnection()).rejects.toMatchObject({
      name: 'DatabaseConnectionError',
      message: 'Database connection verification failed'
    });
    expect(mockConnection.release).toHaveBeenCalledTimes(1);
  });

  it('closes the pool once when shutdown is requested repeatedly', async () => {
    const firstShutdown = database.closeDatabasePool();
    const secondShutdown = database.closeDatabasePool();

    await expect(Promise.all([firstShutdown, secondShutdown])).resolves.toEqual([
      undefined,
      undefined
    ]);
    expect(mockPool.end).toHaveBeenCalledTimes(1);
  });

  it('returns a safe error when pool shutdown fails and allows retry', async () => {
    mockPool.end
      .mockRejectedValueOnce(new Error('sensitive shutdown failure'))
      .mockResolvedValueOnce(undefined);

    await expect(database.closeDatabasePool()).rejects.toMatchObject({
      name: 'DatabasePoolShutdownError',
      message: 'Database connection pool shutdown failed'
    });
    await expect(database.closeDatabasePool()).resolves.toBeUndefined();
    expect(mockPool.end).toHaveBeenCalledTimes(2);
  });
});
