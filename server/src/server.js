const app = require('./app');
const env = require('./config/env');
const { closeDatabasePool } = require('./config/database');

if (require.main === module) {
  const server = app.listen(env.port, () => {
    console.log(`MediTrack API listening on port ${env.port}`);
  });

  let shutdownStarted = false;

  const shutdown = async (signal) => {
    if (shutdownStarted) {
      return;
    }
    shutdownStarted = true;

    server.close(async () => {
      try {
        await closeDatabasePool();
        console.log(`MediTrack API shut down after ${signal}`);
        process.exitCode = 0;
      } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
      }
    });
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}
