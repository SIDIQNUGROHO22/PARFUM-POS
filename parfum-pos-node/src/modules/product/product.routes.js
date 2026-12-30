const express = require('express');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { verifyCsrfToken } = require('../../middleware/csrf');
const { uploadProductPhoto } = require('../../middleware/upload');
const controller = require('./product.controller');

const router = express.Router();

router.get('/products', requireAuth, controller.list);
router.get('/products/new', requireAuth, requireRole('SUPER_ADMIN', 'OWNER', 'ADMIN'), controller.form);
router.get('/products/:id/edit', requireAuth, requireRole('SUPER_ADMIN', 'OWNER', 'ADMIN'), controller.form);

router.post(
  '/products/save',
  requireAuth,
  requireRole('SUPER_ADMIN', 'OWNER', 'ADMIN'),
  uploadProductPhoto.single('photo'),
  verifyCsrfToken,
  controller.save
);

module.exports = router;
