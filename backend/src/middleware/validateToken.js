import Token from '../models/Token.js';
import authController from '../controllers/authController.js';
import redisClient from '../config/redis.js';
import { ApiError } from './errorHandler.js';

/**
 * Token validation middleware
 * Ensures Microsoft Graph access tokens are valid and refreshes if needed
 */

/**
 * Validate and refresh Microsoft token if needed
 */
export const validateMicrosoftToken = async (req, res, next) => {
    try {
        if (!req.user) {
            throw new ApiError(401, 'Authentication required');
        }

        const { userId } = req.user;

        // Check Redis cache first
        const cachedTokens = await redisClient.getUserTokens(userId.toString());

        if (cachedTokens) {
            const expiresAt = new Date(cachedTokens.expiresAt);
            const now = new Date();
            const fiveMinutesFromNow = new Date(now.getTime() + (5 * 60 * 1000));

            // If token expires in less than 5 minutes, refresh it
            if (expiresAt <= fiveMinutesFromNow) {
                await refreshUserToken(userId);
            }

            return next();
        }

        // Check database
        const tokenDoc = await Token.findValidToken(userId);

        if (!tokenDoc) {
            throw new ApiError(401, 'No valid Microsoft token found. Please login again.');
        }

        // Check if token is expired or about to expire
        const fiveMinutesFromNow = new Date(Date.now() + (5 * 60 * 1000));

        if (tokenDoc.accessTokenExpiresAt <= fiveMinutesFromNow) {
            await refreshUserToken(userId);
        } else {
            // Cache in Redis
            await redisClient.setUserTokens(userId.toString(), {
                accessToken: tokenDoc.getAccessToken(),
                refreshToken: tokenDoc.getRefreshToken(),
                expiresAt: tokenDoc.accessTokenExpiresAt,
            }, Math.floor((tokenDoc.accessTokenExpiresAt - Date.now()) / 1000));
        }

        next();
    } catch (error) {
        console.error('Validate Microsoft token error:', error);

        if (error instanceof ApiError) {
            return res.status(error.statusCode).json({
                error: error.message,
                details: error.details,
            });
        }

        res.status(500).json({
            error: 'Token validation failed',
            message: error.message,
        });
    }
};

/**
 * Ensure specific Microsoft Graph resource access
 */
export const ensureResourceAccess = (resource) => {
    return async (req, res, next) => {
        try {
            if (!req.user) {
                throw new ApiError(401, 'Authentication required');
            }

            const { userId } = req.user;

            // Map resources to required scopes
            const resourceScopes = {
                'mail': ['Mail.Read', 'Mail.ReadWrite'],
                'calendar': ['Calendars.Read', 'Calendars.ReadWrite'],
                'files': ['Files.Read', 'Files.ReadWrite'],
                'teams': ['Team.ReadBasic.All', 'Channel.ReadBasic.All'],
                'sharepoint': ['Sites.Read.All', 'Sites.ReadWrite.All'],
            };

            const requiredScopes = resourceScopes[resource];

            if (!requiredScopes) {
                return next(); // Unknown resource, continue
            }

            // Check if user has required scopes
            const user = await User.findById(userId);
            const hasAccess = requiredScopes.some(scope =>
                user.grantedScopes.includes(scope)
            );

            if (!hasAccess) {
                throw new ApiError(403, `Insufficient permissions to access ${resource}`, {
                    required: requiredScopes,
                    granted: user.grantedScopes,
                });
            }

            next();
        } catch (error) {
            console.error('Ensure resource access error:', error);

            if (error instanceof ApiError) {
                return res.status(error.statusCode).json({
                    error: error.message,
                    details: error.details,
                });
            }

            res.status(500).json({
                error: 'Resource access validation failed',
                message: error.message,
            });
        }
    };
};

/**
 * Check token health and provide status
 */
