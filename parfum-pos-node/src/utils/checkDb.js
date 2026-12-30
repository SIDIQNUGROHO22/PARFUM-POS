/**
 * Script verifikasi koneksi PostgreSQL (HANYA BACA / READ-ONLY).
 * Tidak melakukan perubahan skema atau data apa pun.
 */
const { prisma, checkDatabaseConnection } = require('../config/prisma');

async function main() {
  console.log('Memeriksa koneksi ke PostgreSQL...');
  await checkDatabaseConnection();

  const [storeCount, userCount, itemCount] = await Promise.all([
    prisma.store.count(),
    prisma.user.count(),
    prisma.item.count(),
  ]);

  console.log('Koneksi PostgreSQL berhasil (read-only check):');
  console.log(` - stores : ${storeCount} baris`);
  console.log(` - users  : ${userCount} baris`);
  console.log(` - items  : ${itemCount} baris`);
}

main()
  .catch((err) => {
    console.error('Gagal terhubung ke PostgreSQL:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
