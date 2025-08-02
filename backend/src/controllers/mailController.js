import authController from './authController.js';
import graphService from '../services/graphService.js';
import User from '../models/User.js';
import multer from 'multer';

// Configure multer for attachments
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 25 * 1024 * 1024, // 25MB limit for attachments
    },
});

/**
 * Mail controller
 * Handles Outlook email operations
 */
class MailController {
    /**
     * Get mail folders
     */
    async getMailFolders(req, res) {
        try {
            const { userId } = req.user;
            const { includeHidden = false } = req.query;
            const accessToken = await authController.getValidAccessToken(userId);

            const folders = await graphService.getMailFolders(accessToken, includeHidden);

            // Cache folder structure in user document
            const user = await User.findById(userId);
            const folderCache = folders.map(folder => ({
                id: folder.id,
                displayName: folder.displayName,
                parentFolderId: folder.parentFolderId,
                childFolderCount: folder.childFolderCount,
                unreadItemCount: folder.unreadItemCount,
                totalItemCount: folder.totalItemCount,
            }));

            await user.updateCache('mailFolders', folderCache);

            res.json({
                folders,
                count: folders.length,
            });

        } catch (error) {
            console.error('Get mail folders error:', error);
            res.status(500).json({
                error: 'Failed to get mail folders',
                message: error.message,
            });
        }
    }

    /**
     * Get messages from a folder
     */
    async getMessages(req, res) {
        try {
            const { userId } = req.user;
            const { folderId = 'inbox' } = req.params;
            const {
                $top = 25,
                $skip = 0,
                $orderby = 'receivedDateTime desc',
                $filter,
                $search,
                $select,
            } = req.query;

            const accessToken = await authController.getValidAccessToken(userId);

            const queryParams = {
                $top,
                $skip,
                $orderby,
                $select: $select || 'id,subject,bodyPreview,from,toRecipients,ccRecipients,receivedDateTime,hasAttachments,importance,isRead,flag,categories,conversationId',
            };

            if ($filter) queryParams.$filter = $filter;
            if ($search) queryParams.$search = $search;

            const result = await graphService.getMessages(
                accessToken,
                folderId,
                queryParams
            );

            // Emit unread count update if inbox
            if (folderId === 'inbox') {
                const unreadCount = result.value.filter(msg => !msg.isRead).length;
                req.io.to(`mail:${userId}`).emit('unreadCountUpdate', {
                    folderId,
                    unreadCount,
                });
            }

            res.json({
                messages: result.value,
                nextLink: result['@odata.nextLink'],
                count: result.value.length,
                total: result['@odata.count'],
            });

        } catch (error) {
            console.error('Get messages error:', error);
            res.status(500).json({
                error: 'Failed to get messages',
                message: error.message,
            });
        }
    }

    /**
     * Get single message with full details
     */
    async getMessage(req, res) {
        try {
            const { userId } = req.user;
            const { messageId } = req.params;
            const { includeAttachments = true } = req.query;

            const accessToken = await authController.getValidAccessToken(userId);

            const queryParams = {
                $select: 'id,subject,body,bodyPreview,from,toRecipients,ccRecipients,bccRecipients,replyTo,receivedDateTime,sentDateTime,hasAttachments,importance,isRead,isDraft,flag,categories,conversationId,internetMessageHeaders',
            };

            if (includeAttachments) {
                queryParams.$expand = 'attachments';
            }

            const message = await graphService.getMessage(
                accessToken,
                messageId,
                queryParams
            );

            res.json(message);

        } catch (error) {
            console.error('Get message error:', error);
            res.status(500).json({
                error: 'Failed to get message',
                message: error.message,
            });
        }
    }

