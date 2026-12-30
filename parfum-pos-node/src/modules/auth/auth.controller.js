const { loginSchema } = require('./auth.validator');
const authService = require('./auth.service');

function showLogin(req, res) {
  res.render('login', {
    title: 'Login — PARFUM POS',
  });
}

async function handleLogin(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.message).join(', ');
      req.session.flash = { type: 'error', message: msg };
      return res.redirect('/login');
    }

    const { username, password } = parsed.data;
    const sessionUser = await authService.authenticate(username, password, req.ip);

    if (!sessionUser) {
      req.session.flash = {
        type: 'error',
        message: 'Username atau password salah, atau akun tidak aktif.',
      };
      return res.redirect('/login');
    }

    // Regenerate session ID untuk mencegah session fixation
    const csrfToken = req.session.csrfToken;
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.user = sessionUser;
      if (csrfToken) req.session.csrfToken = csrfToken;
      req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        return res.redirect('/dashboard');
      });
    });
  } catch (err) {
    return next(err);
  }
}

function handleLogout(req, res, next) {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie(require('../../config/env').SESSION_COOKIE_NAME);
    return res.redirect('/login');
  });
}

module.exports = {
  showLogin,
  handleLogin,
  handleLogout,
};
