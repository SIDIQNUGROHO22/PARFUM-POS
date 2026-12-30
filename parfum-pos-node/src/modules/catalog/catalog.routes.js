const express = require('express');
const { requireAuth, requireRole } = require('../../middleware/auth');
const controller = require('./catalog.controller');

const router = express.Router();

router.get('/catalog/brands', requireAuth, controller.index);
router.post('/catalog/brands', requireAuth, requireRole('SUPER_ADMIN', 'OWNER', 'ADMIN'), controller.saveBrand);
router.post('/catalog/categories', requireAuth, requireRole('SUPER_ADMIN', 'OWNER', 'ADMIN'), controller.saveCategory);

module.exports = router;
