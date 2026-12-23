const mysql = require('mysql2/promise');
const fs = require('node:fs');
const env = require('./env');

if (
  env.nodeEnv === 'production'
  && (
    !env.database.sslEnabled
    || !env.database.sslRejectUnauthorized
    || !env.database.sslCa
  )
) {
  throw new Error(
    'Production database TLS must be enabled with certificate verification'
  );
}

const sslOptions = env.database.sslEnabled
  ? env.database.sslCa
    ? {
        ca: fs.readFileSync(env.database.sslCa),
        rejectUnauthorized: env.database.sslRejectUnauthorized
      }
    : { rejectUnauthorized: env.database.sslRejectUnauthorized }
  : undefined;

const pool = mysql.createPool({
  host: env.database.host,
  port: env.database.port,
  user: env.database.user,
  password: env.database.password,
  database: env.database.name,
  waitForConnections: true,
  connectionLimit: env.database.connectionLimit,
  queueLimit: env.database.connectionLimit,
  connectTimeout: 10000,
  ...(sslOptions ? { ssl: sslOptions } : {})
});

let poolShutdownPromise;

const verifyDatabaseConnection = async () => {
  let connection;

  try {
    connection = await pool.getConnection();
    await connection.execute('SELECT 1');
    return { connected: true };
  } catch {
    const error = new Error('Database connection verification failed');
    error.name = 'DatabaseConnectionError';
    throw error;
  } finally {
    if (connection) {
      try {
        connection.release();
      } catch {
        const error = new Error('Database connection release failed');
        error.name = 'DatabaseConnectionError';
        throw error;
      }
    }
  }
};

const closeDatabasePool = () => {
  if (!poolShutdownPromise) {
    poolShutdownPromise = Promise.resolve()
      .then(() => pool.end())
      .catch(() => {
        poolShutdownPromise = undefined;
        const error = new Error('Database connection pool shutdown failed');
        error.name = 'DatabasePoolShutdownError';
        throw error;
      });
  }

  return poolShutdownPromise;
};

module.exports = {
  pool,
  verifyDatabaseConnection,
  closeDatabasePool
};
