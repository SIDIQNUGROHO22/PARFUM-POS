const express = require('express');
const { requireAuth, requireGuest } = require('../../middleware/auth');
const authController = require('./auth.controller');

const router = express.Router();

router.get('/login', requireGuest, authController.showLogin);
router.post('/login', requireGuest, authController.handleLogin);
router.post('/logout', requireAuth, authController.handleLogout);

module.exports = router;
