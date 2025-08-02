import { Router } from 'express';
import teamsController, { teamsUpload } from '../controllers/teamsController.js';
import { authenticate, requireScopes, ensureResourceAccess } from '../middleware/auth.js';
import { validateMicrosoftToken } from '../middleware/validateToken.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

// Apply authentication and token validation to all routes
router.use(authenticate);
router.use(validateMicrosoftToken);
router.use(ensureResourceAccess('teams'));

/**
 * @route   GET /api/m365/teams
 * @desc    Get user's teams
 * @access  Private + Team.ReadBasic.All
 */
router.get(
    '/',
    requireScopes(['Team.ReadBasic.All']),
    asyncHandler(teamsController.getTeams.bind(teamsController))
);

/**
 * @route   GET /api/m365/teams/:teamId
 * @desc    Get team details
 * @access  Private + Team.ReadBasic.All
 */
router.get(
    '/:teamId',
    requireScopes(['Team.ReadBasic.All']),
    asyncHandler(teamsController.getTeam.bind(teamsController))
);

/**
 * @route   GET /api/m365/teams/:teamId/channels
 * @desc    Get team channels
 * @access  Private + Channel.ReadBasic.All
 */
router.get(
    '/:teamId/channels',
    requireScopes(['Channel.ReadBasic.All']),
    asyncHandler(teamsController.getChannels.bind(teamsController))
);

/**
 * @route   GET /api/m365/teams/:teamId/channels/:channelId
 * @desc    Get channel details
 * @access  Private + Channel.ReadBasic.All
 */
router.get(
    '/:teamId/channels/:channelId',
    requireScopes(['Channel.ReadBasic.All']),
    asyncHandler(teamsController.getChannel.bind(teamsController))
);

/**
 * @route   GET /api/m365/teams/:teamId/channels/:channelId/messages
 * @desc    Get channel messages
 * @access  Private + ChannelMessage.Read.All
 */
router.get(
    '/:teamId/channels/:channelId/messages',
    requireScopes(['ChannelMessage.Read.All']),
    asyncHandler(teamsController.getChannelMessages.bind(teamsController))
);

/**
 * @route   POST /api/m365/teams/:teamId/channels/:channelId/messages
 * @desc    Send message to channel
 * @access  Private + ChannelMessage.Send
 */
router.post(
    '/:teamId/channels/:channelId/messages',
    requireScopes(['ChannelMessage.Send']),
    teamsUpload.array('attachments', 5),
    asyncHandler(teamsController.sendChannelMessage.bind(teamsController))
);

/**
 * @route   POST /api/m365/teams/:teamId/channels/:channelId/messages/:messageId/replies
 * @desc    Reply to channel message
 * @access  Private + ChannelMessage.Send
 */
router.post(
    '/:teamId/channels/:channelId/messages/:messageId/replies',
    requireScopes(['ChannelMessage.Send']),
    asyncHandler(teamsController.replyToMessage.bind(teamsController))
);

/**
 * @route   GET /api/m365/teams/chats
 * @desc    Get user's chats
 * @access  Private + Chat.Read
 */
router.get(
    '/chats',
    requireScopes(['Chat.Read']),
    asyncHandler(teamsController.getChats.bind(teamsController))
);

/**
 * @route   GET /api/m365/teams/chats/:chatId/messages
 * @desc    Get chat messages
 * @access  Private + Chat.Read
 */
router.get(
    '/chats/:chatId/messages',
    requireScopes(['Chat.Read']),
    asyncHandler(teamsController.getChatMessages.bind(teamsController))
);

/**
 * @route   POST /api/m365/teams/chats/:chatId/messages
 * @desc    Send chat message
 * @access  Private + Chat.ReadWrite
 */
router.post(
    '/chats/:chatId/messages',
    requireScopes(['Chat.ReadWrite']),
    asyncHandler(teamsController.sendChatMessage.bind(teamsController))
);

/**
 * @route   GET /api/m365/teams/:teamId/members
 * @desc    Get team members
 * @access  Private + TeamMember.Read.All
 */
router.get(
    '/:teamId/members',
    requireScopes(['TeamMember.Read.All']),
    asyncHandler(teamsController.getTeamMembers.bind(teamsController))
);

/**
 * @route   GET /api/m365/teams/:teamId/channels/:channelId/members
 * @desc    Get channel members
 * @access  Private + ChannelMember.Read.All
 */
router.get(
    '/:teamId/channels/:channelId/members',
    requireScopes(['ChannelMember.Read.All']),
    asyncHandler(teamsController.getChannelMembers.bind(teamsController))
);

/**
 * @route   POST /api/m365/teams/:teamId/channels
 * @desc    Create channel
 * @access  Private + Channel.Create
 */
router.post(
    '/:teamId/channels',
    requireScopes(['Channel.Create']),
    asyncHandler(teamsController.createChannel.bind(teamsController))
);

/**
 * @route   PATCH /api/m365/teams/:teamId/channels/:channelId
 * @desc    Update channel
 * @access  Private + Channel.ReadWrite.All
 */
router.patch(
    '/:teamId/channels/:channelId',
    requireScopes(['Channel.ReadWrite.All']),
    asyncHandler(teamsController.updateChannel.bind(teamsController))
);

/**
 * @route   DELETE /api/m365/teams/:teamId/channels/:channelId
 * @desc    Delete channel
 * @access  Private + Channel.Delete.All
 */
router.delete(
    '/:teamId/channels/:channelId',
    requireScopes(['Channel.Delete.All']),
    asyncHandler(teamsController.deleteChannel.bind(teamsController))
);

/**
 * @route   GET /api/m365/teams/:teamId/channels/:channelId/files
 * @desc    Get channel files
 * @access  Private + Files.Read.All
 */
router.get(
    '/:teamId/channels/:channelId/files',
    requireScopes(['Files.Read.All']),
    asyncHandler(teamsController.getChannelFiles.bind(teamsController))
);

/**
 * @route   GET /api/m365/teams/:teamId/schedule
 * @desc    Get team schedule
 * @access  Private + Schedule.Read.All
 */
router.get(
    '/:teamId/schedule',
    requireScopes(['Schedule.Read.All']),
    asyncHandler(teamsController.getTeamSchedule.bind(teamsController))
);

/**
 * @route   GET /api/m365/teams/search
 * @desc    Search teams messages
 * @access  Private + ChannelMessage.Read.All
 */
router.get(
    '/search',
    requireScopes(['ChannelMessage.Read.All']),
    asyncHandler(teamsController.searchMessages.bind(teamsController))
);

/**
 * @route   GET /api/m365/teams/presence/:userId
 * @desc    Get user presence
 * @access  Private + Presence.Read
 */
router.get(
    '/presence/:targetUserId',
    requireScopes(['Presence.Read']),
    asyncHandler(teamsController.getUserPresence.bind(teamsController))
);

/**
 * @route   POST /api/m365/teams/presence
 * @desc    Update user presence
 * @access  Private + Presence.ReadWrite
 */
router.post(
    '/presence',
    requireScopes(['Presence.ReadWrite']),
    asyncHandler(teamsController.updatePresence.bind(teamsController))
);

export default router;