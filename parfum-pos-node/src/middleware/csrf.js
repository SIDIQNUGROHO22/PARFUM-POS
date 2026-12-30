const crypto = require('crypto');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function attachCsrfToken(req, res, next) {
  if (!req.session) {
    return next(new Error('Session middleware harus dijalankan sebelum CSRF middleware'));
  }
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;
  return next();
}

function verifyCsrfToken(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const token = req.session && req.session.csrfToken;
  const submitted =
    (req.body && req.body._csrf) ||
    req.get('x-csrf-token') ||
    req.get('x-xsrf-token');

  if (!token || !submitted || typeof submitted !== 'string') {
    return res.status(403).render('error', {
      title: 'Akses Ditolak (403)',
      status: 403,
      message: 'Token keamanan CSRF tidak ditemukan. Silakan muat ulang halaman dan coba lagi.',
    });
  }

  const expectedBuf = Buffer.from(token, 'utf8');
  const submittedBuf = Buffer.from(submitted, 'utf8');

  if (
    expectedBuf.length !== submittedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, submittedBuf)
  ) {
    return res.status(403).render('error', {
      title: 'Akses Ditolak (403)',
      status: 403,
      message: 'Token keamanan CSRF tidak valid. Silakan muat ulang halaman dan coba lagi.',
    });
  }

  return next();
}

function csrfProtection(req, res, next) {
  attachCsrfToken(req, res, (err) => {
    if (err) return next(err);
    return verifyCsrfToken(req, res, next);
  });
}

module.exports = {
  attachCsrfToken,
  verifyCsrfToken,
  csrfProtection,
};
