import mongoose from 'mongoose';
import crypto from 'crypto';

/**
 * Token schema for MongoDB
 * Stores OAuth tokens and refresh tokens securely
 */
const tokenSchema = new mongoose.Schema({
    // Reference to user
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },

    // Microsoft user ID for quick lookup
    microsoftId: {
        type: String,
        required: true,
        index: true,
    },

    // Encrypted access token
    accessToken: {
        type: String,
        required: true,
    },

    // Access token expiration
    accessTokenExpiresAt: {
        type: Date,
        required: true,
    },

    // Encrypted refresh token
    refreshToken: {
        type: String,
        required: true,
    },

    // Refresh token expiration (if provided)
    refreshTokenExpiresAt: {
        type: Date,
    },

    // ID token (encrypted)
    idToken: {
        type: String,
    },

    // Token type (usually 'Bearer')
    tokenType: {
        type: String,
        default: 'Bearer',
    },

    // Granted scopes
    scope: {
        type: String,
        required: true,
    },

    // Token metadata
    metadata: {
        // IP address when token was obtained
        ipAddress: String,

        // User agent
        userAgent: String,

        // Token source (login, refresh, etc.)
        source: {
            type: String,
            enum: ['login', 'refresh', 'admin'],
            default: 'login',
        },

        // Number of times refreshed
        refreshCount: {
            type: Number,
            default: 0,
        },

        // Last refreshed timestamp
        lastRefreshed: Date,
    },

    // Security
    isRevoked: {
        type: Boolean,
        default: false,
    },

    revokedAt: Date,
    revokedReason: String,
}, {
    timestamps: true,
    collection: 'tokens',
});

// Encryption key for tokens (should be in environment variable)
const ENCRYPTION_KEY = process.env.TOKEN_ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex');
const IV_LENGTH = 16;

// Encryption helper functions
const encrypt = (text) => {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(
        'aes-256-cbc',
        Buffer.from(ENCRYPTION_KEY, 'hex'),
        iv
    );
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString('hex') + ':' + encrypted.toString('hex');
};

const decrypt = (text) => {
    const textParts = text.split(':');
    const iv = Buffer.from(textParts.shift(), 'hex');
    const encryptedText = Buffer.from(textParts.join(':'), 'hex');
    const decipher = crypto.createDecipheriv(
        'aes-256-cbc',
        Buffer.from(ENCRYPTION_KEY, 'hex'),
        iv
    );
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString();
};

// Pre-save middleware to encrypt tokens
tokenSchema.pre('save', function (next) {
    if (this.isModified('accessToken') && !this.accessToken.includes(':')) {
        this.accessToken = encrypt(this.accessToken);
    }

    if (this.isModified('refreshToken') && !this.refreshToken.includes(':')) {
        this.refreshToken = encrypt(this.refreshToken);
    }

    if (this.isModified('idToken') && this.idToken && !this.idToken.includes(':')) {
        this.idToken = encrypt(this.idToken);
    }

    next();
});

// Methods

/**
 * Get decrypted access token
 */
tokenSchema.methods.getAccessToken = function () {
    return decrypt(this.accessToken);
};

/**
 * Get decrypted refresh token
 */
tokenSchema.methods.getRefreshToken = function () {
    return decrypt(this.refreshToken);
};

/**
 * Get decrypted ID token
 */
tokenSchema.methods.getIdToken = function () {
    return this.idToken ? decrypt(this.idToken) : null;
};

/**
 * Check if access token is expired
 */
tokenSchema.methods.isAccessTokenExpired = function () {
    return new Date() >= this.accessTokenExpiresAt;
};

/**
 * Check if refresh token is expired
 */
tokenSchema.methods.isRefreshTokenExpired = function () {
    if (!this.refreshTokenExpiresAt) {
        // If no expiration date, assume it doesn't expire
        return false;
    }
    return new Date() >= this.refreshTokenExpiresAt;
};

/**
 * Update tokens with new values
 */
