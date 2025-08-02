import jwt from 'jsonwebtoken';
import redisClient from '../config/redis.js';
import User from '../models/User.js';

/**
 * Authentication middleware
 * Verifies JWT tokens and attaches user info to request
 */
export const authenticate = async (req, res, next) => {
    try {
        // Get token from header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                error: 'Authentication required',
                message: 'No token provided'
            });
        }

        const token = authHeader.substring(7);

        // Verify JWT
        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch (error) {
            if (error.name === 'TokenExpiredError') {
                return res.status(401).json({
                    error: 'Token expired',
                    message: 'Please login again'
                });
            }
            return res.status(401).json({
                error: 'Invalid token',
                message: error.message
            });
        }

        // Check if session exists in Redis
        const session = await redisClient.getSession(token);
        if (!session) {
            return res.status(401).json({
                error: 'Session expired',
                message: 'Please login again'
            });
        }

        // Get user from database
        const user = await User.findById(decoded.userId).select('-cache');
        if (!user || !user.isActive) {
            return res.status(401).json({
                error: 'User not found or inactive',
                message: 'Please contact administrator'
            });
        }

        // Update last activity
        user.updateLastActivity();

        // Attach user info to request
        req.user = {
            userId: user._id,
            email: user.email,
            displayName: user.displayName,
            tenantId: user.tenantId,
        };

        // Attach token for refresh purposes
        req.token = token;

        next();
    } catch (error) {
        console.error('Authentication middleware error:', error);
        res.status(500).json({
            error: 'Authentication failed',
            message: 'Internal server error'
        });
    }
};

/**
 * Optional authentication middleware
 * Continues even if no valid token, but attaches user if available
 */
export const optionalAuthenticate = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return next();
        }

        const token = authHeader.substring(7);

        // Try to verify JWT
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // Check session in Redis
            const session = await redisClient.getSession(token);
            if (session) {
                // Get user from database
                const user = await User.findById(decoded.userId).select('-cache');
                if (user && user.isActive) {
                    req.user = {
                        userId: user._id,
                        email: user.email,
                        displayName: user.displayName,
                        tenantId: user.tenantId,
                    };
                    req.token = token;
                }
            }
        } catch (error) {
            // Ignore errors for optional auth
        }

        next();
    } catch (error) {
        console.error('Optional authentication middleware error:', error);
        next();
    }
};

/**
 * Require specific Microsoft Graph scopes
 */
export const requireScopes = (requiredScopes) => {
    return async (req, res, next) => {
        try {
            if (!req.user) {
                return res.status(401).json({
                    error: 'Authentication required'
                });
            }

            // Get user with granted scopes
            const user = await User.findById(req.user.userId);

            if (!user) {
                return res.status(401).json({
                    error: 'User not found'
                });
            }

            // Check if user has all required scopes
            const missingScopes = requiredScopes.filter(
                scope => !user.grantedScopes.includes(scope)
            );

            if (missingScopes.length > 0) {
                return res.status(403).json({
                    error: 'Insufficient permissions',
                    message: 'Missing required scopes',
                    missingScopes
                });
            }

            next();
        } catch (error) {
            console.error('Require scopes middleware error:', error);
            res.status(500).json({
                error: 'Authorization failed',
                message: 'Internal server error'
            });
        }
    };
};

/**
 * Attach Socket.IO instance to request
 */
export const attachSocketIO = (io) => {
    return (req, res, next) => {
        req.io = io;
        next();
    };
};

/**
 * Rate limiting by user
 * Uses Redis to track API calls per user
 */
export const userRateLimit = (options = {}) => {
    const {
        windowMs = 60 * 1000, // 1 minute
        max = 100, // Max requests per window
        message = 'Too many requests',
        keyPrefix = 'ratelimit:',
    } = options;

    return async (req, res, next) => {
        if (!req.user) {
            return next();
        }

        const key = `${keyPrefix}${req.user.userId}`;
        const now = Date.now();
        const window = Math.floor(now / windowMs);
        const redisKey = `${key}:${window}`;

        try {
            const current = await redisClient.client.incr(redisKey);

            if (current === 1) {
                // Set expiry on first request in window
                await redisClient.client.expire(redisKey, Math.ceil(windowMs / 1000));
            }

            if (current > max) {
                return res.status(429).json({
                    error: 'Rate limit exceeded',
                    message,
                    retryAfter: windowMs,
                });
            }

            // Add rate limit headers
            res.setHeader('X-RateLimit-Limit', max);
            res.setHeader('X-RateLimit-Remaining', Math.max(0, max - current));
            res.setHeader('X-RateLimit-Reset', new Date((window + 1) * windowMs).toISOString());

            next();
        } catch (error) {
            console.error('Rate limit middleware error:', error);
            // Continue on error
            next();
        }
    };
};

/**
 * Validate request body
 */
export const validateBody = (schema) => {
    return (req, res, next) => {
        const { error } = schema.validate(req.body);

        if (error) {
            return res.status(400).json({
                error: 'Validation error',
                message: error.details[0].message,
            });
        }

        next();
    };
};

/**
 * Check if user is admin
 */
export const requireAdmin = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                error: 'Authentication required'
            });
        }

        const user = await User.findById(req.user.userId);

        if (!user || !user.isAdmin) {
            return res.status(403).json({
                error: 'Admin access required',
                message: 'Insufficient permissions'
            });
        }

        next();
    } catch (error) {
        console.error('Require admin middleware error:', error);
        res.status(500).json({
            error: 'Authorization failed',
            message: 'Internal server error'
        });
    }
};

export const ensureResourceAccess = (resource) => {
    return async (req, res, next) => {
        try {
            if (!req.user) {
                return res.status(401).json({
                    error: 'Authentication required'
                });
            }

            const user = await User.findById(req.user.userId);

            if (!user || !user.hasAccessToResource(resource)) {
                return res.status(403).json({
                    error: 'Access denied',
                    message: `You do not have access to ${resource}`
                });
            }

            next();
        } catch (error) {
            console.error(`Ensure resource access middleware error for ${resource}:`, error);
            res.status(500).json({
                error: 'Authorization failed',
                message: 'Internal server error'
            });
        }
    };
};

export default {
    authenticate,
    optionalAuthenticate,
    requireScopes,
    attachSocketIO,
    userRateLimit,
    validateBody,
    requireAdmin,
};