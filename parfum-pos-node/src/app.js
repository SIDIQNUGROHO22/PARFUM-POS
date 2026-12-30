const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const { checkDatabaseConnection } = require('./config/prisma');
const { sessionMiddleware } = require('./config/session');
const { attachCsrfToken, verifyCsrfToken } = require('./middleware/csrf');
const { attachLocals } = require('./middleware/auth');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./modules/auth/auth.routes');
const reportingRoutes = require('./modules/reporting/reporting.routes');
const catalogRoutes = require('./modules/catalog/catalog.routes');
const productRoutes = require('./modules/product/product.routes');
const vendorRoutes = require('./modules/vendor/vendor.routes');
const customerRoutes = require('./modules/customer/customer.routes');
const inventoryRoutes = require('./modules/inventory/inventory.routes');

const app = express();

// Diperlukan agar cookie session & req.ip bekerja benar di balik reverse proxy (Codespaces/Nginx)
app.set('trust proxy', 1);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));
app.use(express.static(path.join(__dirname, '..', 'public')));

// Health check publik (tanpa session)
app.get('/health', async (req, res) => {
  try {
    await checkDatabaseConnection();
    res.json({
      status: 'ok',
      app: env.APP_NAME,
      database: 'connected',
    });
  } catch (err) {
    res.status(503).json({
      status: 'error',
      app: env.APP_NAME,
      database: 'disconnected',
      message: env.NODE_ENV === 'development' ? err.message : undefined,
    });
  }
});

// Session, attach CSRF token & locals untuk seluruh halaman web
app.use(sessionMiddleware);
app.use(attachCsrfToken);
app.use(attachLocals);

// Route product menangani multipart upload + verifyCsrfToken setelah multer
app.use(productRoutes);

// Route lainnya diverifikasi CSRF secara global sebelum masuk controller
app.use(verifyCsrfToken);

app.get('/', (req, res) => {
  if (req.session && req.session.user) {
    return res.redirect('/dashboard');
  }
  return res.redirect('/login');
});

app.use(authRoutes);
app.use(reportingRoutes);
app.use(catalogRoutes);
app.use(vendorRoutes);
app.use(customerRoutes);
app.use(inventoryRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
