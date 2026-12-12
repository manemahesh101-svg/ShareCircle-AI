import env from './config/env.js';
import prisma from './config/prisma.js';
import app from './app.js';

let server;

async function startServer() {
  if (env.databaseUrl) {
    try {
      await prisma.$connect();
      console.log('Connected to MySQL database via Prisma ORM');
    } catch (error) {
      console.warn(
        'Warning: Could not connect to MySQL on startup. Verify DATABASE_URL and ensure MySQL is running.'
      );
    }
  } else {
    console.warn('Warning: DATABASE_URL is not set. Database features will remain unavailable.');
  }

  if (!env.jwtSecret) {
    console.warn('Warning: JWT_SECRET is not set. Authentication endpoints will fail until configured.');
  }

  server = app.listen(env.port, () => {
    console.log(`ShareCircle AI server running in ${env.nodeEnv} mode on http://localhost:${env.port}`);
  });
}

async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer().catch(async (error) => {
  console.error('Failed to start server:', error.message);
  await prisma.$disconnect();
  process.exit(1);
});
