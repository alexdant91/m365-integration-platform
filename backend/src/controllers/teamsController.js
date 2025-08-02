import authController from './authController.js';
import graphService from '../services/graphService.js';
import User from '../models/User.js';
import multer from 'multer';

// Configure multer for file attachments in messages
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit for Teams attachments
    },
});

/**
 * Teams controller
 * Handles Microsoft Teams operations
 */
class TeamsController {
    /**
     * Get user's teams
     */
    async getTeams(req, res) {
        try {
            const { userId } = req.user;
            const accessToken = await authController.getValidAccessToken(userId);

            const teams = await graphService.getTeams(accessToken);

            // Update user's favorite teams cache
            const user = await User.findById(userId);
            const favoriteTeams = teams.slice(0, 5).map(team => ({
                id: team.id,
                displayName: team.displayName,
                description: team.description,
            }));

            await user.updateCache('favoriteTeams', favoriteTeams);

            res.json({
                teams,
                count: teams.length,
            });

        } catch (error) {
            console.error('Get teams error:', error);
            res.status(500).json({
                error: 'Failed to get teams',
                message: error.message,
            });
        }
    }

    /**
     * Get team details
     */
    async getTeam(req, res) {
        try {
            const { userId } = req.user;
            const { teamId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            const team = await graphService.getTeam(accessToken, teamId);

            res.json(team);

        } catch (error) {
            console.error('Get team error:', error);
            res.status(500).json({
                error: 'Failed to get team',
                message: error.message,
            });
        }
    }

    /**
     * Get team channels
     */
    async getChannels(req, res) {
        try {
            const { userId } = req.user;
            const { teamId } = req.params;
            const { includePrivate = true } = req.query;

            const accessToken = await authController.getValidAccessToken(userId);

            const channels = await graphService.getTeamChannels(accessToken, teamId);

            // Filter private channels if requested
            const filteredChannels = includePrivate
                ? channels
                : channels.filter(ch => ch.membershipType !== 'private');

            res.json({
                channels: filteredChannels,
                teamId,
                count: filteredChannels.length,
            });

        } catch (error) {
            console.error('Get channels error:', error);
            res.status(500).json({
                error: 'Failed to get channels',
                message: error.message,
            });
        }
    }

    /**
     * Get channel details
     */
    async getChannel(req, res) {
        try {
            const { userId } = req.user;
            const { teamId, channelId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            const channel = await graphService.getChannel(accessToken, teamId, channelId);

            res.json(channel);

        } catch (error) {
            console.error('Get channel error:', error);
            res.status(500).json({
                error: 'Failed to get channel',
                message: error.message,
            });
        }
    }

    /**
     * Get channel messages
     */
    async getChannelMessages(req, res) {
        try {
            const { userId } = req.user;
            const { teamId, channelId } = req.params;
            const {
                $top = 50,
                $skip = 0,
                $orderby = 'createdDateTime desc',
            } = req.query;

            const accessToken = await authController.getValidAccessToken(userId);

            const queryParams = {
                $top,
                $skip,
                $orderby,
                $expand: 'replies',
            };

            const result = await graphService.getChannelMessages(
                accessToken,
                teamId,
                channelId,
                queryParams
            );

            // Subscribe user to channel updates via Socket.IO
            req.io.sockets.sockets.forEach(socket => {
                if (socket.userId === userId.toString()) {
                    socket.join(`channel:${channelId}`);
                }
            });

            res.json({
                messages: result.value,
                nextLink: result['@odata.nextLink'],
                count: result.value.length,
            });

        } catch (error) {
            console.error('Get channel messages error:', error);
            res.status(500).json({
                error: 'Failed to get channel messages',
                message: error.message,
            });
        }
    }

    /**
     * Send message to channel
     */
    async sendChannelMessage(req, res) {
        try {
            const { userId } = req.user;
            const { teamId, channelId } = req.params;
            const {
                content,
                contentType = 'html',
                importance = 'normal',
                attachments = [],
                mentions = [],
            } = req.body;

            if (!content) {
                return res.status(400).json({ error: 'Message content is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            // Build message object
            const message = {
                body: {
                    contentType,
                    content,
                },
                importance,
            };

            // Add attachments if any
            if (attachments.length > 0) {
                message.attachments = attachments;
            }

            // Add mentions if any
            if (mentions.length > 0) {
                message.mentions = mentions;
            }

            const sentMessage = await graphService.sendChannelMessage(
                accessToken,
                teamId,
                channelId,
                message
            );

            // Emit to channel subscribers via Socket.IO
            req.io.to(`channel:${channelId}`).emit('newMessage', {
                type: 'channel',
                channelId,
                teamId,
                message: sentMessage,
                sender: req.user.email,
            });

            res.json({
                success: true,
                message: sentMessage,
            });

        } catch (error) {
            console.error('Send channel message error:', error);
            res.status(500).json({
                error: 'Failed to send message',
                message: error.message,
            });
        }
    }

    /**
     * Reply to channel message
     */
    async replyToMessage(req, res) {
        try {
            const { userId } = req.user;
            const { teamId, channelId, messageId } = req.params;
            const { content, contentType = 'html' } = req.body;

            if (!content) {
                return res.status(400).json({ error: 'Reply content is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            const reply = {
                body: {
                    contentType,
                    content,
                },
            };

            const sentReply = await graphService.replyToChannelMessage(
                accessToken,
                teamId,
                channelId,
                messageId,
                reply
            );

            // Emit to channel subscribers
            req.io.to(`channel:${channelId}`).emit('newReply', {
                channelId,
                parentMessageId: messageId,
                reply: sentReply,
                sender: req.user.email,
            });

            res.json({
                success: true,
                reply: sentReply,
            });

        } catch (error) {
            console.error('Reply to message error:', error);
            res.status(500).json({
                error: 'Failed to send reply',
                message: error.message,
            });
        }
    }

    /**
     * Get user's chats
     */
    async getChats(req, res) {
        try {
            const { userId } = req.user;
            const { $top = 50, $expand = 'members' } = req.query;

            const accessToken = await authController.getValidAccessToken(userId);

            const queryParams = {
                $top,
                $expand,
                $orderby: 'lastUpdatedDateTime desc',
            };

            const chats = await graphService.getChats(accessToken, queryParams);

            res.json({
                chats: chats.value || chats,
                count: chats.value?.length || chats.length,
            });

        } catch (error) {
            console.error('Get chats error:', error);
            res.status(500).json({
                error: 'Failed to get chats',
                message: error.message,
            });
        }
    }

    /**
     * Get chat messages
     */
    async getChatMessages(req, res) {
        try {
            const { userId } = req.user;
            const { chatId } = req.params;
            const {
                $top = 50,
                $skip = 0,
                $orderby = 'createdDateTime desc',
            } = req.query;

            const accessToken = await authController.getValidAccessToken(userId);

            const queryParams = {
                $top,
                $skip,
                $orderby,
            };

            const result = await graphService.getChatMessages(
                accessToken,
                chatId,
                queryParams
            );

            // Subscribe user to chat updates
            req.io.sockets.sockets.forEach(socket => {
                if (socket.userId === userId.toString()) {
                    socket.join(`chat:${chatId}`);
                }
            });

            res.json({
                messages: result.value,
                nextLink: result['@odata.nextLink'],
                count: result.value.length,
            });

        } catch (error) {
            console.error('Get chat messages error:', error);
            res.status(500).json({
                error: 'Failed to get chat messages',
                message: error.message,
            });
        }
    }

    /**
     * Send chat message
     */
    async sendChatMessage(req, res) {
        try {
            const { userId } = req.user;
            const { chatId } = req.params;
            const { content, contentType = 'text' } = req.body;

            if (!content) {
                return res.status(400).json({ error: 'Message content is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            const message = {
                body: {
                    contentType,
                    content,
                },
            };

            const sentMessage = await graphService.sendChatMessage(
                accessToken,
                chatId,
                message
            );

            // Emit to chat participants
            req.io.to(`chat:${chatId}`).emit('newMessage', {
                type: 'chat',
                chatId,
                message: sentMessage,
                sender: req.user.email,
            });

            res.json({
                success: true,
                message: sentMessage,
            });

        } catch (error) {
            console.error('Send chat message error:', error);
            res.status(500).json({
                error: 'Failed to send message',
                message: error.message,
            });
        }
    }

    /**
     * Get team members
     */
    async getTeamMembers(req, res) {
        try {
            const { userId } = req.user;
            const { teamId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            const members = await graphService.getTeamMembers(accessToken, teamId);

            res.json({
                members,
                teamId,
                count: members.length,
            });

        } catch (error) {
            console.error('Get team members error:', error);
            res.status(500).json({
                error: 'Failed to get team members',
                message: error.message,
            });
        }
    }

    /**
     * Get channel members
     */
    async getChannelMembers(req, res) {
        try {
            const { userId } = req.user;
            const { teamId, channelId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            const members = await graphService.getChannelMembers(
                accessToken,
                teamId,
                channelId
            );

            res.json({
                members,
                channelId,
                count: members.length,
            });

        } catch (error) {
            console.error('Get channel members error:', error);
            res.status(500).json({
                error: 'Failed to get channel members',
                message: error.message,
            });
        }
    }

    /**
     * Create channel
     */
    async createChannel(req, res) {
        try {
            const { userId } = req.user;
            const { teamId } = req.params;
            const {
                displayName,
                description,
                membershipType = 'standard',
            } = req.body;

            if (!displayName) {
                return res.status(400).json({ error: 'Channel name is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            const channel = {
                displayName,
                description,
                membershipType, // standard, private, or shared
            };

            const createdChannel = await graphService.createChannel(
                accessToken,
                teamId,
                channel
            );

            res.json({
                success: true,
                channel: createdChannel,
            });

        } catch (error) {
            console.error('Create channel error:', error);
            res.status(500).json({
                error: 'Failed to create channel',
                message: error.message,
            });
        }
    }

    /**
     * Update channel
     */
    async updateChannel(req, res) {
        try {
            const { userId } = req.user;
            const { teamId, channelId } = req.params;
            const { displayName, description } = req.body;

            const accessToken = await authController.getValidAccessToken(userId);

            const updates = {};
            if (displayName) updates.displayName = displayName;
            if (description) updates.description = description;

            const updatedChannel = await graphService.updateChannel(
                accessToken,
                teamId,
                channelId,
                updates
            );

            res.json({
                success: true,
                channel: updatedChannel,
            });

        } catch (error) {
            console.error('Update channel error:', error);
            res.status(500).json({
                error: 'Failed to update channel',
                message: error.message,
            });
        }
    }

    /**
     * Delete channel
     */
    async deleteChannel(req, res) {
        try {
            const { userId } = req.user;
            const { teamId, channelId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            await graphService.deleteChannel(accessToken, teamId, channelId);

            res.json({
                success: true,
                message: 'Channel deleted successfully',
            });

        } catch (error) {
            console.error('Delete channel error:', error);
            res.status(500).json({
                error: 'Failed to delete channel',
                message: error.message,
            });
        }
    }

    /**
     * Get channel files
     */
    async getChannelFiles(req, res) {
        try {
            const { userId } = req.user;
            const { teamId, channelId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            const files = await graphService.getChannelFiles(
                accessToken,
                teamId,
                channelId
            );

            res.json({
                files,
                count: files.length,
            });

        } catch (error) {
            console.error('Get channel files error:', error);
            res.status(500).json({
                error: 'Failed to get channel files',
                message: error.message,
            });
        }
    }

    /**
     * Get team schedule
     */
    async getTeamSchedule(req, res) {
        try {
            const { userId } = req.user;
            const { teamId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            const schedule = await graphService.getTeamSchedule(accessToken, teamId);

            res.json(schedule);

        } catch (error) {
            console.error('Get team schedule error:', error);
            res.status(500).json({
                error: 'Failed to get team schedule',
                message: error.message,
            });
        }
    }

    /**
     * Search teams messages
     */
    async searchMessages(req, res) {
        try {
            const { userId } = req.user;
            const { query, teamId, channelId } = req.query;

            if (!query) {
                return res.status(400).json({ error: 'Search query is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            // Search in specific scope
            let results;
            if (channelId && teamId) {
                // Search in specific channel
                results = await graphService.searchChannelMessages(
                    accessToken,
                    teamId,
                    channelId,
                    query
                );
            } else if (teamId) {
                // Search in all channels of a team
                results = await graphService.searchTeamMessages(
                    accessToken,
                    teamId,
                    query
                );
            } else {
                // Search in all teams
                results = await graphService.searchAllTeamsMessages(
                    accessToken,
                    query
                );
            }

            res.json({
                results,
                query,
                count: results.length,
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
     * Get user presence
     */
    async getUserPresence(req, res) {
        try {
            const { userId } = req.user;
            const { targetUserId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            const presence = await graphService.getUserPresence(
                accessToken,
                targetUserId
            );

            res.json(presence);

        } catch (error) {
            console.error('Get user presence error:', error);
            res.status(500).json({
                error: 'Failed to get user presence',
                message: error.message,
            });
        }
    }

    /**
     * Update user presence
     */
    async updatePresence(req, res) {
        try {
            const { userId } = req.user;
            const { availability, activity } = req.body;

            const accessToken = await authController.getValidAccessToken(userId);

            await graphService.updateUserPresence(
                accessToken,
                availability,
                activity
            );

            // Broadcast presence update via Socket.IO
            req.io.emit('presenceUpdate', {
                userId,
                email: req.user.email,
                availability,
                activity,
                timestamp: new Date(),
            });

            res.json({
                success: true,
                message: 'Presence updated successfully',
            });

        } catch (error) {
            console.error('Update presence error:', error);
            res.status(500).json({
                error: 'Failed to update presence',
                message: error.message,
            });
        }
    }
}

// Export instance and upload middleware
const controller = new TeamsController();
export default controller;
export { upload as teamsUpload };