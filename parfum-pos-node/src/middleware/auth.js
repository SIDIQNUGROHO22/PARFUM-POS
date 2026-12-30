const env = require('../config/env');

function attachLocals(req, res, next) {
  res.locals.appName = env.APP_NAME;
  res.locals.currentUser = req.session ? req.session.user || null : null;
  res.locals.currentPath = req.path;

  if (req.session && req.session.flash) {
    res.locals.flash = req.session.flash;
    delete req.session.flash;
  } else {
    res.locals.flash = null;
  }

  next();
}

function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    if (req.accepts('html')) {
      req.session.flash = { type: 'error', message: 'Silakan login terlebih dahulu.' };
      return res.redirect('/login');
    }
    return res.status(401).json({ error: 'Unauthorized' });
  }
  return next();
}

function requireGuest(req, res, next) {
  if (req.session && req.session.user) {
    return res.redirect('/dashboard');
  }
  return next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const user = req.session && req.session.user;
    if (!user) {
      return res.redirect('/login');
    }
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).render('error', {
        title: 'Akses Ditolak (403)',
        status: 403,
        message: 'Anda tidak memiliki hak akses untuk membuka halaman ini.',
      });
    }
    return next();
  };
}

/**
 * Mengembalikan storeId yang boleh diakses oleh user saat ini (anti-IDOR).
 * - SUPER_ADMIN / OWNER: boleh filter cabang tertentu atau null (semua cabang).
 * - Role cabang: wajib memakai storeId miliknya sendiri.
 */
function resolveAccessibleStoreId(user, requestedStoreId) {
  const isPrivileged = user.role === 'SUPER_ADMIN' || user.role === 'OWNER';
  if (isPrivileged) {
    return requestedStoreId ? BigInt(requestedStoreId) : null;
  }
  if (!user.storeId) {
    const err = new Error('Akun Anda belum terikat pada cabang toko.');
    err.status = 403;
    throw err;
  }
  const userStoreId = BigInt(user.storeId);
  if (requestedStoreId && BigInt(requestedStoreId) !== userStoreId) {
    const err = new Error('Akses ditolak: tidak dapat mengakses data cabang lain.');
    err.status = 403;
    throw err;
  }
  return userStoreId;
}

async function resolveStoreIdForWrite(user, requestedStoreId, prisma) {
  const storeId = resolveAccessibleStoreId(user, requestedStoreId || null);
  if (storeId) return storeId;
  const firstStore = await prisma.store.findFirst({
    where: { isActive: true },
    orderBy: { id: 'asc' },
  });
  if (!firstStore) {
    const err = new Error('Belum ada cabang aktif pada sistem.');
    err.status = 400;
    throw err;
  }
  return firstStore.id;
}

module.exports = {
  attachLocals,
  requireAuth,
  requireGuest,
  requireRole,
  resolveAccessibleStoreId,
  resolveStoreIdForWrite,
};
