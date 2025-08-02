import crypto from 'crypto';
import { OFFICE_MIME_TYPES, FILE_TYPES, REGEX_PATTERNS } from './constants.js';

/**
 * Utility helper functions
 */

/**
 * Generate random string
 */
export const generateRandomString = (length = 32) => {
    return crypto.randomBytes(Math.ceil(length / 2)).toString('hex').slice(0, length);
};

/**
 * Generate secure token
 */
export const generateSecureToken = () => {
    return crypto.randomBytes(32).toString('base64url');
};

/**
 * Hash password or sensitive data
 */
export const hashData = (data, salt = '') => {
    return crypto
        .createHash('sha256')
        .update(data + salt)
        .digest('hex');
};

/**
 * Validate email format
 */
export const isValidEmail = (email) => {
    return REGEX_PATTERNS.EMAIL.test(email);
};

/**
 * Validate URL format
 */
export const isValidUrl = (url) => {
    return REGEX_PATTERNS.URL.test(url);
};

/**
 * Validate GUID format
 */
export const isValidGuid = (guid) => {
    return REGEX_PATTERNS.GUID.test(guid);
};

/**
 * Parse error object
 */
export const parseError = (error) => {
    if (error.response) {
        // Microsoft Graph API error
        return {
            message: error.response.data?.error?.message || error.message,
            code: error.response.data?.error?.code || error.code,
            status: error.response.status,
            details: error.response.data?.error?.innerError,
        };
    }

    return {
        message: error.message || 'Unknown error',
        code: error.code || 'UNKNOWN_ERROR',
        status: error.status || 500,
    };
};

/**
 * Format file size
 */
export const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

/**
 * Get file type from extension
 */
export const getFileType = (filename) => {
    const ext = filename.toLowerCase().split('.').pop();

    for (const [type, extensions] of Object.entries(FILE_TYPES)) {
        if (extensions.includes(`.${ext}`)) {
            return type.toLowerCase();
        }
    }

    return 'other';
};

/**
 * Check if file is Office document
 */
export const isOfficeDocument = (mimeType) => {
    return Object.values(OFFICE_MIME_TYPES).includes(mimeType);
};

/**
 * Get Office editor type
 */
export const getOfficeEditorType = (mimeType) => {
    if (mimeType === OFFICE_MIME_TYPES.WORD || mimeType === OFFICE_MIME_TYPES.WORD_OLD) {
        return 'word';
    }
    if (mimeType === OFFICE_MIME_TYPES.EXCEL || mimeType === OFFICE_MIME_TYPES.EXCEL_OLD) {
        return 'excel';
    }
    if (mimeType === OFFICE_MIME_TYPES.POWERPOINT || mimeType === OFFICE_MIME_TYPES.POWERPOINT_OLD) {
        return 'powerpoint';
    }
    return null;
};

/**
 * Paginate array
 */
export const paginate = (array, page = 1, limit = 10) => {
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;

    return {
        data: array.slice(startIndex, endIndex),
        pagination: {
            page,
            limit,
            total: array.length,
            totalPages: Math.ceil(array.length / limit),
            hasNext: endIndex < array.length,
            hasPrev: startIndex > 0,
        },
    };
};

/**
 * Sleep function for delays
 */
export const sleep = (ms) => {
    return new Promise(resolve => setTimeout(resolve, ms));
};

/**
 * Retry function with exponential backoff
 */
export const retry = async (fn, options = {}) => {
    const {
        maxAttempts = 3,
        delay = 1000,
        multiplier = 2,
        maxDelay = 30000,
    } = options;

    let lastError;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error;

            if (attempt === maxAttempts) {
                throw error;
            }

            const waitTime = Math.min(delay * Math.pow(multiplier, attempt - 1), maxDelay);
            await sleep(waitTime);
        }
    }

    throw lastError;
};

/**
 * Chunk array into smaller arrays
 */
export const chunkArray = (array, size) => {
    const chunks = [];
    for (let i = 0; i < array.length; i += size) {
        chunks.push(array.slice(i, i + size));
    }
    return chunks;
};

/**
 * Remove duplicate objects from array
 */
export const removeDuplicates = (array, key) => {
    return array.filter((item, index, self) =>
        index === self.findIndex((t) => t[key] === item[key])
    );
};

/**
 * Safe JSON parse
 */
export const safeJsonParse = (str, fallback = null) => {
    try {
        return JSON.parse(str);
    } catch (error) {
        return fallback;
    }
};

/**
 * Deep merge objects
 */
export const deepMerge = (target, source) => {
    const output = Object.assign({}, target);

    if (isObject(target) && isObject(source)) {
        Object.keys(source).forEach(key => {
            if (isObject(source[key])) {
                if (!(key in target)) {
                    Object.assign(output, { [key]: source[key] });
                } else {
                    output[key] = deepMerge(target[key], source[key]);
                }
            } else {
                Object.assign(output, { [key]: source[key] });
            }
        });
    }

    return output;
};

/**
 * Check if value is object
 */
const isObject = (item) => {
    return item && typeof item === 'object' && !Array.isArray(item);
};

/**
 * Sanitize filename
 */
export const sanitizeFilename = (filename) => {
    return filename
        .replace(/[^a-z0-9.\-_ ]/gi, '') // Remove special characters
        .replace(/\s+/g, '_') // Replace spaces with underscores
        .replace(/\.+/g, '.') // Remove multiple dots
        .replace(/^\./, '') // Remove leading dot
        .replace(/\.$/, ''); // Remove trailing dot
};

/**
 * Extract initials from name
 */
export const getInitials = (name) => {
    if (!name) return '';

    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) {
        return parts[0].substring(0, 2).toUpperCase();
    }

    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

/**
 * Format date relative to now
 */
export const formatRelativeDate = (date) => {
    const now = new Date();
    const past = new Date(date);
    const diffMs = now - past;
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSecs < 60) {
        return 'just now';
    } else if (diffMins < 60) {
        return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
    } else if (diffHours < 24) {
        return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    } else if (diffDays < 7) {
        return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    } else {
        return past.toLocaleDateString();
    }
};

/**
 * Build query string from object
 */
export const buildQueryString = (params) => {
    const queryParts = [];

    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') {
            queryParts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
        }
    }

    return queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
};

/**
 * Extract domain from email
 */
export const extractDomainFromEmail = (email) => {
    const parts = email.split('@');
    return parts.length === 2 ? parts[1] : null;
};

/**
 * Mask sensitive data
 */
export const maskSensitiveData = (data, visibleChars = 4) => {
    if (!data || data.length <= visibleChars * 2) {
        return data;
    }

    const start = data.substring(0, visibleChars);
    const end = data.substring(data.length - visibleChars);
    const masked = '*'.repeat(Math.max(data.length - visibleChars * 2, 3));

    return `${start}${masked}${end}`;
};

export default {
    generateRandomString,
    generateSecureToken,
    hashData,
    isValidEmail,
    isValidUrl,
    isValidGuid,
    parseError,
    formatFileSize,
    getFileType,
    isOfficeDocument,
    getOfficeEditorType,
    paginate,
    sleep,
    retry,
    chunkArray,
    removeDuplicates,
    safeJsonParse,
    deepMerge,
    sanitizeFilename,
    getInitials,
    formatRelativeDate,
    buildQueryString,
    extractDomainFromEmail,
    maskSensitiveData,
};