/**
 * Application constants
 */

export const APP_NAME = 'M365 Integration Platform';
export const APP_VERSION = '1.0.0';

// HTTP Status Codes
export const HTTP_STATUS = {
    OK: 200,
    CREATED: 201,
    ACCEPTED: 202,
    NO_CONTENT: 204,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    UNPROCESSABLE_ENTITY: 422,
    TOO_MANY_REQUESTS: 429,
    INTERNAL_SERVER_ERROR: 500,
    BAD_GATEWAY: 502,
    SERVICE_UNAVAILABLE: 503,
};

// Token constants
export const TOKEN_TYPES = {
    ACCESS: 'access',
    REFRESH: 'refresh',
    ID: 'id',
};

// Subscription resources
export const SUBSCRIPTION_RESOURCES = {
    MAIL: 'mail',
    MAIL_FOLDERS: 'mailFolders',
    CALENDAR: 'calendar',
    CONTACTS: 'contacts',
    DRIVE: 'drive',
    TEAMS: 'teams',
    CHANNELS: 'channels',
    CHATS: 'chats',
    PRESENCE: 'presence',
};

// File types
export const FILE_TYPES = {
    WORD: ['.doc', '.docx', '.docm', '.dot', '.dotx'],
    EXCEL: ['.xls', '.xlsx', '.xlsm', '.xlsb', '.xlt', '.xltx'],
    POWERPOINT: ['.ppt', '.pptx', '.pptm', '.pot', '.potx', '.pps', '.ppsx'],
    PDF: ['.pdf'],
    IMAGE: ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.svg', '.webp'],
    VIDEO: ['.mp4', '.avi', '.mov', '.wmv', '.flv', '.mkv', '.webm'],
    AUDIO: ['.mp3', '.wav', '.flac', '.aac', '.ogg', '.wma'],
    TEXT: ['.txt', '.md', '.csv', '.log', '.json', '.xml'],
    CODE: ['.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.c', '.cpp', '.cs', '.php', '.rb', '.go', '.rs'],
};

// MIME types for Office files
export const OFFICE_MIME_TYPES = {
    WORD: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    WORD_OLD: 'application/msword',
    EXCEL: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    EXCEL_OLD: 'application/vnd.ms-excel',
    POWERPOINT: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    POWERPOINT_OLD: 'application/vnd.ms-powerpoint',
    PDF: 'application/pdf',
};

// Teams constants
export const TEAMS_CONSTANTS = {
    MAX_MESSAGE_LENGTH: 28000,
    MAX_CHANNEL_NAME_LENGTH: 50,
    MAX_CHANNEL_DESCRIPTION_LENGTH: 1024,
    MEMBERSHIP_TYPES: ['standard', 'private', 'shared'],
    MESSAGE_IMPORTANCE: ['normal', 'high', 'urgent'],
};

// Mail constants
export const MAIL_CONSTANTS = {
    MAX_SUBJECT_LENGTH: 255,
    MAX_RECIPIENTS: 500,
    MAX_ATTACHMENT_SIZE: 25 * 1024 * 1024, // 25MB
    IMPORTANCE_LEVELS: ['low', 'normal', 'high'],
    FLAG_STATUS: ['notFlagged', 'complete', 'flagged'],
    DEFAULT_PAGE_SIZE: 25,
    MAX_PAGE_SIZE: 100,
};

// Rate limits
export const RATE_LIMITS = {
    DEFAULT: {
        WINDOW_MS: 15 * 60 * 1000, // 15 minutes
        MAX_REQUESTS: 100,
    },
    AUTH: {
        WINDOW_MS: 15 * 60 * 1000, // 15 minutes
        MAX_REQUESTS: 5,
    },
    API: {
        WINDOW_MS: 1 * 60 * 1000, // 1 minute
        MAX_REQUESTS: 60,
    },
};

// Cache TTL (in seconds)
export const CACHE_TTL = {
    SHORT: 60, // 1 minute
    MEDIUM: 300, // 5 minutes
    LONG: 3600, // 1 hour
    DAY: 86400, // 24 hours
    WEEK: 604800, // 7 days
};

// Socket.IO events
export const SOCKET_EVENTS = {
    // Connection
    CONNECT: 'connect',
    DISCONNECT: 'disconnect',
    ERROR: 'error',

    // Authentication
    AUTHENTICATE: 'authenticate',
    AUTHENTICATED: 'authenticated',

    // Subscriptions
    SUBSCRIBE: 'subscribe',
    UNSUBSCRIBE: 'unsubscribe',
    SUBSCRIBED: 'subscribed',
    UNSUBSCRIBED: 'unsubscribed',

    // Real-time updates
    MAIL_UPDATE: 'mailUpdate',
    FILE_UPDATE: 'fileUpdate',
    TEAMS_UPDATE: 'teamsUpdate',
    PRESENCE_UPDATE: 'presenceUpdate',

    // Messages
    NEW_MESSAGE: 'newMessage',
    MESSAGE_UPDATED: 'messageUpdated',
    MESSAGE_DELETED: 'messageDeleted',

    // Typing indicators
    TYPING_START: 'typingStart',
    TYPING_STOP: 'typingStop',
};

// Error codes
export const ERROR_CODES = {
    // Authentication errors
    AUTH_REQUIRED: 'AUTH_REQUIRED',
    INVALID_TOKEN: 'INVALID_TOKEN',
    TOKEN_EXPIRED: 'TOKEN_EXPIRED',
    INSUFFICIENT_PERMISSIONS: 'INSUFFICIENT_PERMISSIONS',

    // Resource errors
    RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
    RESOURCE_ALREADY_EXISTS: 'RESOURCE_ALREADY_EXISTS',
    RESOURCE_LIMIT_EXCEEDED: 'RESOURCE_LIMIT_EXCEEDED',

    // Validation errors
    VALIDATION_ERROR: 'VALIDATION_ERROR',
    INVALID_REQUEST: 'INVALID_REQUEST',
    MISSING_REQUIRED_FIELD: 'MISSING_REQUIRED_FIELD',

    // Microsoft Graph errors
    GRAPH_API_ERROR: 'GRAPH_API_ERROR',
    GRAPH_QUOTA_EXCEEDED: 'GRAPH_QUOTA_EXCEEDED',
    GRAPH_SERVICE_UNAVAILABLE: 'GRAPH_SERVICE_UNAVAILABLE',

    // Server errors
    INTERNAL_ERROR: 'INTERNAL_ERROR',
    DATABASE_ERROR: 'DATABASE_ERROR',
    CACHE_ERROR: 'CACHE_ERROR',
};

// Regex patterns
export const REGEX_PATTERNS = {
    EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    URL: /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$/,
    GUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    PHONE: /^\+?[1-9]\d{1,14}$/,
};

export default {
    APP_NAME,
    APP_VERSION,
    HTTP_STATUS,
    TOKEN_TYPES,
    SUBSCRIPTION_RESOURCES,
    FILE_TYPES,
    OFFICE_MIME_TYPES,
    TEAMS_CONSTANTS,
    MAIL_CONSTANTS,
    RATE_LIMITS,
    CACHE_TTL,
    SOCKET_EVENTS,
    ERROR_CODES,
    REGEX_PATTERNS,
};