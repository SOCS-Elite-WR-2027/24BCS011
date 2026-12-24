import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { startReminderScheduler } from './jobs/reminder.scheduler.js';
import { logger } from './utils/logger.js';

let server;
let schedulerTask;

async function bootstrap() {
  await connectDatabase();

  const app = createApp();
  server = app.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, env: env.NODE_ENV, corsOrigins: env.corsOrigins },
      'TyreTrack backend listening',
    );
  });

  if (env.ENABLE_SCHEDULER) {
    schedulerTask = startReminderScheduler();
  }
}

async function shutdown(signal) {
  logger.info({ signal }, 'Graceful shutdown initiated');
  schedulerTask?.stop();

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  logger.error({ reason }, 'Unhandled promise rejection');
});

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Failed to start TyreTrack backend');
  process.exit(1);
});
