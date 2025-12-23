
const express = require('express');
const router = express.Router();
const { requestOtp, verifyOtp, getMe } = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');
const rateLimit = require('express-rate-limit');

// Limit OTP requests to prevent abuse: max 5 requests per 15 minutes per IP
const otpLimiter = rateLimit({
	windowMs: 15 * 60 * 1000, // 15 minutes
	max: 5,
	standardHeaders: true,
	legacyHeaders: false,
	message: { message: 'Too many OTP requests from this IP, please try again later.' }
});

// Apply limiter to request-otp route
router.post('/request-otp', otpLimiter, requestOtp);
router.post('/verify-otp', verifyOtp);
router.get('/me', authMiddleware, getMe);

module.exports = router;