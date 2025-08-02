import Subscription from '../models/Subscription.js';
import graphService from './graphService.js';
import tokenService from './tokenService.js';
import redisClient from '../config/redis.js';

/**
 * Subscription management service
 * Handles webhook subscriptions and notifications
 */
class SubscriptionService {
    /**
     * Create subscription for a resource
     */
    async createSubscriptionForResource(userId, resourceType, resourceData = {}) {
        try {
            // Get valid access token
            const accessToken = await tokenService.getValidAccessToken(userId);

            // Build resource path based on type
            const resource = this.buildResourcePath(resourceType, resourceData);

            // Calculate expiration (max 4230 minutes for most resources)
            const expirationMinutes = this.getMaxExpirationMinutes(resourceType);
            const expirationDateTime = new Date(Date.now() + (expirationMinutes * 60 * 1000));

            // Build notification URL
            const notificationUrl = `${process.env.WEBHOOK_URL}/notifications`;

            // Create subscription in Graph API
            const graphSubscription = await graphService.createSubscription(accessToken, {
                resource,
                changeType: 'created,updated,deleted',
                notificationUrl,
                expirationDateTime: expirationDateTime.toISOString(),
                clientState: this.generateClientState(),
            });

            // Store in database
            const subscription = await Subscription.createSubscription({
                userId,
                subscriptionId: graphSubscription.id,
                resource,
                changeType: graphSubscription.changeType,
                notificationUrl,
                clientState: graphSubscription.clientState,
                expirationDateTime: new Date(graphSubscription.expirationDateTime),
                resourceData,
            });

            return subscription;

        } catch (error) {
            console.error('Create subscription for resource error:', error);
            throw error;
        }
    }

    /**
     * Build resource path based on type
     */
    buildResourcePath(resourceType, data = {}) {
        const resourcePaths = {
            'mail': '/me/messages',
            'mailFolders': '/me/mailFolders',
            'calendar': '/me/events',
            'contacts': '/me/contacts',
            'drive': '/me/drive/root',
            'team': data.teamId ? `/teams/${data.teamId}` : null,
            'channel': data.teamId && data.channelId
                ? `/teams/${data.teamId}/channels/${data.channelId}/messages`
                : null,
            'chat': '/me/chats/getAllMessages',
            'presence': data.userId ? `/users/${data.userId}/presence` : '/me/presence',
        };

        const path = resourcePaths[resourceType];
        if (!path) {
            throw new Error(`Unknown resource type: ${resourceType}`);
        }

        return path;
    }

    /**
     * Get maximum expiration minutes for resource type
     */
    getMaxExpirationMinutes(resourceType) {
        const expirationLimits = {
            'mail': 4230,
            'mailFolders': 4230,
            'calendar': 4230,
            'contacts': 4230,
            'drive': 4230,
            'team': 60, // Teams subscriptions have shorter expiration
            'channel': 60,
            'chat': 60,
            'presence': 60,
        };

        return expirationLimits[resourceType] || 4230;
    }

    /**
     * Generate secure client state
     */
    generateClientState() {
        return require('crypto').randomBytes(32).toString('hex');
    }

    /**
     * Renew subscription
     */
    async renewSubscription(subscriptionId) {
        try {
            const subscription = await Subscription.findById(subscriptionId);
            if (!subscription || subscription.status !== 'active') {
                throw new Error('Invalid subscription');
            }

            // Get valid access token
            const accessToken = await tokenService.getValidAccessToken(subscription.userId);

            // Calculate new expiration
            const maxMinutes = this.getMaxExpirationMinutes(
                subscription.resource.split('/')[1]
            );
            const expirationDateTime = new Date(Date.now() + (maxMinutes * 60 * 1000));

            // Update in Graph API
            const updatedGraphSubscription = await graphService.updateSubscription(
                accessToken,
                subscription.subscriptionId,
                {
                    expirationDateTime: expirationDateTime.toISOString(),
                }
            );

            // Update local record
            await subscription.updateRenewal(
                new Date(updatedGraphSubscription.expirationDateTime)
            );

            return subscription;

        } catch (error) {
            console.error('Renew subscription error:', error);
            throw error;
        }
    }

