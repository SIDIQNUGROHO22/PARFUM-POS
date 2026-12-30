const env = require('../config/env');

function notFoundHandler(req, res) {
  if (req.accepts('html')) {
    return res.status(404).render('error', {
      title: 'Halaman Tidak Ditemukan (404)',
      status: 404,
      message: `Halaman ${req.originalUrl} tidak ditemukan.`,
    });
  }
  return res.status(404).json({ error: 'Not Found' });
}

function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  console.error(`[ERROR ${status}] ${req.method} ${req.originalUrl}:`, err);

  const safeMessage =
    status < 500 || env.NODE_ENV === 'development'
      ? err.message
      : 'Terjadi kesalahan pada server. Silakan coba lagi.';

  if (req.accepts('html')) {
    return res.status(status).render('error', {
      title: `Terjadi Kesalahan (${status})`,
      status,
      message: safeMessage,
    });
  }

  return res.status(status).json({
    error: safeMessage,
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
