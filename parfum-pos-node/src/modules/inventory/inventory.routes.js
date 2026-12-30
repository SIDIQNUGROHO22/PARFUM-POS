const express = require('express');
const { requireAuth, requireRole } = require('../../middleware/auth');
const controller = require('./inventory.controller');

const router = express.Router();

router.get('/inventory', requireAuth, controller.index);
router.post('/inventory/adjust', requireAuth, requireRole('SUPER_ADMIN', 'OWNER', 'ADMIN'), controller.adjust);

module.exports = router;