    /**
     * Process notification queue
     */
    async processNotificationQueue() {
        try {
            // Get pending notifications from Redis queue
            const notifications = await this.getQueuedNotifications();

            for (const notification of notifications) {
                try {
                    await this.processNotification(notification);
                    await this.removeFromQueue(notification.id);
                } catch (error) {
                    console.error('Error processing queued notification:', error);
                    await this.markNotificationFailed(notification.id, error);
                }
            }

        } catch (error) {
            console.error('Process notification queue error:', error);
        }
    }

    /**
     * Queue notification for processing
     */
    async queueNotification(notification) {
        try {
            const queueKey = 'notification-queue';
            const notificationWithId = {
                ...notification,
                id: require('uuid').v4(),
                queuedAt: new Date(),
            };

            await redisClient.client.lpush(
                queueKey,
                JSON.stringify(notificationWithId)
            );

            return notificationWithId.id;

        } catch (error) {
            console.error('Queue notification error:', error);
            throw error;
        }
    }

    /**
     * Get queued notifications
     */
    async getQueuedNotifications(limit = 100) {
        try {
            const queueKey = 'notification-queue';
            const notifications = await redisClient.client.lrange(queueKey, 0, limit - 1);

            return notifications.map(n => JSON.parse(n));

        } catch (error) {
            console.error('Get queued notifications error:', error);
            return [];
        }
    }

    /**
     * Remove notification from queue
     */
    async removeFromQueue(notificationId) {
        try {
            const queueKey = 'notification-queue';
            const notifications = await redisClient.client.lrange(queueKey, 0, -1);

            for (const notificationStr of notifications) {
                const notification = JSON.parse(notificationStr);
                if (notification.id === notificationId) {
                    await redisClient.client.lrem(queueKey, 1, notificationStr);
                    break;
                }
            }

        } catch (error) {
            console.error('Remove from queue error:', error);
        }
    }

    /**
     * Mark notification as failed
     */
    async markNotificationFailed(notificationId, error) {
        try {
            const failedKey = `notification-failed:${notificationId}`;
            await redisClient.client.setex(
                failedKey,
                86400, // Keep for 24 hours
                JSON.stringify({
                    id: notificationId,
                    error: error.message,
                    failedAt: new Date(),
                })
            );

        } catch (error) {
            console.error('Mark notification failed error:', error);
        }
    }

    /**
     * Get subscription statistics
     */
    async getSubscriptionStatistics() {
        try {
            const stats = {
                total: await Subscription.countDocuments(),
                active: await Subscription.countDocuments({ status: 'active' }),
                expired: await Subscription.countDocuments({ status: 'expired' }),
                failed: await Subscription.countDocuments({ status: 'failed' }),
                byResource: {},
                needingRenewal: 0,
            };

            // Get counts by resource type
            const subscriptions = await Subscription.find({});
            subscriptions.forEach(sub => {
                const resourceType = sub.resource.split('/')[1];
                stats.byResource[resourceType] = (stats.byResource[resourceType] || 0) + 1;

                if (sub.needsRenewal()) {
                    stats.needingRenewal++;
                }
            });

            return stats;

        } catch (error) {
            console.error('Get subscription statistics error:', error);
            throw error;
        }
    }

    /**
     * Batch renew expiring subscriptions
     */
    async batchRenewSubscriptions() {
        try {
            const subscriptions = await Subscription.findNeedingRenewal();

            const results = {
                total: subscriptions.length,
                renewed: 0,
                failed: 0,
                errors: [],
            };

            for (const subscription of subscriptions) {
                try {
                    await this.renewSubscription(subscription._id);
                    results.renewed++;
                } catch (error) {
                    results.failed++;
                    results.errors.push({
                        subscriptionId: subscription._id,
                        error: error.message,
                    });
                }
            }

            return results;

        } catch (error) {
            console.error('Batch renew subscriptions error:', error);
            throw error;
        }
    }

