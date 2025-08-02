import Token from '../models/Token.js';
import User from '../models/User.js';
import redisClient from '../config/redis.js';
import { msalClient, getAllScopes } from '../config/m365.js';

/**
 * Token management service
 * Handles token operations, caching, and refresh logic
 */
class TokenService {
    /**
     * Get valid access token for user
     * Checks cache first, then database, refreshes if needed
     */
    async getValidAccessToken(userId) {
        try {
            // Check Redis cache first
            const cachedTokens = await redisClient.getUserTokens(userId.toString());

            if (cachedTokens) {
                const expiresAt = new Date(cachedTokens.expiresAt);
                const now = new Date();

                // If token is valid for more than 5 minutes, use it
                if (expiresAt > new Date(now.getTime() + (5 * 60 * 1000))) {
                    return cachedTokens.accessToken;
                }
            }

            // Get from database
            const tokenDoc = await Token.findValidToken(userId);

            if (!tokenDoc) {
                throw new Error('No valid token found for user');
            }

            // Check if token needs refresh
            const now = new Date();
            const fiveMinutesFromNow = new Date(now.getTime() + (5 * 60 * 1000));

            if (tokenDoc.accessTokenExpiresAt <= fiveMinutesFromNow) {
                // Refresh the token
                return await this.refreshAccessToken(userId, tokenDoc);
            }

            // Token is still valid, cache it
            await this.cacheTokens(userId, {
                accessToken: tokenDoc.getAccessToken(),
                refreshToken: tokenDoc.getRefreshToken(),
                expiresAt: tokenDoc.accessTokenExpiresAt,
            });

            return tokenDoc.getAccessToken();

        } catch (error) {
            console.error('Get valid access token error:', error);
            throw error;
        }
    }

    /**
     * Refresh access token using refresh token
     */
    async refreshAccessToken(userId, tokenDoc = null) {
        try {
            // Get token document if not provided
            if (!tokenDoc) {
                tokenDoc = await Token.findValidToken(userId);
                if (!tokenDoc) {
                    throw new Error('No valid refresh token found');
                }
            }

            // Use MSAL to refresh token
            const refreshTokenRequest = {
                refreshToken: tokenDoc.getRefreshToken(),
                scopes: getAllScopes(),
            };

            const tokenResponse = await msalClient.acquireTokenByRefreshToken(refreshTokenRequest);

            // Update tokens in database
            const tokenData = {
                accessToken: tokenResponse.accessToken,
                refreshToken: tokenResponse.refreshToken || tokenDoc.getRefreshToken(),
                idToken: tokenResponse.idToken,
                expiresIn: tokenResponse.expiresOn
                    ? Math.floor((new Date(tokenResponse.expiresOn) - new Date()) / 1000)
                    : 3600,
                scope: tokenResponse.scopes.join(' '),
            };

            await tokenDoc.updateTokens(tokenData);

            // Cache new tokens
            await this.cacheTokens(userId, {
                accessToken: tokenResponse.accessToken,
                refreshToken: tokenData.refreshToken,
                expiresAt: tokenResponse.expiresOn,
            });

            return tokenResponse.accessToken;

        } catch (error) {
            console.error('Refresh access token error:', error);

            // If refresh fails, invalidate the token
            if (tokenDoc) {
                await tokenDoc.revoke('Refresh failed');
            }

            throw error;
        }
    }

    /**
     * Cache tokens in Redis
     */
    async cacheTokens(userId, tokens) {
        try {
            const ttl = tokens.expiresAt
                ? Math.floor((new Date(tokens.expiresAt) - new Date()) / 1000)
                : 3600;

            await redisClient.setUserTokens(userId.toString(), tokens, ttl);
        } catch (error) {
            console.error('Cache tokens error:', error);
            // Don't throw, caching is not critical
        }
    }

    /**
     * Clear token cache for user
     */
    async clearTokenCache(userId) {
        try {
            await redisClient.deleteUserTokens(userId.toString());
        } catch (error) {
            console.error('Clear token cache error:', error);
        }
    }

    /**
     * Store new tokens for user
     */
    async storeTokens(userId, microsoftId, tokenResponse, metadata = {}) {
        try {
            // Prepare token data
            const tokenData = {
                accessToken: tokenResponse.accessToken,
                refreshToken: tokenResponse.refreshToken,
                idToken: tokenResponse.idToken,
                expiresIn: tokenResponse.expiresOn
                    ? Math.floor((new Date(tokenResponse.expiresOn) - new Date()) / 1000)
                    : tokenResponse.expiresIn || 3600,
                scope: Array.isArray(tokenResponse.scopes)
                    ? tokenResponse.scopes.join(' ')
                    : tokenResponse.scope || '',
            };

            // Store in database
            await Token.createOrUpdateToken(userId, microsoftId, tokenData, metadata);

            // Cache in Redis
            await this.cacheTokens(userId, {
                accessToken: tokenResponse.accessToken,
                refreshToken: tokenResponse.refreshToken,
                expiresAt: tokenResponse.expiresOn || new Date(Date.now() + (tokenData.expiresIn * 1000)),
            });

            return true;

        } catch (error) {
            console.error('Store tokens error:', error);
            throw error;
        }
    }

