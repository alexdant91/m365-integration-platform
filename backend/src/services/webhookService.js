import crypto from 'crypto';
import Subscription from '../models/Subscription.js';
import User from '../models/User.js';
import redisClient from '../config/redis.js';
import subscriptionService from './subscriptionService.js';

/**
 * Webhook service
 * Handles webhook validation, processing, and security
 */
class WebhookService {
    /**
     * Validate webhook request
     */
    validateWebhookRequest(req) {
        // Check if it's a validation request
        if (req.query.validationToken) {
            return {
                isValidation: true,
                validationToken: req.query.validationToken,
            };
        }

        // Validate request body
        if (!req.body || !req.body.value || !Array.isArray(req.body.value)) {
            throw new Error('Invalid webhook payload');
        }

        return {
            isValidation: false,
            notifications: req.body.value,
        };
    }

    /**
     * Process webhook notifications
     */
    async processWebhookNotifications(notifications) {
        const results = {
            total: notifications.length,
            processed: 0,
            failed: 0,
            errors: [],
        };

        // Process each notification
        for (const notification of notifications) {
            try {
                await this.processSingleNotification(notification);
                results.processed++;
            } catch (error) {
                results.failed++;
                results.errors.push({
                    subscriptionId: notification.subscriptionId,
                    error: error.message,
                });
                console.error('Error processing notification:', error);
            }
        }

        return results;
    }

    /**
     * Process single notification
     */
    async processSingleNotification(notification) {
        const {
            subscriptionId,
            clientState,
            changeType,
            resource,
            resourceData,
            subscriptionExpirationDateTime,
            tenantId,
        } = notification;

        // Find subscription
        const subscription = await Subscription.findBySubscriptionId(subscriptionId);
        if (!subscription) {
            throw new Error(`Subscription not found: ${subscriptionId}`);
        }

        // Validate client state
        if (subscription.clientState !== clientState) {
            await subscription.recordError(new Error('Invalid client state'));
            throw new Error('Invalid client state');
        }

        // Check if subscription is active
        if (subscription.status !== 'active') {
            throw new Error(`Subscription is not active: ${subscription.status}`);
        }

        // Get user
        const user = await User.findById(subscription.userId);
        if (!user || !user.isActive) {
            throw new Error('User not found or inactive');
        }

        // Record notification received
        await subscription.recordNotification(true);

        // Process based on resource type
        await this.routeNotification(user, notification, subscription);

        // Check if subscription needs renewal
        if (subscriptionExpirationDateTime) {
            const expirationDate = new Date(subscriptionExpirationDateTime);
            if (expirationDate < new Date(Date.now() + (60 * 60 * 1000))) {
                // Expires within an hour, queue for renewal
                await this.queueSubscriptionRenewal(subscription._id);
            }
        }
    }

    /**
     * Route notification to appropriate handler
     */
    async routeNotification(user, notification, subscription) {
        const { resource, changeType, resourceData } = notification;
        const userId = user._id.toString();

        // Extract resource type from path
        const resourceParts = resource.split('/');
        const resourceType = resourceParts[1]; // e.g., 'me', 'teams', 'users'
        const subResourceType = resourceParts[2]; // e.g., 'messages', 'events', 'drive'

        // Build event data
        const eventData = {
            userId,
            changeType,
            resource,
            resourceData,
            timestamp: new Date(),
        };

        // Route based on resource type
        switch (resourceType) {
            case 'me':
                await this.handleUserResourceNotification(user, subResourceType, eventData);
                break;
            case 'teams':
                await this.handleTeamsNotification(user, resourceParts, eventData);
                break;
            case 'users':
                await this.handleUsersNotification(user, resourceParts, eventData);
                break;
            case 'chats':
                await this.handleChatsNotification(user, resourceParts, eventData);
                break;
            default:
                console.warn(`Unknown resource type: ${resourceType}`);
                await this.handleGenericNotification(user, eventData);
        }
    }

    /**
     * Handle user resource notifications (mail, calendar, drive)
     */
    async handleUserResourceNotification(user, resourceType, eventData) {
        const userId = eventData.userId;

        switch (resourceType) {
            case 'messages':
                await this.publishMailNotification(userId, eventData);
                break;
            case 'mailFolders':
                await this.publishMailFolderNotification(userId, eventData);
                break;
            case 'events':
                await this.publishCalendarNotification(userId, eventData);
                break;
            case 'contacts':
                await this.publishContactNotification(userId, eventData);
                break;
            case 'drive':
                await this.publishDriveNotification(userId, eventData);
                break;
            default:
                console.warn(`Unknown user resource type: ${resourceType}`);
        }
    }

    /**
     * Handle Teams notifications
     */
    async handleTeamsNotification(user, resourceParts, eventData) {
        const userId = eventData.userId;

        // Extract team and channel IDs if present
        const teamId = resourceParts[2];
        const channelId = resourceParts[4];

        if (channelId) {
            // Channel message notification
            await redisClient.publish('teams-notifications', {
                userId,
                type: 'channelMessage',
                data: {
                    teamId,
                    channelId,
                    ...eventData,
                },
            });
        } else {
            // Team update notification
            await redisClient.publish('teams-notifications', {
                userId,
                type: 'teamUpdate',
                data: {
                    teamId,
                    ...eventData,
                },
            });
        }
    }

    /**
     * Handle chat notifications
     */
    async handleChatsNotification(user, resourceParts, eventData) {
        const userId = eventData.userId;
        const chatId = resourceParts[2];

        await redisClient.publish('teams-notifications', {
            userId,
            type: 'chatMessage',
            data: {
                chatId,
                ...eventData,
            },
        });
    }

