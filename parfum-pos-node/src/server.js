const env = require('./config/env');
const app = require('./app');
const { prisma } = require('./config/prisma');
const { pgPool } = require('./config/session');

const server = app.listen(env.PORT, () => {
  console.log(`${env.APP_NAME} berjalan di http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal) {
  console.log(`Menerima ${signal}, menutup server...`);
  server.close(async () => {
    await prisma.$disconnect();
    await pgPool.end();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
