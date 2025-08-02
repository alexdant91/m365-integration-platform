/**
 * Application constants
 */

// File types and icons
export const FILE_ICONS = {
    // Microsoft Office
    word: { icon: '📄', color: 'text-office-word' },
    excel: { icon: '📊', color: 'text-office-excel' },
    powerpoint: { icon: '📽️', color: 'text-office-powerpoint' },
    onenote: { icon: '📓', color: 'text-office-onenote' },

    // Other file types
    pdf: { icon: '📕', color: 'text-red-600' },
    image: { icon: '🖼️', color: 'text-blue-600' },
    video: { icon: '🎬', color: 'text-purple-600' },
    audio: { icon: '🎵', color: 'text-green-600' },
    archive: { icon: '📦', color: 'text-yellow-600' },
    code: { icon: '💻', color: 'text-gray-600' },
    text: { icon: '📝', color: 'text-gray-600' },
    folder: { icon: '📁', color: 'text-yellow-500' },
    unknown: { icon: '📎', color: 'text-gray-500' },
};

// File extensions mapping
export const FILE_EXTENSIONS = {
    word: ['.doc', '.docx', '.docm', '.dot', '.dotx'],
    excel: ['.xls', '.xlsx', '.xlsm', '.xlsb', '.xlt', '.xltx'],
    powerpoint: ['.ppt', '.pptx', '.pptm', '.pot', '.potx', '.pps', '.ppsx'],
    onenote: ['.one', '.onetoc', '.onetoc2', '.onepkg'],
    pdf: ['.pdf'],
    image: ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.svg', '.webp', '.ico'],
    video: ['.mp4', '.avi', '.mov', '.wmv', '.flv', '.mkv', '.webm', '.m4v'],
    audio: ['.mp3', '.wav', '.flac', '.aac', '.ogg', '.wma', '.m4a'],
    archive: ['.zip', '.rar', '.7z', '.tar', '.gz', '.bz2'],
    code: ['.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.c', '.cpp', '.cs', '.php', '.rb', '.go', '.rs', '.swift', '.kt'],
    text: ['.txt', '.md', '.rtf', '.csv', '.log', '.json', '.xml', '.yaml', '.yml'],
};

// Navigation items
export const NAVIGATION_ITEMS = [
    {
        id: 'dashboard',
        name: 'Dashboard',
        href: '/dashboard',
        icon: 'HomeIcon',
        color: 'text-gray-600',
    },
    {
        id: 'sharepoint',
        name: 'SharePoint',
        href: '/sharepoint',
        icon: 'FolderIcon',
        color: 'text-sharepoint-green',
        permissions: ['Files.Read'],
    },
    {
        id: 'outlook',
        name: 'Outlook',
        href: '/outlook',
        icon: 'EnvelopeIcon',
        color: 'text-outlook-blue',
        permissions: ['Mail.Read'],
    },
    {
        id: 'teams',
        name: 'Teams',
        href: '/teams',
        icon: 'UserGroupIcon',
        color: 'text-teams-purple',
        permissions: ['Team.ReadBasic.All'],
    },
];

// Date formats
export const DATE_FORMATS = {
    short: 'MMM d',
    medium: 'MMM d, yyyy',
    long: 'MMMM d, yyyy',
    full: 'EEEE, MMMM d, yyyy',
    time: 'h:mm a',
    datetime: 'MMM d, yyyy h:mm a',
    relative: 'relative',
};

// Mail importance levels
export const MAIL_IMPORTANCE = {
    low: { label: 'Low', color: 'text-gray-500', bgColor: 'bg-gray-100' },
    normal: { label: 'Normal', color: 'text-blue-600', bgColor: 'bg-blue-100' },
    high: { label: 'High', color: 'text-red-600', bgColor: 'bg-red-100' },
};

// Teams presence status
export const PRESENCE_STATUS = {
    available: { label: 'Available', color: 'bg-green-500', icon: '🟢' },
    away: { label: 'Away', color: 'bg-yellow-500', icon: '🟡' },
    busy: { label: 'Busy', color: 'bg-red-500', icon: '🔴' },
    doNotDisturb: { label: 'Do Not Disturb', color: 'bg-red-700', icon: '⛔' },
    offline: { label: 'Offline', color: 'bg-gray-400', icon: '⚫' },
    unknown: { label: 'Unknown', color: 'bg-gray-300', icon: '❓' },
};

