const express = require('express');
const { requireAuth } = require('../../middleware/auth');
const reportingController = require('./reporting.controller');

const router = express.Router();

router.get('/dashboard', requireAuth, reportingController.showDashboard);

module.exports = router;
