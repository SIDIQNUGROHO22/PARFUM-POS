const express = require('express');
const { requireAuth } = require('../../middleware/auth');
const controller = require('./customer.controller');

const router = express.Router();

router.get('/customers', requireAuth, controller.list);
router.get('/customers/new', requireAuth, controller.form);
router.get('/customers/:id/edit', requireAuth, controller.form);
router.post('/customers/save', requireAuth, controller.save);

module.exports = router;
