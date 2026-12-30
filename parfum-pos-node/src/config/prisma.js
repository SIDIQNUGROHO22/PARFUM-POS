const { PrismaClient } = require('@prisma/client');
const env = require('./env');

const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__parfumPosPrisma ||
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  globalForPrisma.__parfumPosPrisma = prisma;
}

/**
 * Verifikasi koneksi database secara read-only.
 */
async function checkDatabaseConnection() {
  await prisma.$queryRaw`SELECT 1 AS ok`;
}

module.exports = {
  prisma,
  checkDatabaseConnection,
};
