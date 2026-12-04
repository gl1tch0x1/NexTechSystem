import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middlewares/rate-limiter.middleware.js';
import { loginBruteForceGuard } from '../middlewares/login-brute-force.middleware.js';

const router = Router();

// Apply the credential limiter only to endpoints that accept secrets or issue
// sessions. Session reads such as GET /me must not consume this bucket: the
// storefront proxies every browser request from a shared server egress IP, so
// limiting them here logged out every signed-in user (HTTP 429) and blocked
// subsequent sign-ins for the whole 15-minute window.
router.post('/register', authLimiter, (req, res, next) => authController.register(req, res).catch(next));
router.post('/login', authLimiter, loginBruteForceGuard, (req, res, next) => authController.login(req, res).catch(next));
router.get('/login', (_req, res) => {
  res.json({
    success: true,
    message: 'NexTech Authentication Gateway Active. Submit a POST request with email and password to authenticate.',
  });
});
router.post('/google', authLimiter, (req, res, next) => authController.googleAuth(req, res).catch(next));
router.post('/logout', (req, res, next) => authController.logout(req, res).catch(next));
router.get('/me', authenticate, (req, res, next) => authController.getCurrentUser(req, res).catch(next));
router.put('/profile', authenticate, (req, res, next) => authController.updateProfile(req, res).catch(next));
router.post('/change-password', authenticate, authLimiter, (req, res, next) => authController.changePassword(req, res).catch(next));
router.delete(['/account', '/delete-account'], authenticate, authLimiter, (req, res, next) => authController.deleteAccount(req, res).catch(next));

// Password Reset & OTP Authorization routes
router.post('/forgot-password', authLimiter, (req, res, next) => authController.forgotPassword(req, res).catch(next));
router.post('/verify-reset-otp', authLimiter, (req, res, next) => authController.verifyResetOtp(req, res).catch(next));
router.post('/reset-password', authLimiter, (req, res, next) => authController.resetPassword(req, res).catch(next));

// Multi-Factor Authentication routes
router.post('/mfa/setup', authenticate, authLimiter, (req, res, next) => authController.setupMfa(req, res).catch(next));
router.post('/mfa/verify', authenticate, authLimiter, (req, res, next) => authController.verifyAndEnableMfa(req, res).catch(next));
router.post('/mfa/disable', authenticate, authLimiter, (req, res, next) => authController.disableMfa(req, res).catch(next));

export default router;
