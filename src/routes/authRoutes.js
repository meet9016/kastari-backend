const express = require('express');
const { protect } = require('../middleware/auth');
const { parseForm } = require('../middleware/upload');
const { register, login, me, forgotPassword } = require('../controllers/authController');

const router = express.Router();

router.post('/register', parseForm, register);
router.post('/login', parseForm, login);
router.post('/forgot-password', parseForm, forgotPassword);
router.get('/me', protect, me);

module.exports = router;
