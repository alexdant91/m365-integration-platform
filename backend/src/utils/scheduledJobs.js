import cron from 'node-cron';
import tokenService from '../services/tokenService.js';
import subscriptionService from '../services/subscriptionService.js';
import webhookService from '../services/webhookService.js';
import Token from '../models/Token.js';
import Subscription from '../models/Subscription.js';

/**
 * Scheduled jobs for background tasks
 */

console.log('Initializing scheduled jobs...');

/**
 * Token refresh job - runs every 30 minutes
 * Refreshes tokens that are about to expire
 */
cron.schedule('*/30 * * * *', async () => {
    console.log('Running token refresh job...');

    try {
        const results = await tokenService.bulkRefreshTokens(60); // Refresh tokens expiring in 60 minutes
        console.log(`Token refresh job completed. Refreshed: ${results.refreshed}, Failed: ${results.failed}`);

        if (results.errors.length > 0) {
            console.error('Token refresh errors:', results.errors);
        }
    } catch (error) {
        console.error('Token refresh job error:', error);
    }
});

/**
 * Subscription renewal job - runs every hour
 * Renews subscriptions that are about to expire
 */
cron.schedule('0 * * * *', async () => {
    console.log('Running subscription renewal job...');

    try {
        const results = await subscriptionService.batchRenewSubscriptions();
        console.log(`Subscription renewal job completed. Renewed: ${results.renewed}, Failed: ${results.failed}`);

        if (results.errors.length > 0) {
            console.error('Subscription renewal errors:', results.errors);
        }
    } catch (error) {
        console.error('Subscription renewal job error:', error);
    }
});

/**
 * Webhook notification processing - runs every 5 minutes
 * Processes queued webhook notifications
 */
cron.schedule('*/5 * * * *', async () => {
    console.log('Processing webhook notification queue...');

    try {
        await subscriptionService.processNotificationQueue();

        // Also process renewal queue
        const renewalResults = await webhookService.processRenewalQueue();
        console.log(`Processed renewal queue. Renewed: ${renewalResults.renewed}, Failed: ${renewalResults.failed}`);
    } catch (error) {
        console.error('Webhook processing job error:', error);
    }
});

/**
 * Database cleanup job - runs daily at 2 AM
 * Cleans up expired tokens and subscriptions
 */
cron.schedule('0 2 * * *', async () => {
    console.log('Running database cleanup job...');

    try {
        // Clean up old tokens
        const tokenResult = await Token.cleanupExpiredTokens();
        console.log(`Cleaned up ${tokenResult.deletedCount || 0} expired tokens`);

        // Clean up expired subscriptions
        const subResult = await Subscription.cleanupExpired();
        console.log(`Cleaned up ${subResult.deletedCount || 0} expired subscriptions`);

    } catch (error) {
        console.error('Database cleanup job error:', error);
    }
});

/**
 * Health check job - runs every 10 minutes
 * Monitors system health and alerts if issues
 */
cron.schedule('*/10 * * * *', async () => {
    try {
        const health = {
            timestamp: new Date(),
            tokens: {
                total: await Token.countDocuments(),
                active: await Token.countDocuments({ isRevoked: false }),
                expired: await Token.countDocuments({
                    accessTokenExpiresAt: { $lt: new Date() },
                    isRevoked: false
                }),
            },
            subscriptions: {
                total: await Subscription.countDocuments(),
                active: await Subscription.countDocuments({ status: 'active' }),
                needingRenewal: await Subscription.countDocuments({
                    status: 'active',
                    expirationDateTime: { $lt: new Date(Date.now() + (60 * 60 * 1000)) }
                }),
            },
        };

        // Log health status
        if (process.env.NODE_ENV === 'development') {
            console.log('System health:', JSON.stringify(health, null, 2));
        }

        // Alert if issues detected
        if (health.tokens.expired > 100) {
            console.warn(`High number of expired tokens: ${health.tokens.expired}`);
        }

        if (health.subscriptions.needingRenewal > 50) {
            console.warn(`High number of subscriptions needing renewal: ${health.subscriptions.needingRenewal}`);
        }

    } catch (error) {
        console.error('Health check job error:', error);
    }
});

/**
 * Subscription statistics job - runs every 6 hours
 * Collects and logs subscription statistics
 */
cron.schedule('0 */6 * * *', async () => {
    console.log('Collecting subscription statistics...');

    try {
        const stats = await subscriptionService.getSubscriptionStatistics();
        console.log('Subscription statistics:', JSON.stringify(stats, null, 2));

        // Store stats for monitoring (could send to monitoring service)
        if (process.env.MONITORING_ENABLED === 'true') {
            // Send to monitoring service
        }

    } catch (error) {
        console.error('Subscription statistics job error:', error);
    }
});

// Log that jobs are initialized
console.log('Scheduled jobs initialized successfully');

// Export for testing purposes
export default {
    jobs: cron.getTasks(),
};