// View modes
export const VIEW_MODES = {
    grid: { id: 'grid', label: 'Grid View', icon: 'ViewGridIcon' },
    list: { id: 'list', label: 'List View', icon: 'ViewListIcon' },
};

// Sort options
export const SORT_OPTIONS = {
    files: [
        { id: 'name', label: 'Name' },
        { id: 'modified', label: 'Modified' },
        { id: 'size', label: 'Size' },
    ],
    mail: [
        { id: 'receivedDateTime', label: 'Date' },
        { id: 'from', label: 'From' },
        { id: 'subject', label: 'Subject' },
    ],
};

// Page sizes
export const PAGE_SIZES = [10, 25, 50, 100];

// Keyboard shortcuts
export const KEYBOARD_SHORTCUTS = {
    // Global
    'cmd+k': { action: 'search', description: 'Search' },
    'cmd+,': { action: 'settings', description: 'Settings' },
    'esc': { action: 'escape', description: 'Close/Cancel' },

    // Navigation
    'cmd+1': { action: 'navigate:dashboard', description: 'Go to Dashboard' },
    'cmd+2': { action: 'navigate:sharepoint', description: 'Go to SharePoint' },
    'cmd+3': { action: 'navigate:outlook', description: 'Go to Outlook' },
    'cmd+4': { action: 'navigate:teams', description: 'Go to Teams' },

    // File operations
    'cmd+n': { action: 'file:new', description: 'New file/folder' },
    'cmd+u': { action: 'file:upload', description: 'Upload file' },
    'delete': { action: 'file:delete', description: 'Delete selected' },
    'cmd+a': { action: 'select:all', description: 'Select all' },
    'cmd+c': { action: 'file:copy', description: 'Copy' },
    'cmd+x': { action: 'file:cut', description: 'Cut' },
    'cmd+v': { action: 'file:paste', description: 'Paste' },

    // Mail operations
    'c': { action: 'mail:compose', description: 'Compose new email' },
    'r': { action: 'mail:reply', description: 'Reply' },
    'a': { action: 'mail:replyAll', description: 'Reply all' },
    'f': { action: 'mail:forward', description: 'Forward' },
    'cmd+enter': { action: 'mail:send', description: 'Send email' },
};

// Error messages
export const ERROR_MESSAGES = {
    NETWORK_ERROR: 'Network error. Please check your connection and try again.',
    AUTH_REQUIRED: 'Please sign in to continue.',
    PERMISSION_DENIED: 'You do not have permission to perform this action.',
    NOT_FOUND: 'The requested resource was not found.',
    SERVER_ERROR: 'An error occurred on the server. Please try again later.',
    UNKNOWN_ERROR: 'An unexpected error occurred. Please try again.',
};

// Success messages
export const SUCCESS_MESSAGES = {
    FILE_UPLOADED: 'File uploaded successfully.',
    FILE_DELETED: 'File deleted successfully.',
    FILE_MOVED: 'File moved successfully.',
    FILE_COPIED: 'File copied successfully.',
    FILE_RENAMED: 'File renamed successfully.',
    FOLDER_CREATED: 'Folder created successfully.',
    EMAIL_SENT: 'Email sent successfully.',
    EMAIL_DELETED: 'Email deleted successfully.',
    DRAFT_SAVED: 'Draft saved successfully.',
    MESSAGE_SENT: 'Message sent successfully.',
    SETTINGS_UPDATED: 'Settings updated successfully.',
};

// Regex patterns
export const PATTERNS = {
    EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    FILENAME: /^[^<>:"/\\|?*]+$/,
    URL: /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$/,
};

// Office online URLs
export const OFFICE_URLS = {
    word: 'https://word.office.com/start/Word.aspx',
    excel: 'https://excel.office.com/start/Excel.aspx',
    powerpoint: 'https://powerpoint.office.com/start/PowerPoint.aspx',
    onenote: 'https://www.onenote.com/notebooks',
};

export default {
    FILE_ICONS,
    FILE_EXTENSIONS,
    NAVIGATION_ITEMS,
    DATE_FORMATS,
    MAIL_IMPORTANCE,
    PRESENCE_STATUS,
    VIEW_MODES,
    SORT_OPTIONS,
    PAGE_SIZES,
    KEYBOARD_SHORTCUTS,
    ERROR_MESSAGES,
    SUCCESS_MESSAGES,
    PATTERNS,
    OFFICE_URLS,
};