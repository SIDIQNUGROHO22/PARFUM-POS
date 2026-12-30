const bcrypt = require('bcrypt');
const { prisma } = require('../../config/prisma');

async function authenticate(username, password, ipAddress) {
  const user = await prisma.user.findUnique({
    where: { username },
    include: { store: true },
  });

  if (!user || user.status !== 'ACTIVE') {
    return null;
  }

  const isValid = await bcrypt.compare(password, user.password);
  if (!isValid) {
    return null;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      lastLoginAt: new Date(),
      lastLoginIp: ipAddress ? String(ipAddress).slice(0, 45) : null,
    },
  });

  return {
    id: user.id.toString(),
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    storeId: user.storeId ? user.storeId.toString() : null,
    storeName: user.store ? user.store.name : 'Semua Cabang',
  };
}

module.exports = {
  authenticate,
};
