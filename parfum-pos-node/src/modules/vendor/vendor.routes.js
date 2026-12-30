const express = require('express');
const { requireAuth, requireRole } = require('../../middleware/auth');
const controller = require('./vendor.controller');

const router = express.Router();

router.get('/vendors', requireAuth, controller.list);
router.get('/vendors/new', requireAuth, requireRole('SUPER_ADMIN', 'OWNER', 'ADMIN'), controller.form);
router.get('/vendors/:id', requireAuth, controller.detail);
router.get('/vendors/:id/edit', requireAuth, requireRole('SUPER_ADMIN', 'OWNER', 'ADMIN'), controller.form);
router.post('/vendors/save', requireAuth, requireRole('SUPER_ADMIN', 'OWNER', 'ADMIN'), controller.save);

module.exports = router;
