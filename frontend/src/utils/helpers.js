import { format, formatRelative, formatDistanceToNow, isToday, isYesterday, parseISO } from 'date-fns';
import { FILE_EXTENSIONS, FILE_ICONS } from './constants';

/**
 * Format date based on format type
 */
export const formatDate = (date, formatType = 'medium') => {
    if (!date) return '';

    const dateObj = typeof date === 'string' ? parseISO(date) : date;

    if (formatType === 'relative') {
        if (isToday(dateObj)) {
            return format(dateObj, 'h:mm a');
        } else if (isYesterday(dateObj)) {
            return 'Yesterday';
        } else {
            return formatDistanceToNow(dateObj, { addSuffix: true });
        }
    }

    const formats = {
        short: 'MMM d',
        medium: 'MMM d, yyyy',
        long: 'MMMM d, yyyy',
        full: 'EEEE, MMMM d, yyyy',
        time: 'h:mm a',
        datetime: 'MMM d, yyyy h:mm a',
    };

    return format(dateObj, formats[formatType] || formatType);
};

/**
 * Format file size
 */
export const formatFileSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 B';

    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));

    return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
};

/**
 * Get file type from filename
 */
export const getFileType = (filename) => {
    if (!filename) return 'unknown';

    const ext = filename.toLowerCase().split('.').pop();

    for (const [type, extensions] of Object.entries(FILE_EXTENSIONS)) {
        if (extensions.some(e => e.slice(1) === ext)) {
            return type;
        }
    }

    return 'unknown';
};

/**
 * Get file icon and color
 */
export const getFileIcon = (filename, isFolder = false) => {
    if (isFolder) {
        return FILE_ICONS.folder;
    }

    const fileType = getFileType(filename);
    return FILE_ICONS[fileType] || FILE_ICONS.unknown;
};

/**
 * Truncate text with ellipsis
 */
export const truncate = (text, maxLength = 50) => {
    if (!text || text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
};

/**
 * Get initials from name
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
 * Generate random color for avatar
 */
export const getAvatarColor = (name) => {
    if (!name) return 'bg-gray-500';

    const colors = [
        'bg-red-500',
        'bg-orange-500',
        'bg-amber-500',
        'bg-yellow-500',
        'bg-lime-500',
        'bg-green-500',
        'bg-emerald-500',
        'bg-teal-500',
        'bg-cyan-500',
        'bg-sky-500',
        'bg-blue-500',
        'bg-indigo-500',
        'bg-violet-500',
        'bg-purple-500',
        'bg-fuchsia-500',
        'bg-pink-500',
        'bg-rose-500',
    ];

    // Generate consistent color based on name
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }

    return colors[Math.abs(hash) % colors.length];
};

/**
 * Check if email is valid
 */
export const isValidEmail = (email) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
};

/**
 * Parse email addresses
 */
export const parseEmailAddresses = (input) => {
    if (!input) return [];

    // Split by comma or semicolon
    const addresses = input.split(/[,;]/);

    return addresses
        .map(addr => addr.trim())
        .filter(addr => addr && isValidEmail(addr))
        .map(addr => ({ address: addr }));
};

/**
 * Format email recipient
 */
export const formatRecipient = (recipient) => {
    if (!recipient) return '';

    if (typeof recipient === 'string') {
        return recipient;
    }

    const { emailAddress } = recipient;
    if (!emailAddress) return '';

    return emailAddress.name || emailAddress.address || '';
};

/**
 * Group items by date
 */
export const groupByDate = (items, dateField = 'createdDateTime') => {
    const groups = {};

    items.forEach(item => {
        const date = item[dateField];
        if (!date) return;

        const dateObj = typeof date === 'string' ? parseISO(date) : date;
        let groupKey;

        if (isToday(dateObj)) {
            groupKey = 'Today';
        } else if (isYesterday(dateObj)) {
            groupKey = 'Yesterday';
        } else {
            groupKey = format(dateObj, 'MMMM d, yyyy');
        }

        if (!groups[groupKey]) {
            groups[groupKey] = [];
        }

        groups[groupKey].push(item);
    });

    return groups;
};

/**
 * Debounce function
 */
