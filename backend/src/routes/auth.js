import { Router } from 'express';
import authController from '../controllers/authController.js';
import { authenticate, userRateLimit } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

/**
 * @route   GET /api/m365/auth/login
 * @desc    Initiate Microsoft 365 OAuth login
 * @access  Public
 */
router.get('/login', asyncHandler(authController.login.bind(authController)));

/**
 * @route   GET /api/m365/auth/callback
 * @desc    Handle OAuth callback from Microsoft
 * @access  Public
 */
router.get('/callback', asyncHandler(authController.callback.bind(authController)));

/**
 * @route   POST /api/m365/auth/refresh
 * @desc    Refresh access token
 * @access  Private
 */
router.post(
    '/refresh',
    authenticate,
    userRateLimit({ max: 10, windowMs: 60 * 1000 }), // 10 requests per minute
    asyncHandler(authController.refreshToken.bind(authController))
);

/**
 * @route   POST /api/m365/auth/logout
 * @desc    Logout user and revoke tokens
 * @access  Private
 */
router.post(
    '/logout',
    authenticate,
    asyncHandler(authController.logout.bind(authController))
);

/**
 * @route   GET /api/m365/auth/profile
 * @desc    Get current user profile
 * @access  Private
 */
router.get(
    '/profile',
    authenticate,
    asyncHandler(authController.getProfile.bind(authController))
);

/**
 * @route   PUT /api/m365/auth/preferences
 * @desc    Update user preferences
 * @access  Private
 */
router.put(
    '/preferences',
    authenticate,
    asyncHandler(authController.updatePreferences.bind(authController))
);

export default router;