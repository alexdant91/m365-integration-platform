import authController from './authController.js';
import graphService from '../services/graphService.js';
import subscriptionService from '../services/subscriptionService.js';
import Subscription from '../models/Subscription.js';
import User from '../models/User.js';
import redisClient from '../config/redis.js';
import crypto from 'crypto';

/**
 * Subscription controller
 * Handles Microsoft Graph webhook subscriptions
 */
class SubscriptionController {
    /**
     * Create a new subscription
     */
    async createSubscription(req, res) {
        try {
            const { userId } = req.user;
            const {
                resource,
                changeType = 'created,updated,deleted',
                expirationMinutes = 4230, // Max for most resources
                clientState = crypto.randomBytes(32).toString('hex'),
            } = req.body;

            if (!resource) {
                return res.status(400).json({ error: 'Resource is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            // Calculate expiration time
            const expirationDateTime = new Date(Date.now() + (expirationMinutes * 60 * 1000));

            // Build notification URL
            const notificationUrl = `${process.env.WEBHOOK_URL}/notifications`;

            // Create subscription in Microsoft Graph
            const graphSubscription = await graphService.createSubscription(
                accessToken,
                {
                    resource,
                    changeType,
                    notificationUrl,
                    expirationDateTime: expirationDateTime.toISOString(),
                    clientState,
                }
            );

            // Store subscription in database
            const subscription = await Subscription.createSubscription({
                userId,
                subscriptionId: graphSubscription.id,
                resource,
                changeType,
                notificationUrl,
                clientState,
                expirationDateTime: new Date(graphSubscription.expirationDateTime),
                resourceData: this.extractResourceData(resource),
            });

            // Update user subscriptions
            const user = await User.findById(userId);
            await user.addSubscription({
                resource: resource.split('/')[1], // Extract main resource type
                subscriptionId: graphSubscription.id,
                expirationDateTime: new Date(graphSubscription.expirationDateTime),
                clientState,
            });

            res.json({
                success: true,
                subscription: {
                    id: subscription._id,
                    subscriptionId: subscription.subscriptionId,
                    resource: subscription.resource,
                    changeType: subscription.changeType,
                    expirationDateTime: subscription.expirationDateTime,
                    status: subscription.status,
                },
            });

        } catch (error) {
            console.error('Create subscription error:', error);
            res.status(500).json({
                error: 'Failed to create subscription',
                message: error.message,
            });
        }
    }

    /**
     * List user subscriptions
     */
    async getSubscriptions(req, res) {
        try {
            const { userId } = req.user;
            const { status } = req.query;

            const query = { userId };
            if (status) query.status = status;

            const subscriptions = await Subscription.find(query)
                .select('-clientState')
                .sort('-createdAt');

            res.json({
                subscriptions,
                count: subscriptions.length,
            });

        } catch (error) {
            console.error('Get subscriptions error:', error);
            res.status(500).json({
                error: 'Failed to get subscriptions',
                message: error.message,
            });
        }
    }

    /**
     * Get subscription details
     */
    async getSubscription(req, res) {
        try {
            const { userId } = req.user;
            const { subscriptionId } = req.params;

            const subscription = await Subscription.findOne({
                _id: subscriptionId,
                userId,
            }).select('-clientState');

            if (!subscription) {
                return res.status(404).json({ error: 'Subscription not found' });
            }

            res.json(subscription);

        } catch (error) {
            console.error('Get subscription error:', error);
            res.status(500).json({
                error: 'Failed to get subscription',
                message: error.message,
            });
        }
    }

    /**
     * Update subscription (renew)
     */
    async updateSubscription(req, res) {
        try {
            const { userId } = req.user;
            const { subscriptionId } = req.params;
            const { expirationMinutes = 4230 } = req.body;

            const subscription = await Subscription.findOne({
                _id: subscriptionId,
                userId,
            });

            if (!subscription) {
                return res.status(404).json({ error: 'Subscription not found' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            // Calculate new expiration time
            const expirationDateTime = new Date(Date.now() + (expirationMinutes * 60 * 1000));

            // Update subscription in Microsoft Graph
            const updatedGraphSubscription = await graphService.updateSubscription(
                accessToken,
                subscription.subscriptionId,
                {
                    expirationDateTime: expirationDateTime.toISOString(),
                }
            );

            // Update local subscription
            await subscription.updateRenewal(new Date(updatedGraphSubscription.expirationDateTime));

            res.json({
                success: true,
                subscription: {
                    id: subscription._id,
                    subscriptionId: subscription.subscriptionId,
                    expirationDateTime: subscription.expirationDateTime,
                    renewalCount: subscription.statistics.renewalCount,
                },
            });

        } catch (error) {
            console.error('Update subscription error:', error);
            res.status(500).json({
                error: 'Failed to update subscription',
                message: error.message,
            });
        }
    }

    /**
     * Delete subscription
     */
    async deleteSubscription(req, res) {
        try {
            const { userId } = req.user;
            const { subscriptionId } = req.params;

            const subscription = await Subscription.findOne({
                _id: subscriptionId,
                userId,
            });

            if (!subscription) {
                return res.status(404).json({ error: 'Subscription not found' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            // Delete from Microsoft Graph
            try {
                await graphService.deleteSubscription(accessToken, subscription.subscriptionId);
            } catch (error) {
                console.warn('Failed to delete from Graph:', error.message);
            }

            // Mark as deleted in database
            await subscription.markDeleted();

            res.json({
                success: true,
                message: 'Subscription deleted successfully',
            });

        } catch (error) {
            console.error('Delete subscription error:', error);
            res.status(500).json({
                error: 'Failed to delete subscription',
                message: error.message,
            });
        }
    }

    /**
     * Handle webhook notifications
     */
    async handleNotification(req, res) {
        try {
            const { validationToken } = req.query;

            // Handle validation request
            if (validationToken) {
                console.log('Validating webhook:', validationToken);
                return res.type('text/plain').send(validationToken);
            }

            // Handle notifications
            const { value } = req.body;

            if (!value || !Array.isArray(value)) {
                return res.status(400).json({ error: 'Invalid notification format' });
            }

            // Process notifications asynchronously
            setImmediate(async () => {
                for (const notification of value) {
                    try {
                        await this.processNotification(notification);
                    } catch (error) {
                        console.error('Error processing notification:', error);
                    }
                }
            });

            // Acknowledge receipt immediately
            res.status(202).send();

        } catch (error) {
            console.error('Handle notification error:', error);
            res.status(500).json({
                error: 'Failed to handle notification',
                message: error.message,
            });
        }
    }

    /**
     * Process individual notification
     */
    async processNotification(notification) {
        const {
            subscriptionId,
            clientState,
            changeType,
            resource,
            resourceData,
            tenantId,
        } = notification;

        // Find subscription
        const subscription = await Subscription.findBySubscriptionId(subscriptionId);
        if (!subscription) {
            console.error('Subscription not found:', subscriptionId);
            return;
        }

        // Validate client state
        if (subscription.clientState !== clientState) {
            console.error('Invalid client state for subscription:', subscriptionId);
            await subscription.recordError(new Error('Invalid client state'));
            return;
        }

        // Record notification received
        await subscription.recordNotification(true);

        // Get user
        const user = await User.findById(subscription.userId);
        if (!user) {
            console.error('User not found for subscription:', subscription.userId);
            return;
        }

        // Process based on resource type
        const resourceType = resource.split('/')[1]; // Extract main resource type

        try {
            switch (resourceType) {
                case 'me':
                    await this.processUserNotification(user, notification, subscription);
                    break;
                case 'teams':
                    await this.processTeamsNotification(user, notification, subscription);
                    break;
                case 'chats':
                    await this.processChatNotification(user, notification, subscription);
                    break;
                case 'users':
                    await this.processPresenceNotification(user, notification, subscription);
                    break;
                default:
                    console.warn('Unknown resource type:', resourceType);
            }
        } catch (error) {
            console.error('Error processing notification:', error);
            await subscription.recordError(error);
        }
    }

    /**
     * Process user-related notifications (mail, calendar, files)
     */
    async processUserNotification(user, notification, subscription) {
        const { resource, changeType, resourceData } = notification;

        if (resource.includes('/messages')) {
            // Mail notification
            await this.processMailNotification(user, notification);
        } else if (resource.includes('/events')) {
            // Calendar notification
            await this.processCalendarNotification(user, notification);
        } else if (resource.includes('/drive')) {
            // Files notification
            await this.processFilesNotification(user, notification);
        }
    }

    /**
     * Process mail notifications
     */
    async processMailNotification(user, notification) {
        const { changeType, resourceData } = notification;
        const userId = user._id.toString();

        // Publish to Redis for cross-server communication
        await redisClient.publish('mail-notifications', {
            userId,
            type: 'mailUpdate',
            data: {
                changeType,
                messageId: resourceData?.id,
                subject: resourceData?.subject,
                from: resourceData?.from,
                receivedDateTime: resourceData?.receivedDateTime,
                isRead: resourceData?.isRead,
            },
        });

        // Emit via Socket.IO (handled by Redis subscription)
    }

    /**
     * Process calendar notifications
     */
    async processCalendarNotification(user, notification) {
        const { changeType, resourceData } = notification;
        const userId = user._id.toString();

        await redisClient.publish('calendar-notifications', {
            userId,
            type: 'calendarUpdate',
            data: {
                changeType,
                eventId: resourceData?.id,
                subject: resourceData?.subject,
                start: resourceData?.start,
                end: resourceData?.end,
            },
        });
    }

    /**
     * Process files notifications
     */
    async processFilesNotification(user, notification) {
        const { changeType, resourceData } = notification;
        const userId = user._id.toString();

        await redisClient.publish('file-notifications', {
            userId,
            type: 'fileUpdate',
            data: {
                changeType,
                itemId: resourceData?.id,
                name: resourceData?.name,
                modifiedBy: resourceData?.lastModifiedBy,
                modifiedDateTime: resourceData?.lastModifiedDateTime,
            },
        });
    }

    /**
     * Process Teams notifications
     */
    async processTeamsNotification(user, notification, subscription) {
        const { changeType, resourceData } = notification;
        const userId = user._id.toString();

        // Extract team and channel IDs from resource
        const teamId = subscription.resourceData?.teamId;
        const channelId = subscription.resourceData?.channelId;

        await redisClient.publish('teams-notifications', {
            userId,
            type: 'teamsUpdate',
            data: {
                changeType,
                teamId,
                channelId,
                messageId: resourceData?.id,
                from: resourceData?.from,
                createdDateTime: resourceData?.createdDateTime,
            },
        });
    }

    /**
     * Process chat notifications
     */
    async processChatNotification(user, notification, subscription) {
        const { changeType, resourceData } = notification;
        const userId = user._id.toString();

        await redisClient.publish('teams-notifications', {
            userId,
            type: 'chatUpdate',
            data: {
                changeType,
                chatId: resourceData?.chatId,
                messageId: resourceData?.id,
                from: resourceData?.from,
                createdDateTime: resourceData?.createdDateTime,
            },
        });
    }

    /**
     * Process presence notifications
     */
    async processPresenceNotification(user, notification, subscription) {
        const { changeType, resourceData } = notification;
        const userId = user._id.toString();

        await redisClient.publish('presence-notifications', {
            userId,
            type: 'presenceUpdate',
            data: {
                targetUserId: resourceData?.id,
                availability: resourceData?.availability,
                activity: resourceData?.activity,
            },
        });
    }

    /**
     * Get subscription statistics
     */
    async getSubscriptionStats(req, res) {
        try {
            const { userId } = req.user;

            const stats = await Subscription.getUserStatistics(userId);

            res.json(stats);

        } catch (error) {
            console.error('Get subscription stats error:', error);
            res.status(500).json({
                error: 'Failed to get subscription statistics',
                message: error.message,
            });
        }
    }

    /**
     * Renew expiring subscriptions (called by cron job)
     */
    async renewExpiringSubscriptions() {
        try {
            const subscriptions = await Subscription.findNeedingRenewal();

            for (const subscription of subscriptions) {
                try {
                    const user = await User.findById(subscription.userId);
                    if (!user || !user.isActive) continue;

                    const accessToken = await authController.getValidAccessToken(user._id);

                    // Calculate new expiration time
                    const expirationDateTime = new Date(Date.now() + (4230 * 60 * 1000));

                    // Update subscription in Microsoft Graph
                    const updatedGraphSubscription = await graphService.updateSubscription(
                        accessToken,
                        subscription.subscriptionId,
                        {
                            expirationDateTime: expirationDateTime.toISOString(),
                        }
                    );

                    // Update local subscription
                    await subscription.updateRenewal(
                        new Date(updatedGraphSubscription.expirationDateTime)
                    );

                    console.log(`Renewed subscription ${subscription.subscriptionId} for user ${user.email}`);
                } catch (error) {
                    console.error(`Failed to renew subscription ${subscription._id}:`, error);
                    await subscription.recordError(error);
                }
            }
        } catch (error) {
            console.error('Renew expiring subscriptions error:', error);
        }
    }

    /**
     * Extract resource-specific data from resource string
     */
    extractResourceData(resource) {
        const data = {};

        // Extract IDs from resource string
        const teamMatch = resource.match(/teams\/([^\/]+)/);
        const channelMatch = resource.match(/channels\/([^\/]+)/);
        const chatMatch = resource.match(/chats\/([^\/]+)/);

        if (teamMatch) data.teamId = teamMatch[1];
        if (channelMatch) data.channelId = channelMatch[1];
        if (chatMatch) data.chatId = chatMatch[1];

        return data;
    }
}

export default new SubscriptionController();