    /**
     * Handle users notifications (presence)
     */
    async handleUsersNotification(user, resourceParts, eventData) {
        const userId = eventData.userId;
        const targetUserId = resourceParts[2];
        const notificationType = resourceParts[3];

        if (notificationType === 'presence') {
            await redisClient.publish('presence-notifications', {
                userId,
                type: 'presenceUpdate',
                data: {
                    targetUserId,
                    ...eventData.resourceData,
                },
            });
        }
    }

    /**
     * Handle generic notifications
     */
    async handleGenericNotification(user, eventData) {
        await redisClient.publish('generic-notifications', {
            userId: eventData.userId,
            type: 'notification',
            data: eventData,
        });
    }

    /**
     * Publish mail notification
     */
    async publishMailNotification(userId, eventData) {
        const { changeType, resourceData } = eventData;

        await redisClient.publish('mail-notifications', {
            userId,
            type: 'mailUpdate',
            data: {
                changeType,
                messageId: resourceData?.id,
                subject: resourceData?.subject,
                from: resourceData?.from?.emailAddress,
                receivedDateTime: resourceData?.receivedDateTime,
                isRead: resourceData?.isRead,
                hasAttachments: resourceData?.hasAttachments,
                importance: resourceData?.importance,
                categories: resourceData?.categories,
                flag: resourceData?.flag,
            },
        });
    }

    /**
     * Publish mail folder notification
     */
    async publishMailFolderNotification(userId, eventData) {
        const { changeType, resourceData } = eventData;

        await redisClient.publish('mail-notifications', {
            userId,
            type: 'mailFolderUpdate',
            data: {
                changeType,
                folderId: resourceData?.id,
                displayName: resourceData?.displayName,
                parentFolderId: resourceData?.parentFolderId,
                childFolderCount: resourceData?.childFolderCount,
                unreadItemCount: resourceData?.unreadItemCount,
                totalItemCount: resourceData?.totalItemCount,
            },
        });
    }

    /**
     * Publish calendar notification
     */
    async publishCalendarNotification(userId, eventData) {
        const { changeType, resourceData } = eventData;

        await redisClient.publish('calendar-notifications', {
            userId,
            type: 'calendarUpdate',
            data: {
                changeType,
                eventId: resourceData?.id,
                subject: resourceData?.subject,
                start: resourceData?.start,
                end: resourceData?.end,
                location: resourceData?.location,
                organizer: resourceData?.organizer,
                attendees: resourceData?.attendees,
                isAllDay: resourceData?.isAllDay,
                importance: resourceData?.importance,
            },
        });
    }

    /**
     * Publish contact notification
     */
    async publishContactNotification(userId, eventData) {
        const { changeType, resourceData } = eventData;

        await redisClient.publish('contact-notifications', {
            userId,
            type: 'contactUpdate',
            data: {
                changeType,
                contactId: resourceData?.id,
                displayName: resourceData?.displayName,
                emailAddresses: resourceData?.emailAddresses,
                phones: resourceData?.phones,
            },
        });
    }

    /**
     * Publish drive notification
     */
    async publishDriveNotification(userId, eventData) {
        const { changeType, resourceData } = eventData;

        await redisClient.publish('file-notifications', {
            userId,
            type: 'fileUpdate',
            data: {
                changeType,
                itemId: resourceData?.id,
                name: resourceData?.name,
                size: resourceData?.size,
                webUrl: resourceData?.webUrl,
                lastModifiedBy: resourceData?.lastModifiedBy,
                lastModifiedDateTime: resourceData?.lastModifiedDateTime,
                parentReference: resourceData?.parentReference,
            },
        });
    }

    /**
     * Queue subscription for renewal
     */
    async queueSubscriptionRenewal(subscriptionId) {
        const renewalKey = 'subscription-renewal-queue';
        await redisClient.client.sadd(renewalKey, subscriptionId.toString());
    }

    /**
     * Process subscription renewal queue
     */
    async processRenewalQueue() {
        const renewalKey = 'subscription-renewal-queue';
        const subscriptionIds = await redisClient.client.smembers(renewalKey);

        const results = {
            total: subscriptionIds.length,
            renewed: 0,
            failed: 0,
        };

        for (const subscriptionId of subscriptionIds) {
            try {
                await subscriptionService.renewSubscription(subscriptionId);
                await redisClient.client.srem(renewalKey, subscriptionId);
                results.renewed++;
            } catch (error) {
                console.error(`Failed to renew subscription ${subscriptionId}:`, error);
                results.failed++;
            }
        }

        return results;
    }

    /**
     * Verify webhook signature (if implemented by Microsoft)
     */
    verifyWebhookSignature(req) {
        // Microsoft Graph doesn't currently sign webhook notifications
        // This is a placeholder for future implementation
        return true;
    }

    /**
     * Get webhook statistics
     */
    async getWebhookStatistics() {
        const stats = {
            pendingRenewals: await redisClient.client.scard('subscription-renewal-queue'),
            queuedNotifications: await redisClient.client.llen('notification-queue'),
            recentNotifications: [],
        };

        // Get recent notification stats from Redis
        const recentKeys = await redisClient.client.keys('notification-stats:*');
        for (const key of recentKeys.slice(0, 10)) {
            const data = await redisClient.client.get(key);
            if (data) {
                stats.recentNotifications.push(JSON.parse(data));
            }
        }

        return stats;
    }

    /**
     * Record notification statistics
     */
    async recordNotificationStats(notification, success = true) {
        const statsKey = `notification-stats:${Date.now()}`;
        const stats = {
            subscriptionId: notification.subscriptionId,
            resource: notification.resource,
            changeType: notification.changeType,
            success,
            timestamp: new Date(),
        };

        await redisClient.client.setex(
            statsKey,
            3600, // Keep for 1 hour
            JSON.stringify(stats)
        );
    }
}

export default new WebhookService();