import mongoose from 'mongoose';
import crypto from 'crypto';

/**
 * Subscription schema for MongoDB
 * Manages Microsoft Graph webhook subscriptions
 */
const subscriptionSchema = new mongoose.Schema({
    // Reference to user
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },

    // Microsoft Graph subscription ID
    subscriptionId: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },

    // Resource being monitored
    resource: {
        type: String,
        required: true,
        enum: [
            '/me/messages',
            '/me/mailFolders',
            '/me/events',
            '/me/contacts',
            '/me/drive/root',
            '/teams/{team-id}/channels/{channel-id}/messages',
            '/me/chats/getAllMessages',
            '/users/{user-id}/presence',
        ],
    },

    // Change types to monitor
    changeType: {
        type: String,
        required: true,
        enum: ['created', 'updated', 'deleted', 'created,updated', 'created,updated,deleted'],
        default: 'created,updated,deleted',
    },

    // Notification URL
    notificationUrl: {
        type: String,
        required: true,
    },

    // Client state for validation
    clientState: {
        type: String,
        required: true,
        default: () => crypto.randomBytes(32).toString('hex'),
    },

    // Expiration date/time
    expirationDateTime: {
        type: Date,
        required: true,
    },

    // Resource specific data
    resourceData: {
        // For Teams/Channels
        teamId: String,
        channelId: String,

        // For Mail folders
        folderId: String,

        // For Drive items
        driveId: String,
        itemId: String,

        // Additional metadata
        metadata: mongoose.Schema.Types.Mixed,
    },

    // Subscription status
    status: {
        type: String,
        enum: ['active', 'paused', 'expired', 'failed', 'deleted'],
        default: 'active',
    },

    // Error tracking
    lastError: {
        message: String,
        code: String,
        timestamp: Date,
    },

    // Statistics
    statistics: {
        // Total notifications received
        notificationsReceived: {
            type: Number,
            default: 0,
        },

        // Successful notifications processed
        notificationsProcessed: {
            type: Number,
            default: 0,
        },

        // Failed notifications
        notificationsFailed: {
            type: Number,
            default: 0,
        },

        // Last notification received
        lastNotificationAt: Date,

        // Renewal count
        renewalCount: {
            type: Number,
            default: 0,
        },

        // Last renewal
        lastRenewalAt: Date,
    },

    // Configuration
    config: {
        // Auto-renew subscription before expiry
        autoRenew: {
            type: Boolean,
            default: true,
        },

        // Renew when X minutes remaining
        renewBeforeMinutes: {
            type: Number,
            default: 60, // 1 hour before expiry
        },

        // Include resource data in notifications
        includeResourceData: {
            type: Boolean,
            default: false,
        },

        // Encryption certificate ID (if using encrypted notifications)
        encryptionCertificateId: String,
    },
}, {
    timestamps: true,
    collection: 'subscriptions',
});

// Indexes
subscriptionSchema.index({ expirationDateTime: 1 });
subscriptionSchema.index({ status: 1, 'config.autoRenew': 1 });
subscriptionSchema.index({ userId: 1, resource: 1 });

// Methods

/**
 * Check if subscription is expired
 */
subscriptionSchema.methods.isExpired = function () {
    return new Date() >= this.expirationDateTime;
};

/**
 * Check if subscription needs renewal
 */
subscriptionSchema.methods.needsRenewal = function () {
    if (!this.config.autoRenew || this.status !== 'active') {
        return false;
    }

    const renewalTime = new Date(
        this.expirationDateTime.getTime() - (this.config.renewBeforeMinutes * 60 * 1000)
    );

    return new Date() >= renewalTime;
};

/**
 * Update subscription after renewal
 */
subscriptionSchema.methods.updateRenewal = function (newExpirationDateTime) {
    this.expirationDateTime = newExpirationDateTime;
    this.statistics.renewalCount += 1;
    this.statistics.lastRenewalAt = new Date();
    return this.save();
};

/**
 * Record notification received
 */
