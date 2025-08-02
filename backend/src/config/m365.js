import { ConfidentialClientApplication } from '@azure/msal-node';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.join(process.cwd(), '.env') });

/**
 * MSAL configuration for Microsoft 365 authentication
 */
const msalConfig = {
    auth: {
        clientId: process.env.M365_CLIENT_ID,
        authority: process.env.M365_AUTHORITY || `https://login.microsoftonline.com/${process.env.M365_TENANT_ID}`,
        clientSecret: process.env.M365_CLIENT_SECRET
    },
    system: {
        loggerOptions: {
            loggerCallback(loglevel, message, containsPii) {
                if (process.env.NODE_ENV === 'development') {
                    console.log(message);
                }
            },
            piiLoggingEnabled: false,
            logLevel: 3, // Error
        }
    }
};

/**
 * MSAL Client Application instance
 */
export const msalClient = new ConfidentialClientApplication(msalConfig);

/**
 * Scopes configuration for different services
 */
export const GRAPH_SCOPES = {
    // Core permissions
    default: ['openid', 'profile', 'offline_access'],

    // User permissions
    user: ['User.Read', 'User.ReadBasic.All'],

    // Mail permissions
    mail: [
        'Mail.Read',
        'Mail.ReadWrite',
        'Mail.Send',
        'Mail.Send.Shared',
        'MailboxSettings.Read',
        'MailboxSettings.ReadWrite'
    ],

    // Calendar permissions
    calendar: [
        'Calendars.Read',
        'Calendars.ReadWrite',
        'Calendars.Read.Shared',
        'Calendars.ReadWrite.Shared'
    ],

    // Files and SharePoint permissions
    files: [
        'Files.Read',
        'Files.ReadWrite',
        'Files.ReadWrite.All',
        'Sites.Read.All',
        'Sites.ReadWrite.All',
        'Sites.Manage.All'
    ],

    // Teams permissions
    teams: [
        'Team.ReadBasic.All',
        'TeamSettings.Read.All',
        'TeamSettings.ReadWrite.All',
        'Channel.ReadBasic.All',
        'ChannelMessage.Read.All',
        'ChannelMessage.Send',
        'Chat.Read',
        'Chat.ReadWrite',
        'ChatMessage.Read',
        'ChatMessage.Send'
    ],

    // Other permissions
    people: ['People.Read'],
    presence: ['Presence.Read', 'Presence.Read.All'],
};

/**
 * Get all required scopes
 */
export const getAllScopes = () => {
    return [
        ...GRAPH_SCOPES.default,
        ...GRAPH_SCOPES.user,
        ...GRAPH_SCOPES.mail,
        ...GRAPH_SCOPES.calendar,
        ...GRAPH_SCOPES.files,
        ...GRAPH_SCOPES.teams,
        ...GRAPH_SCOPES.people,
        ...GRAPH_SCOPES.presence
    ];
};

/**
 * Graph API endpoints
 */
export const GRAPH_ENDPOINTS = {
    // Base URL
    base: 'https://graph.microsoft.com/v1.0',
    beta: 'https://graph.microsoft.com/beta',

    // User endpoints
    me: '/me',
    users: '/users',

    // Mail endpoints
    messages: '/me/messages',
    mailFolders: '/me/mailFolders',
    sendMail: '/me/sendMail',

    // Files endpoints
    drive: '/me/drive',
    driveRoot: '/me/drive/root',
    sites: '/sites',

    // Teams endpoints
    teams: '/me/joinedTeams',
    channels: (teamId) => `/teams/${teamId}/channels`,
    channelMessages: (teamId, channelId) => `/teams/${teamId}/channels/${channelId}/messages`,
    chats: '/me/chats',
    chatMessages: (chatId) => `/chats/${chatId}/messages`,

    // Subscriptions
    subscriptions: '/subscriptions',
};

/**
 * Authentication configuration for different flows
 */
export const authConfig = {
    redirectUri: process.env.M365_REDIRECT_URI,
    scopes: getAllScopes(),
    responseType: 'code',
    prompt: 'select_account',
};

export default {
    msalClient,
    GRAPH_SCOPES,
    GRAPH_ENDPOINTS,
    authConfig,
    getAllScopes
};