    /**
     * Setup default subscriptions for user
     */
    async setupDefaultSubscriptions(userId) {
        try {
            const defaultResources = ['mail', 'calendar', 'drive'];
            const results = [];

            for (const resourceType of defaultResources) {
                try {
                    const subscription = await this.createSubscriptionForResource(
                        userId,
                        resourceType
                    );
                    results.push({
                        resourceType,
                        success: true,
                        subscriptionId: subscription._id,
                    });
                } catch (error) {
                    results.push({
                        resourceType,
                        success: false,
                        error: error.message,
                    });
                }
            }

            return results;

        } catch (error) {
            console.error('Setup default subscriptions error:', error);
            throw error;
        }
    }

    /**
     * Clean up user subscriptions
     */
    async cleanupUserSubscriptions(userId) {
        try {
            const subscriptions = await Subscription.find({ userId });

            for (const subscription of subscriptions) {
                try {
                    // Try to delete from Graph API
                    const accessToken = await tokenService.getValidAccessToken(userId);
                    await graphService.deleteSubscription(
                        accessToken,
                        subscription.subscriptionId
                    );
                } catch (error) {
                    console.warn('Failed to delete subscription from Graph:', error.message);
                }

                // Mark as deleted in database
                await subscription.markDeleted();
            }

            return subscriptions.length;

        } catch (error) {
            console.error('Cleanup user subscriptions error:', error);
            throw error;
        }
    }

    /**
     * Validate webhook notification
     */
    validateNotification(notification, subscription) {
        // Validate client state
        if (notification.clientState !== subscription.clientState) {
            throw new Error('Invalid client state');
        }

        // Validate subscription ID
        if (notification.subscriptionId !== subscription.subscriptionId) {
            throw new Error('Subscription ID mismatch');
        }

        // Validate tenant ID if available
        if (notification.tenantId && subscription.userId) {
            // Additional validation can be added here
        }

        return true;
    }

    /**
     * Get notification processor for resource type
     */
    getNotificationProcessor(resourceType) {
        const processors = {
            'messages': this.processMailNotification,
            'mailFolders': this.processMailFolderNotification,
            'events': this.processCalendarNotification,
            'contacts': this.processContactNotification,
            'drive': this.processDriveNotification,
            'teams': this.processTeamsNotification,
            'channels': this.processChannelNotification,
            'chats': this.processChatNotification,
            'presence': this.processPresenceNotification,
        };

        return processors[resourceType] || this.processGenericNotification;
    }

    /**
     * Process mail notification
     */
    async processMailNotification(user, notification, subscription) {
        const { changeType, resourceData } = notification;
        const userId = user._id.toString();

        const eventData = {
            changeType,
            messageId: resourceData?.id,
            subject: resourceData?.subject,
            from: resourceData?.from,
            receivedDateTime: resourceData?.receivedDateTime,
            isRead: resourceData?.isRead,
            hasAttachments: resourceData?.hasAttachments,
            importance: resourceData?.importance,
        };

        // Publish to Redis for real-time updates
        await redisClient.publish('mail-notifications', {
            userId,
            type: 'mailUpdate',
            data: eventData,
        });

        // Update user's last activity
        await user.updateLastActivity();
    }

    /**
     * Process generic notification
     */
    async processGenericNotification(user, notification, subscription) {
        const userId = user._id.toString();

        await redisClient.publish('generic-notifications', {
            userId,
            type: 'resourceUpdate',
            data: {
                resource: notification.resource,
                changeType: notification.changeType,
                resourceData: notification.resourceData,
            },
        });
    }
}

export default new SubscriptionService();