    /**
     * Revoke all tokens for user
     */
    async revokeUserTokens(userId, reason = 'User requested') {
        try {
            // Revoke in database
            await Token.revokeAllUserTokens(userId, reason);

            // Clear cache
            await this.clearTokenCache(userId);

            return true;

        } catch (error) {
            console.error('Revoke user tokens error:', error);
            throw error;
        }
    }

    /**
     * Check token health for user
     */
    async checkTokenHealth(userId) {
        try {
            // Try cache first
            const cachedTokens = await redisClient.getUserTokens(userId.toString());

            if (cachedTokens) {
                const expiresAt = new Date(cachedTokens.expiresAt);
                const now = new Date();
                const minutesUntilExpiry = Math.floor((expiresAt - now) / (1000 * 60));

                return {
                    status: 'valid',
                    source: 'cache',
                    expiresAt,
                    minutesUntilExpiry,
                    needsRefresh: minutesUntilExpiry < 10,
                };
            }

            // Check database
            const tokenDoc = await Token.findValidToken(userId);

            if (!tokenDoc) {
                return {
                    status: 'invalid',
                    message: 'No valid token found',
                };
            }

            const now = new Date();
            const minutesUntilExpiry = Math.floor((tokenDoc.accessTokenExpiresAt - now) / (1000 * 60));

            return {
                status: tokenDoc.isAccessTokenExpired() ? 'expired' : 'valid',
                source: 'database',
                expiresAt: tokenDoc.accessTokenExpiresAt,
                minutesUntilExpiry: Math.max(0, minutesUntilExpiry),
                needsRefresh: minutesUntilExpiry < 10,
                refreshTokenValid: !tokenDoc.isRefreshTokenExpired(),
            };

        } catch (error) {
            console.error('Check token health error:', error);
            return {
                status: 'error',
                message: error.message,
            };
        }
    }

    /**
     * Get token statistics for user
     */
    async getTokenStatistics(userId) {
        try {
            const tokens = await Token.find({ userId }).sort('-createdAt').limit(10);

            const stats = {
                totalTokens: tokens.length,
                activeTokens: tokens.filter(t => !t.isRevoked).length,
                revokedTokens: tokens.filter(t => t.isRevoked).length,
                averageRefreshCount: tokens.reduce((sum, t) => sum + (t.metadata.refreshCount || 0), 0) / tokens.length || 0,
                lastTokenIssued: tokens[0]?.createdAt,
                tokenHistory: tokens.map(t => ({
                    id: t._id,
                    issued: t.createdAt,
                    expires: t.accessTokenExpiresAt,
                    revoked: t.isRevoked,
                    refreshCount: t.metadata.refreshCount || 0,
                    source: t.metadata.source,
                })),
            };

            return stats;

        } catch (error) {
            console.error('Get token statistics error:', error);
            throw error;
        }
    }

    /**
     * Bulk refresh tokens for active users
     * Used by scheduled jobs
     */
    async bulkRefreshTokens(minutesUntilExpiry = 60) {
        try {
            const expiryThreshold = new Date(Date.now() + (minutesUntilExpiry * 60 * 1000));

            // Find tokens expiring soon
            const expiringTokens = await Token.find({
                isRevoked: false,
                accessTokenExpiresAt: { $lt: expiryThreshold },
            }).populate('userId');

            const results = {
                total: expiringTokens.length,
                refreshed: 0,
                failed: 0,
                errors: [],
            };

            for (const token of expiringTokens) {
                try {
                    if (!token.userId || !token.userId.isActive) {
                        continue;
                    }

                    await this.refreshAccessToken(token.userId._id, token);
                    results.refreshed++;

                } catch (error) {
                    results.failed++;
                    results.errors.push({
                        userId: token.userId._id,
                        error: error.message,
                    });
                }
            }

            return results;

        } catch (error) {
            console.error('Bulk refresh tokens error:', error);
            throw error;
        }
    }

    /**
     * Clean up expired and revoked tokens
     * Used by scheduled jobs
     */
    async cleanupOldTokens() {
        try {
            const result = await Token.cleanupExpiredTokens();
            return result;
        } catch (error) {
            console.error('Cleanup old tokens error:', error);
            throw error;
        }
    }

    /**
     * Emergency revoke all tokens
     * Used in security incidents
     */
    async emergencyRevokeAllTokens(reason = 'Security incident') {
        try {
            // Revoke all tokens in database
            const result = await Token.updateMany(
                { isRevoked: false },
                {
                    isRevoked: true,
                    revokedAt: new Date(),
                    revokedReason: reason,
                }
            );

            // Clear all token caches
            const users = await User.find({ isActive: true });

            for (const user of users) {
                await this.clearTokenCache(user._id);
            }

            return {
                tokensRevoked: result.modifiedCount,
                usersAffected: users.length,
            };

        } catch (error) {
            console.error('Emergency revoke all tokens error:', error);
            throw error;
        }
    }
}

export default new TokenService();