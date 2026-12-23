jest.mock('dotenv', () => ({
  config: jest.fn()
}));

const environmentKeys = [
  'NODE_ENV',
  'PORT',
  'CORS_ORIGIN',
  'DB_HOST',
  'DB_PORT',
  'DB_USER',
  'DB_PASSWORD',
  'DB_NAME',
  'DB_CONNECTION_LIMIT',
  'DB_SSL_ENABLED',
  'DB_SSL_CA',
  'DB_SSL_REJECT_UNAUTHORIZED'
];

let originalEnvironment;

const loadEnvironment = (values = {}) => {
  for (const key of environmentKeys) {
    delete process.env[key];
  }

  Object.assign(process.env, values);
  jest.resetModules();
  return require('../src/config/env');
};

beforeEach(() => {
  originalEnvironment = Object.fromEntries(
    environmentKeys
      .filter((key) => process.env[key] !== undefined)
      .map((key) => [key, process.env[key]])
  );
});

afterEach(() => {
  for (const key of environmentKeys) {
    delete process.env[key];
  }

  Object.assign(process.env, originalEnvironment);
});

describe('environment configuration', () => {
  it('uses defaults when optional environment values are absent', () => {
    const env = loadEnvironment();

    expect(env).toEqual({
      nodeEnv: 'development',
      port: 4000,
      corsOrigin: 'http://localhost:5173',
      database: {
        host: '127.0.0.1',
        port: 3306,
        user: 'meditrack',
        password: '',
        name: 'meditrack',
        connectionLimit: 10,
        sslEnabled: false,
        sslCa: '',
        sslRejectUnauthorized: true
      }
    });
  });

  it('parses valid numeric settings and trims connection identifiers', () => {
    const env = loadEnvironment({
      PORT: '8080',
      DB_PORT: '3307',
      DB_CONNECTION_LIMIT: '5',
      DB_HOST: ' db.example.test ',
      DB_USER: ' app_user ',
      DB_NAME: ' meditrack_test '
    });

    expect(env.port).toBe(8080);
    expect(env.database).toEqual(expect.objectContaining({
      host: 'db.example.test',
      port: 3307,
      user: 'app_user',
      name: 'meditrack_test',
      connectionLimit: 5,
      sslEnabled: false,
      sslCa: '',
      sslRejectUnauthorized: true
    }));
  });

  it.each([
    ['PORT', 'not-a-number'],
    ['PORT', '0'],
    ['PORT', '65536'],
    ['DB_PORT', '3306.5'],
    ['DB_PORT', '65536'],
    ['DB_CONNECTION_LIMIT', '0'],
    ['DB_CONNECTION_LIMIT', '10connections']
  ])('rejects invalid %s values', (name, value) => {
    expect(() => loadEnvironment({ [name]: value })).toThrow(`${name} must`);
  });

  it.each(['DB_HOST', 'DB_USER', 'DB_NAME'])(
    'rejects an empty %s',
    (name) => {
      expect(() => loadEnvironment({ [name]: '  ' })).toThrow(`${name} must not be empty`);
    }
  );

  it('parses SSL settings', () => {
    const env = loadEnvironment({
      DB_SSL_ENABLED: 'true',
      DB_SSL_CA: ' C:/certs/ca.pem ',
      DB_SSL_REJECT_UNAUTHORIZED: 'false'
    });

    expect(env.database).toEqual(expect.objectContaining({
      sslEnabled: true,
      sslCa: 'C:/certs/ca.pem',
      sslRejectUnauthorized: false
    }));
  });

  it.each(['DB_SSL_ENABLED', 'DB_SSL_REJECT_UNAUTHORIZED'])(
    'rejects invalid %s values',
    (name) => {
      expect(() => loadEnvironment({ [name]: 'sometimes' })).toThrow(
        `${name} must be true or false`
      );
    }
  );

  it('rejects missing production database credentials', () => {
    expect(() => loadEnvironment({
      NODE_ENV: 'production',
      DB_USER: 'meditrack_app',
      DB_PASSWORD: ''
    })).toThrow('DB_PASSWORD must not be empty in production');
  });

  it('rejects root as the production database user', () => {
    expect(() => loadEnvironment({
      NODE_ENV: 'production',
      DB_USER: 'root',
      DB_PASSWORD: 'configured-secret',
      DB_SSL_ENABLED: 'true',
      DB_SSL_REJECT_UNAUTHORIZED: 'true'
    })).toThrow('DB_USER must not be root in production');
  });

  it('rejects disabled TLS in production', () => {
    expect(() => loadEnvironment({
      NODE_ENV: 'production',
      DB_USER: 'meditrack_app',
      DB_PASSWORD: 'configured-secret',
      DB_SSL_ENABLED: 'false',
      DB_SSL_REJECT_UNAUTHORIZED: 'true'
    })).toThrow('DB_SSL_ENABLED must be true in production');
  });

  it('rejects disabled certificate verification in production', () => {
    expect(() => loadEnvironment({
      NODE_ENV: 'production',
      DB_USER: 'meditrack_app',
      DB_PASSWORD: 'configured-secret',
      DB_SSL_ENABLED: 'true',
      DB_SSL_REJECT_UNAUTHORIZED: 'false'
    })).toThrow('DB_SSL_REJECT_UNAUTHORIZED must be true in production');
  });

  it('rejects a missing production database CA certificate', () => {
    expect(() => loadEnvironment({
      NODE_ENV: 'production',
      DB_USER: 'meditrack_app',
      DB_PASSWORD: 'configured-secret',
      DB_SSL_ENABLED: 'true',
      DB_SSL_REJECT_UNAUTHORIZED: 'true',
      DB_SSL_CA: ''
    })).toThrow('DB_SSL_CA must be configured in production');
  });
});
