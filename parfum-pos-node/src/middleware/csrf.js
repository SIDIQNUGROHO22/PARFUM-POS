const crypto = require('crypto');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function ensureCsrfToken(req) {
  if (!req.session) {
    throw new Error('Session middleware harus dijalankan sebelum CSRF middleware');
  }
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  return req.session.csrfToken;
}

function csrfProtection(req, res, next) {
  const token = ensureCsrfToken(req);
  res.locals.csrfToken = token;

  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const submitted =
    (req.body && req.body._csrf) ||
    req.get('x-csrf-token') ||
    req.get('x-xsrf-token');

  if (!submitted || typeof submitted !== 'string') {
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

module.exports = {
  csrfProtection,
};
