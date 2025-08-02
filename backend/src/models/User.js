import mongoose from 'mongoose';

/**
 * User schema for MongoDB
 * Stores user information and Microsoft 365 related data
 */
const userSchema = new mongoose.Schema({
    // Microsoft ID (unique identifier from Microsoft)
    microsoftId: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },

    // Basic user information
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
    },

    displayName: {
        type: String,
        required: true,
    },

    givenName: {
        type: String,
    },

    surname: {
        type: String,
    },

    jobTitle: {
        type: String,
    },

    department: {
        type: String,
    },

    officeLocation: {
        type: String,
    },

    // Profile picture URL
    profilePhoto: {
        type: String,
    },

    // User principal name (UPN)
    userPrincipalName: {
        type: String,
        required: true,
    },

    // Organization information
    tenantId: {
        type: String,
        required: true,
    },

    // User preferences
    preferences: {
        theme: {
            type: String,
            enum: ['light', 'dark', 'auto'],
            default: 'light',
        },

        language: {
            type: String,
            default: 'en',
        },

        timezone: {
            type: String,
            default: 'UTC',
        },

        // Default view settings
        defaultView: {
            type: String,
            enum: ['dashboard', 'sharepoint', 'outlook', 'teams'],
            default: 'dashboard',
        },

        // Notification settings
        notifications: {
            email: {
                type: Boolean,
                default: true,
            },
            desktop: {
                type: Boolean,
                default: true,
            },
            sound: {
                type: Boolean,
                default: true,
            },
        },
    },

    // Permission scopes granted by the user
    grantedScopes: [{
        type: String,
    }],

    // Last activity tracking
    lastLogin: {
        type: Date,
        default: Date.now,
    },

    lastActivity: {
        type: Date,
        default: Date.now,
    },

    // Account status
    isActive: {
        type: Boolean,
        default: true,
    },

    // Subscription information (for webhooks)
    subscriptions: [{
        resource: {
            type: String,
            enum: ['mail', 'calendar', 'contacts', 'files', 'teams'],
        },
        subscriptionId: String,
        expirationDateTime: Date,
        clientState: String,
    }],

    // Cached data for performance
    cache: {
        // Recent files accessed
        recentFiles: [{
            id: String,
            name: String,
            path: String,
            modifiedDateTime: Date,
            webUrl: String,
            mimeType: String,
        }],

        // Favorite teams/channels
        favoriteTeams: [{
            id: String,
            displayName: String,
            description: String,
        }],

        favoriteChannels: [{
            id: String,
            displayName: String,
            teamId: String,
            teamName: String,
        }],

        // Mail folders structure
        mailFolders: [{
            id: String,
            displayName: String,
            parentFolderId: String,
            childFolderCount: Number,
            unreadItemCount: Number,
            totalItemCount: Number,
        }],
    },

    // Metadata
    metadata: {
        // API usage statistics
        apiUsage: {
            lastReset: {
                type: Date,
                default: Date.now,
            },
            graphApiCalls: {
                type: Number,
                default: 0,
            },
        },

        // Storage usage
        storageUsage: {
            used: {
                type: Number,
                default: 0,
            },
            quota: {
                type: Number,
                default: 0,
            },
            lastUpdated: Date,
        },
    },
}, {
    timestamps: true,
    collection: 'users',
});

// Indexes for performance
userSchema.index({ email: 1, tenantId: 1 });
userSchema.index({ 'subscriptions.subscriptionId': 1 });
userSchema.index({ lastActivity: -1 });

// Virtual for full name
userSchema.virtual('fullName').get(function () {
    return `${this.givenName || ''} ${this.surname || ''}`.trim() || this.displayName;
});

// Methods

/**
 * Update last activity timestamp
 */
userSchema.methods.updateLastActivity = function () {
    this.lastActivity = new Date();
    return this.save();
};

/**
 * Add or update subscription
 */
userSchema.methods.addSubscription = function (subscription) {
    const existingIndex = this.subscriptions.findIndex(
        sub => sub.resource === subscription.resource
    );

    if (existingIndex >= 0) {
        this.subscriptions[existingIndex] = subscription;
    } else {
        this.subscriptions.push(subscription);
    }

    return this.save();
};

/**
 * Remove expired subscriptions
 */
userSchema.methods.removeExpiredSubscriptions = function () {
    const now = new Date();
    this.subscriptions = this.subscriptions.filter(
        sub => sub.expirationDateTime > now
    );
    return this.save();
};

/**
 * Update cached data
 */
userSchema.methods.updateCache = function (cacheType, data) {
    if (this.cache[cacheType]) {
        this.cache[cacheType] = data;
        this.markModified('cache');
        return this.save();
    }
    return Promise.resolve(this);
};

/**
 * Check if user has specific scope
 */
userSchema.methods.hasScope = function (scope) {
    return this.grantedScopes.includes(scope);
};

// Statics

/**
 * Find user by Microsoft ID or create new
 */
userSchema.statics.findOrCreate = async function (profile) {
    let user = await this.findOne({ microsoftId: profile.id });

    if (!user) {
        user = await this.create({
            microsoftId: profile.id,
            email: profile.mail || profile.userPrincipalName,
            displayName: profile.displayName,
            givenName: profile.givenName,
            surname: profile.surname,
            jobTitle: profile.jobTitle,
            department: profile.department,
            officeLocation: profile.officeLocation,
            userPrincipalName: profile.userPrincipalName,
            tenantId: profile.tid || profile.tenantId,
        });
    } else {
        // Update existing user with latest info
        user.displayName = profile.displayName;
        user.givenName = profile.givenName;
        user.surname = profile.surname;
        user.jobTitle = profile.jobTitle;
        user.department = profile.department;
        user.officeLocation = profile.officeLocation;
        user.lastLogin = new Date();
        await user.save();
    }

    return user;
};

/**
 * Get active users with subscriptions
 */
userSchema.statics.getActiveUsersWithSubscriptions = function () {
    return this.find({
        isActive: true,
        'subscriptions.0': { $exists: true }
    }).select('microsoftId email subscriptions');
};

const User = mongoose.model('User', userSchema);

export default User;