    /**
     * Send email
     */
    async sendMail(req, res) {
        try {
            const { userId } = req.user;
            const {
                to,
                cc,
                bcc,
                subject,
                body,
                importance = 'normal',
                attachments = [],
                saveToSentItems = true,
                replyTo,
            } = req.body;

            // Validate required fields
            if (!to || to.length === 0) {
                return res.status(400).json({ error: 'Recipients are required' });
            }

            if (!subject) {
                return res.status(400).json({ error: 'Subject is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            // Build message object
            const message = {
                subject,
                body: {
                    contentType: body.contentType || 'html',
                    content: body.content || body,
                },
                toRecipients: to.map(email => ({
                    emailAddress: typeof email === 'string' ? { address: email } : email,
                })),
                importance,
            };

            if (cc && cc.length > 0) {
                message.ccRecipients = cc.map(email => ({
                    emailAddress: typeof email === 'string' ? { address: email } : email,
                }));
            }

            if (bcc && bcc.length > 0) {
                message.bccRecipients = bcc.map(email => ({
                    emailAddress: typeof email === 'string' ? { address: email } : email,
                }));
            }

            if (replyTo && replyTo.length > 0) {
                message.replyTo = replyTo.map(email => ({
                    emailAddress: typeof email === 'string' ? { address: email } : email,
                }));
            }

            // Handle attachments
            if (attachments.length > 0) {
                message.attachments = attachments.map(att => ({
                    '@odata.type': '#microsoft.graph.fileAttachment',
                    name: att.name,
                    contentType: att.contentType,
                    contentBytes: att.contentBytes,
                }));
            }

            await graphService.sendMail(accessToken, message, saveToSentItems);

            // Emit notification
            req.io.to(`mail:${userId}`).emit('mailSent', {
                subject,
                to: to.map(r => r.address || r),
                timestamp: new Date(),
            });

            res.json({
                success: true,
                message: 'Email sent successfully',
            });

        } catch (error) {
            console.error('Send mail error:', error);
            res.status(500).json({
                error: 'Failed to send email',
                message: error.message,
            });
        }
    }

    /**
     * Reply to email
     */
    async replyToMail(req, res) {
        try {
            const { userId } = req.user;
            const { messageId } = req.params;
            const { comment, replyAll = false } = req.body;

            if (!comment) {
                return res.status(400).json({ error: 'Reply comment is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            if (replyAll) {
                await graphService.replyAllToMail(accessToken, messageId, comment);
            } else {
                await graphService.replyToMail(accessToken, messageId, comment);
            }

            res.json({
                success: true,
                message: `Reply ${replyAll ? 'all ' : ''}sent successfully`,
            });

        } catch (error) {
            console.error('Reply to mail error:', error);
            res.status(500).json({
                error: 'Failed to reply to email',
                message: error.message,
            });
        }
    }

    /**
     * Forward email
     */
    async forwardMail(req, res) {
        try {
            const { userId } = req.user;
            const { messageId } = req.params;
            const { to, comment } = req.body;

            if (!to || to.length === 0) {
                return res.status(400).json({ error: 'Recipients are required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            const toRecipients = to.map(email => ({
                emailAddress: typeof email === 'string' ? { address: email } : email,
            }));

            await graphService.forwardMail(accessToken, messageId, toRecipients, comment);

            res.json({
                success: true,
                message: 'Email forwarded successfully',
            });

        } catch (error) {
            console.error('Forward mail error:', error);
            res.status(500).json({
                error: 'Failed to forward email',
                message: error.message,
            });
        }
    }

    /**
     * Update message properties
     */
    async updateMessage(req, res) {
        try {
            const { userId } = req.user;
            const { messageId } = req.params;
            const updates = req.body;

            const accessToken = await authController.getValidAccessToken(userId);

            // Only allow certain updates
            const allowedUpdates = {};
            if ('isRead' in updates) allowedUpdates.isRead = updates.isRead;
            if ('importance' in updates) allowedUpdates.importance = updates.importance;
            if ('flag' in updates) allowedUpdates.flag = updates.flag;
            if ('categories' in updates) allowedUpdates.categories = updates.categories;

            const updatedMessage = await graphService.updateMessage(
                accessToken,
                messageId,
                allowedUpdates
            );

            // Emit update event
            req.io.to(`mail:${userId}`).emit('messageUpdated', {
                messageId,
                updates: allowedUpdates,
            });

            res.json({
                success: true,
                message: updatedMessage,
            });

        } catch (error) {
            console.error('Update message error:', error);
            res.status(500).json({
                error: 'Failed to update message',
                message: error.message,
            });
        }
    }

    /**
     * Move message to folder
     */
    async moveMessage(req, res) {
        try {
            const { userId } = req.user;
            const { messageId } = req.params;
            const { destinationId } = req.body;

            if (!destinationId) {
                return res.status(400).json({ error: 'Destination folder ID is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            const movedMessage = await graphService.moveMessage(
                accessToken,
                messageId,
                destinationId
            );

            // Emit update event
            req.io.to(`mail:${userId}`).emit('messageMoved', {
                messageId,
                destinationId,
            });

            res.json({
                success: true,
                message: movedMessage,
            });

        } catch (error) {
            console.error('Move message error:', error);
            res.status(500).json({
                error: 'Failed to move message',
                message: error.message,
            });
        }
    }

    /**
     * Delete message
     */
    async deleteMessage(req, res) {
        try {
            const { userId } = req.user;
            const { messageId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            await graphService.deleteMessage(accessToken, messageId);

            // Emit update event
            req.io.to(`mail:${userId}`).emit('messageDeleted', {
                messageId,
            });

            res.json({
                success: true,
                message: 'Message deleted successfully',
            });

        } catch (error) {
            console.error('Delete message error:', error);
            res.status(500).json({
                error: 'Failed to delete message',
                message: error.message,
            });
        }
    }

    /**
     * Create mail folder
     */
    async createFolder(req, res) {
        try {
            const { userId } = req.user;
            const { displayName, parentFolderId } = req.body;

            if (!displayName) {
                return res.status(400).json({ error: 'Folder name is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            const folder = await graphService.createMailFolder(
                accessToken,
                displayName,
                parentFolderId
            );

            res.json({
                success: true,
                folder,
            });

        } catch (error) {
            console.error('Create folder error:', error);
            res.status(500).json({
                error: 'Failed to create folder',
                message: error.message,
            });
        }
    }

    /**
     * Get mailbox settings
     */
    async getMailboxSettings(req, res) {
        try {
            const { userId } = req.user;
            const accessToken = await authController.getValidAccessToken(userId);

            const settings = await graphService.getMailboxSettings(accessToken);

            res.json(settings);

        } catch (error) {
            console.error('Get mailbox settings error:', error);
            res.status(500).json({
                error: 'Failed to get mailbox settings',
                message: error.message,
            });
        }
    }

    /**
     * Search messages
     */
    async searchMessages(req, res) {
        try {
            const { userId } = req.user;
            const { query, folderId, $top = 25 } = req.query;

            if (!query) {
                return res.status(400).json({ error: 'Search query is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            const queryParams = {
                $search: `"${query}"`,
                $top,
                $orderby: 'receivedDateTime desc',
            };

            const result = await graphService.searchMessages(
                accessToken,
                folderId,
                queryParams
            );

            res.json({
                messages: result.value,
                query,
                count: result.value.length,
            });

        } catch (error) {
            console.error('Search messages error:', error);
            res.status(500).json({
                error: 'Failed to search messages',
                message: error.message,
            });
        }
    }

    /**
     * Get attachment
     */
    async getAttachment(req, res) {
        try {
            const { userId } = req.user;
            const { messageId, attachmentId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            const attachment = await graphService.getAttachment(
                accessToken,
                messageId,
                attachmentId
            );

            res.json(attachment);

        } catch (error) {
            console.error('Get attachment error:', error);
            res.status(500).json({
                error: 'Failed to get attachment',
                message: error.message,
            });
        }
    }

    /**
     * Download attachment
     */
    async downloadAttachment(req, res) {
        try {
            const { userId } = req.user;
            const { messageId, attachmentId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            const attachment = await graphService.getAttachment(
                accessToken,
                messageId,
                attachmentId
            );

            // Decode base64 content
            const buffer = Buffer.from(attachment.contentBytes, 'base64');

            res.setHeader('Content-Type', attachment.contentType || 'application/octet-stream');
            res.setHeader('Content-Disposition', `attachment; filename="${attachment.name}"`);
            res.send(buffer);

        } catch (error) {
            console.error('Download attachment error:', error);
            res.status(500).json({
                error: 'Failed to download attachment',
                message: error.message,
            });
        }
    }

    /**
     * Create draft message
     */
    async createDraft(req, res) {
        try {
            const { userId } = req.user;
            const { message } = req.body;

            const accessToken = await authController.getValidAccessToken(userId);

            const draft = await graphService.createDraft(accessToken, message);

            res.json({
                success: true,
                draft,
            });

        } catch (error) {
            console.error('Create draft error:', error);
            res.status(500).json({
                error: 'Failed to create draft',
                message: error.message,
            });
        }
    }

    /**
     * Update draft message
     */
    async updateDraft(req, res) {
        try {
            const { userId } = req.user;
            const { messageId } = req.params;
            const updates = req.body;

            const accessToken = await authController.getValidAccessToken(userId);

            const updatedDraft = await graphService.updateDraft(
                accessToken,
                messageId,
                updates
            );

            res.json({
                success: true,
                draft: updatedDraft,
            });

        } catch (error) {
            console.error('Update draft error:', error);
            res.status(500).json({
                error: 'Failed to update draft',
                message: error.message,
            });
        }
    }

    /**
     * Send draft message
     */
    async sendDraft(req, res) {
        try {
            const { userId } = req.user;
            const { messageId } = req.params;

            const accessToken = await authController.getValidAccessToken(userId);

            await graphService.sendDraft(accessToken, messageId);

            res.json({
                success: true,
                message: 'Draft sent successfully',
            });

        } catch (error) {
            console.error('Send draft error:', error);
            res.status(500).json({
                error: 'Failed to send draft',
                message: error.message,
            });
        }
    }
}

// Export instance and upload middleware
const controller = new MailController();
export default controller;
export { upload as mailUpload };