export const checkTokenHealth = async (req, res, next) => {
    try {
        if (!req.user) {
            req.tokenHealth = { status: 'no-auth' };
            return next();
        }

        const { userId } = req.user;

        // Get token from cache or database
        let tokenInfo;
        const cachedTokens = await redisClient.getUserTokens(userId.toString());

        if (cachedTokens) {
            tokenInfo = {
                expiresAt: new Date(cachedTokens.expiresAt),
                source: 'cache',
            };
        } else {
            const tokenDoc = await Token.findValidToken(userId);
            if (tokenDoc) {
                tokenInfo = {
                    expiresAt: tokenDoc.accessTokenExpiresAt,
                    source: 'database',
                };
            }
        }

        if (!tokenInfo) {
            req.tokenHealth = {
                status: 'invalid',
                message: 'No valid token found'
            };
            return next();
        }

        const now = new Date();
        const timeUntilExpiry = tokenInfo.expiresAt - now;
        const minutesUntilExpiry = Math.floor(timeUntilExpiry / (1000 * 60));

        req.tokenHealth = {
            status: 'valid',
            expiresAt: tokenInfo.expiresAt,
            minutesUntilExpiry,
            source: tokenInfo.source,
            needsRefresh: minutesUntilExpiry < 10,
        };

        // Add token health to response headers
        res.setHeader('X-Token-Health', req.tokenHealth.status);
        res.setHeader('X-Token-Expires-In', minutesUntilExpiry);

        next();
    } catch (error) {
        console.error('Check token health error:', error);
        req.tokenHealth = {
            status: 'error',
            message: error.message
        };
        next();
    }
};

/**
 * Automatic token refresh for long-polling connections
 */
export const autoRefreshToken = (intervalMinutes = 30) => {
    return async (req, res, next) => {
        if (!req.user) {
            return next();
        }

        const { userId } = req.user;
        const refreshKey = `autorefresh:${userId}`;

        try {
            // Check if we've recently refreshed
            const lastRefresh = await redisClient.client.get(refreshKey);

            if (!lastRefresh) {
                // Set refresh timestamp
                await redisClient.client.setex(
                    refreshKey,
                    intervalMinutes * 60,
                    Date.now().toString()
                );

                // Refresh token in background
                setImmediate(async () => {
                    try {
                        await refreshUserToken(userId);
                    } catch (error) {
                        console.error('Background token refresh failed:', error);
                    }
                });
            }
        } catch (error) {
            console.error('Auto refresh token error:', error);
        }

        next();
    };
};

/**
 * Helper function to refresh user token
 */
async function refreshUserToken(userId) {
    try {
        const tokenDoc = await Token.findValidToken(userId);

        if (!tokenDoc) {
            throw new Error('No valid refresh token found');
        }

        // Use auth controller to refresh
        const accessToken = await authController.getValidAccessToken(userId);

        console.log(`Token refreshed for user ${userId}`);

        return accessToken;
    } catch (error) {
        console.error(`Failed to refresh token for user ${userId}:`, error);
        throw error;
    }
}

/**
 * Token expiry warning middleware
 * Adds warning header if token expires soon
 */
export const tokenExpiryWarning = async (req, res, next) => {
    if (!req.tokenHealth || req.tokenHealth.status !== 'valid') {
        return next();
    }

    const { minutesUntilExpiry } = req.tokenHealth;

    if (minutesUntilExpiry < 60) {
        res.setHeader('X-Token-Warning', `Token expires in ${minutesUntilExpiry} minutes`);

        if (minutesUntilExpiry < 15) {
            res.setHeader('X-Token-Warning-Level', 'critical');
        } else if (minutesUntilExpiry < 30) {
            res.setHeader('X-Token-Warning-Level', 'warning');
        } else {
            res.setHeader('X-Token-Warning-Level', 'info');
        }
    }

    next();
};

export default {
    validateMicrosoftToken,
    ensureResourceAccess,
    checkTokenHealth,
    autoRefreshToken,
    tokenExpiryWarning,
};