const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const readString = (name, fallback, { allowEmpty = false } = {}) => {
  const value = process.env[name];

  if (value === undefined) {
    return fallback;
  }

  const normalized = value.trim();
  if (!allowEmpty && normalized.length === 0) {
    throw new Error(`${name} must not be empty`);
  }

  return allowEmpty ? value : normalized;
};

const readPositiveInteger = (name, fallback, max = Number.MAX_SAFE_INTEGER) => {
  const value = process.env[name];

  if (value === undefined) {
    return fallback;
  }

  const normalized = value.trim();
  if (!/^\d+$/.test(normalized)) {
    throw new Error(`${name} must be a positive integer`);
  }

  const parsed = Number(normalized);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) {
    throw new Error(`${name} must be between 1 and ${max}`);
  }

  return parsed;
};

const readOptionalTrimmedString = (name, fallback) => {
  const value = process.env[name];
  return value === undefined ? fallback : value.trim();
};

const readBoolean = (name, fallback) => {
  const value = process.env[name];

  if (value === undefined) {
    return fallback;
  }

  const normalized = value.trim().toLowerCase();
  if (!['true', 'false'].includes(normalized)) {
    throw new Error(`${name} must be true or false`);
  }

  return normalized === 'true';
};

const nodeEnv = readString('NODE_ENV', 'development');

const databasePassword = readString(
  'DB_PASSWORD',
  '',
  { allowEmpty: true }
);
const databaseUser = readString('DB_USER', 'meditrack');
const databaseSslEnabled = readBoolean('DB_SSL_ENABLED', false);
const databaseSslRejectUnauthorized = readBoolean(
  'DB_SSL_REJECT_UNAUTHORIZED',
  true
);
const databaseSslCa = readOptionalTrimmedString('DB_SSL_CA', '');

if (nodeEnv === 'production') {
  if (!databasePassword) {
    throw new Error('DB_PASSWORD must not be empty in production');
  }
  if (databaseUser === 'root') {
    throw new Error('DB_USER must not be root in production');
  }
  if (!databaseSslEnabled) {
    throw new Error('DB_SSL_ENABLED must be true in production');
  }
  if (!databaseSslRejectUnauthorized) {
    throw new Error(
      'DB_SSL_REJECT_UNAUTHORIZED must be true in production'
    );
  }
  if (!databaseSslCa) {
    throw new Error(
      'DB_SSL_CA must be configured in production'
    );
  }
}

const env = {
  nodeEnv,
  port: readPositiveInteger('PORT', 4000, 65535),
  corsOrigin: readString('CORS_ORIGIN', 'http://localhost:5173'),
  database: {
    host: readString('DB_HOST', '127.0.0.1'),
    port: readPositiveInteger('DB_PORT', 3306, 65535),
    user: databaseUser,
    password: databasePassword,
    name: readString('DB_NAME', 'meditrack'),
    connectionLimit: readPositiveInteger('DB_CONNECTION_LIMIT', 10),
    sslEnabled: databaseSslEnabled,
    sslCa: databaseSslCa,
    sslRejectUnauthorized: databaseSslRejectUnauthorized
  }
};

module.exports = env;
