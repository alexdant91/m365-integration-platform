import { Client } from '@microsoft/microsoft-graph-client';
import 'isomorphic-fetch';
import { GRAPH_ENDPOINTS } from '../config/m365.js';
import { handleGraphError } from '../middleware/errorHandler.js';

/**
 * Microsoft Graph API service
 * Handles all interactions with Microsoft Graph
 */
class GraphService {
    /**
     * Create authenticated Graph client
     */
    createClient(accessToken) {
        return Client.init({
            authProvider: (done) => {
                done(null, accessToken);
            },
        });
    }

    /**
     * Build full URL with query parameters
     */
    buildUrl(endpoint, params = {}) {
        const url = new URL(`${GRAPH_ENDPOINTS.base}${endpoint}`);
        Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== null) {
                url.searchParams.append(key, value);
            }
        });
        return url.toString();
    }

    // User Profile Methods

    /**
     * Get user profile
     */
    async getUserProfile(accessToken) {
        try {
            const client = this.createClient(accessToken);
            const user = await client
                .api('/me')
                .select('id,displayName,mail,userPrincipalName,givenName,surname,jobTitle,department,officeLocation')
                .get();

            return user;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get user photo
     */
    async getUserPhoto(accessToken) {
        try {
            const client = this.createClient(accessToken);
            const photo = await client
                .api('/me/photo/$value')
                .get();

            return photo;
        } catch (error) {
            if (error.statusCode === 404) {
                return null; // No photo
            }
            throw handleGraphError(error);
        }
    }

    // Drive and Files Methods

    /**
     * Get user's drives
     */
    async getDrives(accessToken) {
        try {
            const client = this.createClient(accessToken);
            const response = await client
                .api('/me/drives')
                .select('id,name,driveType,owner,quota,webUrl')
                .get();

            return response.value;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get SharePoint sites
     */
    async getSites(accessToken, search = null) {
        try {
            const client = this.createClient(accessToken);
            let api = client.api('/sites');

            if (search) {
                api = client.api(`/sites?search=${encodeURIComponent(search)}`);
            }

            const response = await api
                .select('id,name,displayName,webUrl,createdDateTime')
                .get();

            return response.value;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get site document libraries
     */
    async getSiteLibraries(accessToken, siteId) {
        try {
            const client = this.createClient(accessToken);
            const response = await client
                .api(`/sites/${siteId}/drives`)
                .select('id,name,driveType,webUrl')
                .get();

            return response.value;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * List drive items
     */
    async listDriveItems(accessToken, driveId, folderId = 'root', queryParams = {}) {
        try {
            const client = this.createClient(accessToken);
            const itemPath = folderId === 'root' ? 'root' : `items/${folderId}`;

            let api = client.api(`/drives/${driveId}/${itemPath}/children`);

            // Apply query parameters
            Object.entries(queryParams).forEach(([key, value]) => {
                if (value !== undefined && value !== null) {
                    api = api[key.substring(1)](value); // Remove $ prefix
                }
            });

            const response = await api.get();
            return response;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get drive item details
     */
    async getDriveItem(accessToken, driveId, itemId) {
        try {
            const client = this.createClient(accessToken);
            const item = await client
                .api(`/drives/${driveId}/items/${itemId}`)
                .select('id,name,size,file,folder,webUrl,createdDateTime,lastModifiedDateTime,@microsoft.graph.downloadUrl')
                .expand('thumbnails')
                .get();

            return item;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get file content
     */
    async getFileContent(accessToken, driveId, fileId) {
        try {
            const client = this.createClient(accessToken);
            const content = await client
                .api(`/drives/${driveId}/items/${fileId}/content`)
                .get();

            return content;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Upload small file (< 4MB)
     */
    async uploadSmallFile(accessToken, driveId, folderId, fileName, content) {
        try {
            const client = this.createClient(accessToken);
            const folderPath = folderId === 'root' ? 'root' : `items/${folderId}`;

            const file = await client
                .api(`/drives/${driveId}/${folderPath}:/${fileName}:/content`)
                .put(content);

            return file;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Create upload session for large files
     */
    async createUploadSession(accessToken, driveId, folderId, fileName) {
        try {
            const client = this.createClient(accessToken);
            const folderPath = folderId === 'root' ? 'root' : `items/${folderId}`;

            const uploadSession = await client
                .api(`/drives/${driveId}/${folderPath}:/${fileName}:/createUploadSession`)
                .post({
                    item: {
                        '@microsoft.graph.conflictBehavior': 'rename',
                        name: fileName,
                    },
                });

            return uploadSession;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Create folder
     */
    async createFolder(accessToken, driveId, parentId, folderName) {
        try {
            const client = this.createClient(accessToken);
            const parentPath = parentId === 'root' ? 'root' : `items/${parentId}`;

            const folder = await client
                .api(`/drives/${driveId}/${parentPath}/children`)
                .post({
                    name: folderName,
                    folder: {},
                    '@microsoft.graph.conflictBehavior': 'rename',
                });

            return folder;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Move item
     */
    async moveItem(accessToken, driveId, itemId, destinationId, newName = null) {
        try {
            const client = this.createClient(accessToken);
            const updateData = {
                parentReference: {
                    id: destinationId,
                },
            };

            if (newName) {
                updateData.name = newName;
            }

            const item = await client
                .api(`/drives/${driveId}/items/${itemId}`)
                .patch(updateData);

            return item;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Copy item
     */
    async copyItem(accessToken, driveId, itemId, destinationId, name = null) {
        try {
            const client = this.createClient(accessToken);
            const copyData = {
                parentReference: {
                    id: destinationId,
                },
            };

            if (name) {
                copyData.name = name;
            }

            const response = await client
                .api(`/drives/${driveId}/items/${itemId}/copy`)
                .post(copyData);

            // Returns location header with operation status URL
            return response.headers.location;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Update item
     */
    async updateItem(accessToken, driveId, itemId, updates) {
        try {
            const client = this.createClient(accessToken);
            const item = await client
                .api(`/drives/${driveId}/items/${itemId}`)
                .patch(updates);

            return item;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Delete item
     */
    async deleteItem(accessToken, driveId, itemId) {
        try {
            const client = this.createClient(accessToken);
            await client
                .api(`/drives/${driveId}/items/${itemId}`)
                .delete();

            return true;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Create share link
     */
    async createShareLink(accessToken, driveId, itemId, options) {
        try {
            const client = this.createClient(accessToken);
            const shareLink = await client
                .api(`/drives/${driveId}/items/${itemId}/createLink`)
                .post({
                    type: options.type || 'view',
                    scope: options.scope || 'anonymous',
                    password: options.password,
                    expirationDateTime: options.expirationDateTime,
                });

            return shareLink;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Search drive items
     */
    async searchDriveItems(accessToken, query, driveId = null, options = {}) {
        try {
            const client = this.createClient(accessToken);
            const searchPath = driveId
                ? `/drives/${driveId}/root/search(q='${encodeURIComponent(query)}')`
                : `/me/drive/root/search(q='${encodeURIComponent(query)}')`;

            let api = client.api(searchPath);

            if (options.$top) api = api.top(options.$top);

            const response = await api.get();
            return response;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get thumbnails
     */
    async getThumbnails(accessToken, driveId, itemId) {
        try {
            const client = this.createClient(accessToken);
            const response = await client
                .api(`/drives/${driveId}/items/${itemId}/thumbnails`)
                .get();

            return response.value;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    // Mail Methods

    /**
     * Get mail folders
     */
    async getMailFolders(accessToken, includeHidden = false) {
        try {
            const client = this.createClient(accessToken);
            let api = client
                .api('/me/mailFolders')
                .select('id,displayName,parentFolderId,childFolderCount,unreadItemCount,totalItemCount');

            if (!includeHidden) {
                api = api.filter('isHidden eq false');
            }

            const response = await api.get();
            return response.value;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get messages
     */
    async getMessages(accessToken, folderId = 'inbox', queryParams = {}) {
        try {
            const client = this.createClient(accessToken);
            const folderPath = folderId === 'inbox' ? 'inbox' : `mailFolders/${folderId}`;

            let api = client.api(`/me/${folderPath}/messages`);

            // Apply query parameters
            if (queryParams.$top) api = api.top(queryParams.$top);
            if (queryParams.$skip) api = api.skip(queryParams.$skip);
            if (queryParams.$orderby) api = api.orderby(queryParams.$orderby);
            if (queryParams.$filter) api = api.filter(queryParams.$filter);
            if (queryParams.$search) api = api.search(queryParams.$search);
            if (queryParams.$select) api = api.select(queryParams.$select);

            const response = await api.get();
            return response;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get single message
     */
    async getMessage(accessToken, messageId, queryParams = {}) {
        try {
            const client = this.createClient(accessToken);
            let api = client.api(`/me/messages/${messageId}`);

            if (queryParams.$select) api = api.select(queryParams.$select);
            if (queryParams.$expand) api = api.expand(queryParams.$expand);

            const message = await api.get();
            return message;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Send mail
     */
    async sendMail(accessToken, message, saveToSentItems = true) {
        try {
            const client = this.createClient(accessToken);
            await client
                .api('/me/sendMail')
                .post({
                    message,
                    saveToSentItems,
                });

            return true;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Reply to mail
     */
    async replyToMail(accessToken, messageId, comment) {
        try {
            const client = this.createClient(accessToken);
            await client
                .api(`/me/messages/${messageId}/reply`)
                .post({ comment });

            return true;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Reply all to mail
     */
    async replyAllToMail(accessToken, messageId, comment) {
        try {
            const client = this.createClient(accessToken);
            await client
                .api(`/me/messages/${messageId}/replyAll`)
                .post({ comment });

            return true;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Forward mail
     */
    async forwardMail(accessToken, messageId, toRecipients, comment = '') {
        try {
            const client = this.createClient(accessToken);
            await client
                .api(`/me/messages/${messageId}/forward`)
                .post({
                    comment,
                    toRecipients,
                });

            return true;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Update message
     */
    async updateMessage(accessToken, messageId, updates) {
        try {
            const client = this.createClient(accessToken);
            const message = await client
                .api(`/me/messages/${messageId}`)
                .patch(updates);

            return message;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Move message
     */
    async moveMessage(accessToken, messageId, destinationId) {
        try {
            const client = this.createClient(accessToken);
            const message = await client
                .api(`/me/messages/${messageId}/move`)
                .post({ destinationId });

            return message;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Delete message
     */
    async deleteMessage(accessToken, messageId) {
        try {
            const client = this.createClient(accessToken);
            await client
                .api(`/me/messages/${messageId}`)
                .delete();

            return true;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Create mail folder
     */
    async createMailFolder(accessToken, displayName, parentFolderId = null) {
        try {
            const client = this.createClient(accessToken);
            const path = parentFolderId
                ? `/me/mailFolders/${parentFolderId}/childFolders`
                : '/me/mailFolders';

            const folder = await client
                .api(path)
                .post({ displayName });

            return folder;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get mailbox settings
     */
    async getMailboxSettings(accessToken) {
        try {
            const client = this.createClient(accessToken);
            const settings = await client
                .api('/me/mailboxSettings')
                .get();

            return settings;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Search messages
     */
    async searchMessages(accessToken, folderId, queryParams) {
        try {
            const client = this.createClient(accessToken);
            const folderPath = folderId
                ? `mailFolders/${folderId}`
                : '';

            let api = client.api(`/me/${folderPath}/messages`);

            if (queryParams.$search) api = api.search(queryParams.$search);
            if (queryParams.$top) api = api.top(queryParams.$top);
            if (queryParams.$orderby) api = api.orderby(queryParams.$orderby);

            const response = await api.get();
            return response;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get attachment
     */
    async getAttachment(accessToken, messageId, attachmentId) {
        try {
            const client = this.createClient(accessToken);
            const attachment = await client
                .api(`/me/messages/${messageId}/attachments/${attachmentId}`)
                .get();

            return attachment;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Create draft
     */
    async createDraft(accessToken, message) {
        try {
            const client = this.createClient(accessToken);
            const draft = await client
                .api('/me/messages')
                .post(message);

            return draft;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Update draft
     */
    async updateDraft(accessToken, messageId, updates) {
        try {
            const client = this.createClient(accessToken);
            const draft = await client
                .api(`/me/messages/${messageId}`)
                .patch(updates);

            return draft;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Send draft
     */
    async sendDraft(accessToken, messageId) {
        try {
            const client = this.createClient(accessToken);
            await client
                .api(`/me/messages/${messageId}/send`)
                .post({});

            return true;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    // Teams Methods

    /**
     * Get teams
     */
    async getTeams(accessToken) {
        try {
            const client = this.createClient(accessToken);
            const response = await client
                .api('/me/joinedTeams')
                .select('id,displayName,description,webUrl')
                .get();

            return response.value;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get team details
     */
    async getTeam(accessToken, teamId) {
        try {
            const client = this.createClient(accessToken);
            const team = await client
                .api(`/teams/${teamId}`)
                .get();

            return team;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get team channels
     */
    async getTeamChannels(accessToken, teamId) {
        try {
            const client = this.createClient(accessToken);
            const response = await client
                .api(`/teams/${teamId}/channels`)
                .select('id,displayName,description,membershipType,webUrl')
                .get();

            return response.value;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get channel details
     */
    async getChannel(accessToken, teamId, channelId) {
        try {
            const client = this.createClient(accessToken);
            const channel = await client
                .api(`/teams/${teamId}/channels/${channelId}`)
                .get();

            return channel;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get channel messages
     */
    async getChannelMessages(accessToken, teamId, channelId, queryParams = {}) {
        try {
            const client = this.createClient(accessToken);
            let api = client.api(`/teams/${teamId}/channels/${channelId}/messages`);

            if (queryParams.$top) api = api.top(queryParams.$top);
            if (queryParams.$skip) api = api.skip(queryParams.$skip);
            if (queryParams.$orderby) api = api.orderby(queryParams.$orderby);
            if (queryParams.$expand) api = api.expand(queryParams.$expand);

            const response = await api.get();
            return response;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Send channel message
     */
    async sendChannelMessage(accessToken, teamId, channelId, message) {
        try {
            const client = this.createClient(accessToken);
            const sentMessage = await client
                .api(`/teams/${teamId}/channels/${channelId}/messages`)
                .post(message);

            return sentMessage;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Reply to channel message
     */
    async replyToChannelMessage(accessToken, teamId, channelId, messageId, reply) {
        try {
            const client = this.createClient(accessToken);
            const sentReply = await client
                .api(`/teams/${teamId}/channels/${channelId}/messages/${messageId}/replies`)
                .post(reply);

            return sentReply;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get chats
     */
    async getChats(accessToken, queryParams = {}) {
        try {
            const client = this.createClient(accessToken);
            let api = client.api('/me/chats');

            if (queryParams.$top) api = api.top(queryParams.$top);
            if (queryParams.$orderby) api = api.orderby(queryParams.$orderby);
            if (queryParams.$expand) api = api.expand(queryParams.$expand);

            const response = await api.get();
            return response;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get chat messages
     */
    async getChatMessages(accessToken, chatId, queryParams = {}) {
        try {
            const client = this.createClient(accessToken);
            let api = client.api(`/chats/${chatId}/messages`);

            if (queryParams.$top) api = api.top(queryParams.$top);
            if (queryParams.$skip) api = api.skip(queryParams.$skip);
            if (queryParams.$orderby) api = api.orderby(queryParams.$orderby);

            const response = await api.get();
            return response;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Send chat message
     */
    async sendChatMessage(accessToken, chatId, message) {
        try {
            const client = this.createClient(accessToken);
            const sentMessage = await client
                .api(`/chats/${chatId}/messages`)
                .post(message);

            return sentMessage;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get team members
     */
    async getTeamMembers(accessToken, teamId) {
        try {
            const client = this.createClient(accessToken);
            const response = await client
                .api(`/teams/${teamId}/members`)
                .get();

            return response.value;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get channel members
     */
    async getChannelMembers(accessToken, teamId, channelId) {
        try {
            const client = this.createClient(accessToken);
            const response = await client
                .api(`/teams/${teamId}/channels/${channelId}/members`)
                .get();

            return response.value;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Create channel
     */
    async createChannel(accessToken, teamId, channel) {
        try {
            const client = this.createClient(accessToken);
            const createdChannel = await client
                .api(`/teams/${teamId}/channels`)
                .post(channel);

            return createdChannel;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Update channel
     */
    async updateChannel(accessToken, teamId, channelId, updates) {
        try {
            const client = this.createClient(accessToken);
            const channel = await client
                .api(`/teams/${teamId}/channels/${channelId}`)
                .patch(updates);

            return channel;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Delete channel
     */
    async deleteChannel(accessToken, teamId, channelId) {
        try {
            const client = this.createClient(accessToken);
            await client
                .api(`/teams/${teamId}/channels/${channelId}`)
                .delete();

            return true;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get channel files
     */
    async getChannelFiles(accessToken, teamId, channelId) {
        try {
            const client = this.createClient(accessToken);
            const response = await client
                .api(`/teams/${teamId}/channels/${channelId}/filesFolder`)
                .get();

            // Get files from the folder
            const filesResponse = await client
                .api(`/drives/${response.parentReference.driveId}/items/${response.id}/children`)
                .get();

            return filesResponse.value;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get team schedule
     */
    async getTeamSchedule(accessToken, teamId) {
        try {
            const client = this.createClient(accessToken);
            const schedule = await client
                .api(`/teams/${teamId}/schedule`)
                .get();

            return schedule;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Search messages in channel
     */
    async searchChannelMessages(accessToken, teamId, channelId, query) {
        try {
            const client = this.createClient(accessToken);
            const response = await client
                .api(`/teams/${teamId}/channels/${channelId}/messages`)
                .filter(`contains(body/content, '${query}')`)
                .get();

            return response.value;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Get user presence
     */
    async getUserPresence(accessToken, userId = 'me') {
        try {
            const client = this.createClient(accessToken);
            const presence = await client
                .api(`/users/${userId}/presence`)
                .get();

            return presence;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Update user presence
     */
    async updateUserPresence(accessToken, availability, activity) {
        try {
            const client = this.createClient(accessToken);
            await client
                .api('/me/presence/setPresence')
                .post({
                    availability,
                    activity,
                });

            return true;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    // Subscription Methods

    /**
     * Create subscription
     */
    async createSubscription(accessToken, subscription) {
        try {
            const client = this.createClient(accessToken);
            const createdSubscription = await client
                .api('/subscriptions')
                .post(subscription);

            return createdSubscription;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Update subscription
     */
    async updateSubscription(accessToken, subscriptionId, updates) {
        try {
            const client = this.createClient(accessToken);
            const subscription = await client
                .api(`/subscriptions/${subscriptionId}`)
                .patch(updates);

            return subscription;
        } catch (error) {
            throw handleGraphError(error);
        }
    }

    /**
     * Delete subscription
     */
    async deleteSubscription(accessToken, subscriptionId) {
        try {
            const client = this.createClient(accessToken);
            await client
                .api(`/subscriptions/${subscriptionId}`)
                .delete();

            return true;
        } catch (error) {
            throw handleGraphError(error);
        }
    }
}

export default new GraphService();