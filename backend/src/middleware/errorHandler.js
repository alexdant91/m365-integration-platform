/**
 * Error handling middleware
 * Provides consistent error responses and logging
 */

/**
 * Custom error class for API errors
 */
export class ApiError extends Error {
    constructor(statusCode, message, details = null) {
        super(message);
        this.statusCode = statusCode;
        this.details = details;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * Not found handler
 * Catches requests to undefined routes
 */
export const notFound = (req, res, next) => {
    const error = new ApiError(404, `Route not found: ${req.originalUrl}`);
    next(error);
};

/**
 * Global error handler
 * Processes all errors and sends appropriate responses
 */
export const errorHandler = (err, req, res, next) => {
    let error = { ...err };
    error.message = err.message;

    // Log error
    if (process.env.NODE_ENV === 'development') {
        console.error('Error:', err);
    } else {
        // Log only essential info in production
        console.error({
            message: err.message,
            statusCode: err.statusCode || 500,
            path: req.path,
            method: req.method,
            ip: req.ip,
            user: req.user?.email,
        });
    }

    // Handle specific error types

    // Mongoose bad ObjectId
    if (err.name === 'CastError') {
        const message = 'Invalid ID format';
        error = new ApiError(400, message);
    }

    // Mongoose duplicate key
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue)[0];
        const message = `Duplicate value for field: ${field}`;
        error = new ApiError(400, message);
    }

    // Mongoose validation error
    if (err.name === 'ValidationError') {
        const errors = Object.values(err.errors).map(e => e.message);
        const message = 'Validation failed';
        error = new ApiError(400, message, errors);
    }

    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        const message = 'Invalid token';
        error = new ApiError(401, message);
    }

    if (err.name === 'TokenExpiredError') {
        const message = 'Token expired';
        error = new ApiError(401, message);
    }

    // Microsoft Graph API errors
    if (err.statusCode && err.code) {
        const message = err.message || 'Microsoft Graph API error';
        error = new ApiError(err.statusCode, message, {
            code: err.code,
            requestId: err.requestId,
        });
    }

    // Default to 500 server error
    const statusCode = error.statusCode || 500;
    const message = error.message || 'Internal server error';

    res.status(statusCode).json({
        error: {
            message,
            statusCode,
            ...(error.details && { details: error.details }),
            ...(process.env.NODE_ENV === 'development' && {
                stack: err.stack,
                raw: err
            }),
        },
        timestamp: new Date().toISOString(),
        path: req.path,
        method: req.method,
    });
};

/**
 * Async error wrapper
 * Catches errors in async route handlers
 */
export const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * Validation error formatter
 * Formats validation errors consistently
 */
export const formatValidationError = (errors) => {
    return errors.map(error => ({
        field: error.path,
        message: error.message,
        value: error.value,
    }));
};

/**
 * Microsoft Graph error handler
 * Processes errors from Graph API calls
 */
export const handleGraphError = (error) => {
    if (error.response) {
        const { status, data } = error.response;
        const graphError = data.error || data;

        return new ApiError(
            status,
            graphError.message || 'Microsoft Graph API error',
            {
                code: graphError.code,
                innerError: graphError.innerError,
                requestId: error.response.headers['request-id'],
            }
        );
    }

    if (error.code === 'ECONNREFUSED') {
        return new ApiError(503, 'Microsoft Graph API unavailable');
    }

    return new ApiError(500, error.message || 'Unknown error occurred');
};

/**
 * Database error handler
 * Processes MongoDB errors
 */
export const handleDatabaseError = (error) => {
    if (error.name === 'MongoServerError') {
        if (error.code === 11000) {
            const field = Object.keys(error.keyPattern)[0];
            return new ApiError(409, `${field} already exists`);
        }
    }

    if (error.name === 'ValidationError') {
        const errors = Object.values(error.errors).map(err => ({
            field: err.path,
            message: err.message,
        }));
        return new ApiError(400, 'Validation failed', errors);
    }

    return new ApiError(500, 'Database error occurred');
};

/**
 * Request logger middleware
 */
export const requestLogger = (req, res, next) => {
    const start = Date.now();

    // Log response when finished
    res.on('finish', () => {
        const duration = Date.now() - start;
        const logData = {
            method: req.method,
            url: req.url,
            status: res.statusCode,
            duration: `${duration}ms`,
            ip: req.ip,
            userAgent: req.get('user-agent'),
            user: req.user?.email,
        };

        if (res.statusCode >= 400) {
            console.error('Request failed:', logData);
        } else if (process.env.NODE_ENV === 'development') {
            console.log('Request:', logData);
        }
    });

    next();
};

/**
 * Security headers middleware
 */
export const securityHeaders = (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
};

export default {
    ApiError,
    notFound,
    errorHandler,
    asyncHandler,
    formatValidationError,
    handleGraphError,
    handleDatabaseError,
    requestLogger,
    securityHeaders,
};