export const debounce = (func, wait = 300) => {
    let timeout;

    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };

        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
};

/**
 * Throttle function
 */
export const throttle = (func, limit = 300) => {
    let inThrottle;

    return function (...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
};

/**
 * Copy to clipboard
 */
export const copyToClipboard = async (text) => {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (err) {
        console.error('Failed to copy:', err);
        return false;
    }
};

/**
 * Download file from URL
 */
export const downloadFile = (url, filename) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

/**
 * Get query params from URL
 */
export const getQueryParams = (url = window.location.href) => {
    const params = new URLSearchParams(new URL(url).search);
    const result = {};

    for (const [key, value] of params) {
        result[key] = value;
    }

    return result;
};

/**
 * Build query string from params
 */
export const buildQueryString = (params) => {
    const searchParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
            searchParams.append(key, value);
        }
    });

    const queryString = searchParams.toString();
    return queryString ? `?${queryString}` : '';
};

/**
 * Check if Office file
 */
export const isOfficeFile = (filename) => {
    const officeTypes = ['word', 'excel', 'powerpoint', 'onenote'];
    const fileType = getFileType(filename);
    return officeTypes.includes(fileType);
};

/**
 * Get Office editor URL
 */
export const getOfficeEditorUrl = (fileUrl, fileType) => {
    const encodedUrl = encodeURIComponent(fileUrl);

    switch (fileType) {
        case 'word':
            return `https://word.office.com/we/wordeditorframe.aspx?ui=en-US&rs=en-US&wopisrc=${encodedUrl}`;
        case 'excel':
            return `https://excel.office.com/we/exceleditorframe.aspx?ui=en-US&rs=en-US&wopisrc=${encodedUrl}`;
        case 'powerpoint':
            return `https://powerpoint.office.com/we/powerpointegitorframe.aspx?ui=en-US&rs=en-US&wopisrc=${encodedUrl}`;
        default:
            return fileUrl;
    }
};

/**
 * Sort items by field
 */
export const sortItems = (items, field, order = 'asc') => {
    return [...items].sort((a, b) => {
        let aVal = a[field];
        let bVal = b[field];

        // Handle null/undefined
        if (aVal == null) return order === 'asc' ? 1 : -1;
        if (bVal == null) return order === 'asc' ? -1 : 1;

        // Handle dates
        if (field.includes('Date') || field.includes('Time')) {
            aVal = new Date(aVal).getTime();
            bVal = new Date(bVal).getTime();
        }

        // Handle strings (case-insensitive)
        if (typeof aVal === 'string') {
            aVal = aVal.toLowerCase();
            bVal = bVal.toLowerCase();
        }

        if (aVal < bVal) return order === 'asc' ? -1 : 1;
        if (aVal > bVal) return order === 'asc' ? 1 : -1;
        return 0;
    });
};

/**
 * Filter items by search query
 */
export const filterBySearch = (items, query, fields = ['name']) => {
    if (!query) return items;

    const lowerQuery = query.toLowerCase();

    return items.filter(item => {
        return fields.some(field => {
            const value = item[field];
            if (!value) return false;

            return value.toString().toLowerCase().includes(lowerQuery);
        });
    });
};

/**
 * Get relative time
 */
export const getRelativeTime = (date) => {
    return formatRelative(parseISO(date), new Date());
};

/**
 * Check if user has permission
 */
export const hasPermission = (requiredScopes, userScopes) => {
    if (!requiredScopes || requiredScopes.length === 0) return true;
    if (!userScopes || userScopes.length === 0) return false;

    return requiredScopes.every(scope => userScopes.includes(scope));
};

export default {
    formatDate,
    formatFileSize,
    getFileType,
    getFileIcon,
    truncate,
    getInitials,
    getAvatarColor,
    isValidEmail,
    parseEmailAddresses,
    formatRecipient,
    groupByDate,
    debounce,
    throttle,
    copyToClipboard,
    downloadFile,
    getQueryParams,
    buildQueryString,
    isOfficeFile,
    getOfficeEditorUrl,
    sortItems,
    filterBySearch,
    getRelativeTime,
    hasPermission,
};