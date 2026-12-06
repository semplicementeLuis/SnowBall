import { buildServer } from './server.js';

const { app, config, close } = await buildServer();

let shuttingDown = false;

async function shutdown(signal: string, exitCode = 0): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, 'Shutting down server');
  try {
    await close();
  } catch (err) {
    app.log.error({ err }, 'Error during shutdown');
    process.exit(1);
  }
  process.exit(exitCode);
}

process.on('SIGINT', () => {
  void shutdown('SIGINT', 0);
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM', 0);
});

process.on('unhandledRejection', (reason) => {
  app.log.error({ err: reason }, 'Unhandled promise rejection');
});

process.on('uncaughtException', (err) => {
  app.log.fatal({ err }, 'Uncaught exception');
  void shutdown('uncaughtException', 1);
});

try {
  await app.listen({ port: config.port, host: '0.0.0.0' });
} catch (err) {
  app.log.error({ err }, 'Failed to start server');
  process.exit(1);
}