subscriptionSchema.methods.recordNotification = function (success = true) {
    this.statistics.notificationsReceived += 1;
    this.statistics.lastNotificationAt = new Date();

    if (success) {
        this.statistics.notificationsProcessed += 1;
    } else {
        this.statistics.notificationsFailed += 1;
    }

    return this.save();
};

/**
 * Record error
 */
subscriptionSchema.methods.recordError = function (error) {
    this.lastError = {
        message: error.message || error,
        code: error.code,
        timestamp: new Date(),
    };

    // Update status if too many failures
    if (this.statistics.notificationsFailed > 10) {
        this.status = 'failed';
    }

    return this.save();
};

/**
 * Mark as expired
 */
subscriptionSchema.methods.markExpired = function () {
    this.status = 'expired';
    return this.save();
};

/**
 * Mark as deleted
 */
subscriptionSchema.methods.markDeleted = function () {
    this.status = 'deleted';
    return this.save();
};

/**
 * Pause subscription
 */
subscriptionSchema.methods.pause = function () {
    this.status = 'paused';
    return this.save();
};

/**
 * Resume subscription
 */
subscriptionSchema.methods.resume = function () {
    if (this.isExpired()) {
        this.status = 'expired';
    } else {
        this.status = 'active';
    }
    return this.save();
};

// Statics

/**
 * Find all active subscriptions for a user
 */
subscriptionSchema.statics.findActiveByUser = function (userId) {
    return this.find({
        userId,
        status: 'active',
        expirationDateTime: { $gt: new Date() },
    });
};

/**
 * Find all subscriptions needing renewal
 */
subscriptionSchema.statics.findNeedingRenewal = async function () {
    const subscriptions = await this.find({
        status: 'active',
        'config.autoRenew': true,
    });

    return subscriptions.filter(sub => sub.needsRenewal());
};

/**
 * Find subscription by Microsoft subscription ID
 */
subscriptionSchema.statics.findBySubscriptionId = function (subscriptionId) {
    return this.findOne({ subscriptionId });
};

/**
 * Create subscription with validation
 */
subscriptionSchema.statics.createSubscription = async function (data) {
    // Calculate expiration (max 4230 minutes for most resources)
    const maxMinutes = 4230;
    const expirationDateTime = new Date(Date.now() + (maxMinutes * 60 * 1000));

    const subscription = new this({
        userId: data.userId,
        subscriptionId: data.subscriptionId,
        resource: data.resource,
        changeType: data.changeType || 'created,updated,deleted',
        notificationUrl: data.notificationUrl,
        expirationDateTime: data.expirationDateTime || expirationDateTime,
        resourceData: data.resourceData || {},
        config: data.config || {},
    });

    return subscription.save();
};

/**
 * Clean up expired subscriptions
 */
subscriptionSchema.statics.cleanupExpired = async function () {
    const thirtyDaysAgo = new Date(Date.now() - (30 * 24 * 60 * 60 * 1000));

    // Mark expired subscriptions
    await this.updateMany(
        {
            status: 'active',
            expirationDateTime: { $lt: new Date() },
        },
        { status: 'expired' }
    );

    // Delete old expired subscriptions
    return this.deleteMany({
        status: { $in: ['expired', 'deleted'] },
        updatedAt: { $lt: thirtyDaysAgo },
    });
};

/**
 * Get subscription statistics for a user
 */
subscriptionSchema.statics.getUserStatistics = async function (userId) {
    const subscriptions = await this.find({ userId });

    const stats = {
        total: subscriptions.length,
        active: 0,
        expired: 0,
        failed: 0,
        totalNotifications: 0,
        resources: {},
    };

    subscriptions.forEach(sub => {
        // Status counts
        if (sub.status === 'active') stats.active++;
        else if (sub.status === 'expired') stats.expired++;
        else if (sub.status === 'failed') stats.failed++;

        // Notification count
        stats.totalNotifications += sub.statistics.notificationsReceived;

        // Resource breakdown
        const resourceType = sub.resource.split('/')[1]; // Extract main resource type
        stats.resources[resourceType] = (stats.resources[resourceType] || 0) + 1;
    });

    return stats;
};

const Subscription = mongoose.model('Subscription', subscriptionSchema);

export default Subscription;