tokenSchema.methods.updateTokens = function (tokenResponse, metadata = {}) {
    this.accessToken = tokenResponse.accessToken;
    this.accessTokenExpiresAt = new Date(Date.now() + (tokenResponse.expiresIn * 1000));

    if (tokenResponse.refreshToken) {
        this.refreshToken = tokenResponse.refreshToken;
    }

    if (tokenResponse.idToken) {
        this.idToken = tokenResponse.idToken;
    }

    // Update metadata
    this.metadata.lastRefreshed = new Date();
    this.metadata.refreshCount = (this.metadata.refreshCount || 0) + 1;

    if (metadata.ipAddress) {
        this.metadata.ipAddress = metadata.ipAddress;
    }

    if (metadata.userAgent) {
        this.metadata.userAgent = metadata.userAgent;
    }

    return this.save();
};

/**
 * Revoke token
 */
tokenSchema.methods.revoke = function (reason = 'User requested') {
    this.isRevoked = true;
    this.revokedAt = new Date();
    this.revokedReason = reason;
    return this.save();
};

/**
 * Convert to safe object (without sensitive data)
 */
tokenSchema.methods.toSafeObject = function () {
    return {
        id: this._id,
        userId: this.userId,
        scope: this.scope,
        accessTokenExpiresAt: this.accessTokenExpiresAt,
        isAccessTokenExpired: this.isAccessTokenExpired(),
        isRevoked: this.isRevoked,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt,
    };
};

// Statics

/**
 * Find valid token for user
 */
tokenSchema.statics.findValidToken = async function (userId) {
    const token = await this.findOne({
        userId,
        isRevoked: false,
    }).sort({ createdAt: -1 });

    if (!token) {
        return null;
    }

    // Check if refresh token is still valid
    if (token.isRefreshTokenExpired()) {
        await token.revoke('Refresh token expired');
        return null;
    }

    return token;
};

/**
 * Create or update token for user
 */
tokenSchema.statics.createOrUpdateToken = async function (userId, microsoftId, tokenResponse, metadata = {}) {
    // Find existing token
    let token = await this.findOne({
        userId,
        isRevoked: false,
    });

    if (token) {
        // Update existing token
        return token.updateTokens(tokenResponse, metadata);
    }

    // Create new token
    const expiresIn = tokenResponse.expiresIn || 3600;

    return this.create({
        userId,
        microsoftId,
        accessToken: tokenResponse.accessToken,
        accessTokenExpiresAt: new Date(Date.now() + (expiresIn * 1000)),
        refreshToken: tokenResponse.refreshToken,
        idToken: tokenResponse.idToken,
        scope: tokenResponse.scope || '',
        metadata: {
            ipAddress: metadata.ipAddress,
            userAgent: metadata.userAgent,
            source: metadata.source || 'login',
        },
    });
};

/**
 * Revoke all tokens for user
 */
tokenSchema.statics.revokeAllUserTokens = async function (userId, reason = 'Bulk revocation') {
    return this.updateMany(
        { userId, isRevoked: false },
        {
            isRevoked: true,
            revokedAt: new Date(),
            revokedReason: reason,
        }
    );
};

/**
 * Clean up expired tokens
 */
tokenSchema.statics.cleanupExpiredTokens = async function () {
    const thirtyDaysAgo = new Date(Date.now() - (30 * 24 * 60 * 60 * 1000));

    return this.deleteMany({
        $or: [
            { isRevoked: true, revokedAt: { $lt: thirtyDaysAgo } },
            { refreshTokenExpiresAt: { $lt: new Date() } },
        ],
    });
};

// Indexes
tokenSchema.index({ userId: 1, isRevoked: 1 });
tokenSchema.index({ microsoftId: 1, isRevoked: 1 });
tokenSchema.index({ accessTokenExpiresAt: 1 });
tokenSchema.index({ refreshTokenExpiresAt: 1 });

const Token = mongoose.model('Token', tokenSchema);

export default Token;