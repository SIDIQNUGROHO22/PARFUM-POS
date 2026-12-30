const crypto = require('crypto');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const { Pool } = require('pg');
const env = require('./env');

const pgPool = new Pool({
  connectionString: env.DATABASE_URL,
});

// Pada mode development jika SESSION_SECRET belum diisi, buat secret acak per-proses (tidak hardcoded)
const sessionSecret = env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const sessionMiddleware = session({
  store: new pgSession({
    pool: pgPool,
    tableName: 'user_sessions',
    createTableIfMissing: true,
  }),
  name: env.SESSION_COOKIE_NAME,
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: env.SESSION_MAX_AGE_MS,
  },
});

module.exports = {
  sessionMiddleware,
  pgPool,
};
