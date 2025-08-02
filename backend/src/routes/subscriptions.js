import { Router } from 'express';
import subscriptionController from '../controllers/subscriptionController.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.js';
import { validateMicrosoftToken } from '../middleware/validateToken.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

/**
 * @route   POST /api/m365/subscriptions/notifications
 * @desc    Handle webhook notifications from Microsoft Graph
 * @access  Public (validated by clientState)
 */
router.post(
    '/notifications',
    asyncHandler(subscriptionController.handleNotification.bind(subscriptionController))
);

// Apply authentication to remaining routes
router.use(authenticate);
router.use(validateMicrosoftToken);

/**
 * @route   POST /api/m365/subscriptions
 * @desc    Create a new subscription
 * @access  Private
 */
router.post(
    '/',
    asyncHandler(subscriptionController.createSubscription.bind(subscriptionController))
);

/**
 * @route   GET /api/m365/subscriptions
 * @desc    List user subscriptions
 * @access  Private
 */
router.get(
    '/',
    asyncHandler(subscriptionController.getSubscriptions.bind(subscriptionController))
);

/**
 * @route   GET /api/m365/subscriptions/:subscriptionId
 * @desc    Get subscription details
 * @access  Private
 */
router.get(
    '/:subscriptionId',
    asyncHandler(subscriptionController.getSubscription.bind(subscriptionController))
);

/**
 * @route   PATCH /api/m365/subscriptions/:subscriptionId
 * @desc    Update/renew subscription
 * @access  Private
 */
router.patch(
    '/:subscriptionId',
    asyncHandler(subscriptionController.updateSubscription.bind(subscriptionController))
);

/**
 * @route   DELETE /api/m365/subscriptions/:subscriptionId
 * @desc    Delete subscription
 * @access  Private
 */
router.delete(
    '/:subscriptionId',
    asyncHandler(subscriptionController.deleteSubscription.bind(subscriptionController))
);

/**
 * @route   GET /api/m365/subscriptions/stats
 * @desc    Get subscription statistics
 * @access  Private
 */
router.get(
    '/stats',
    asyncHandler(subscriptionController.getSubscriptionStats.bind(subscriptionController))
);

export default router;