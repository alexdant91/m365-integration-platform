import { Router } from 'express';
import mailController, { mailUpload } from '../controllers/mailController.js';
import { authenticate, requireScopes, ensureResourceAccess } from '../middleware/auth.js';
import { validateMicrosoftToken } from '../middleware/validateToken.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

// Apply authentication and token validation to all routes
router.use(authenticate);
router.use(validateMicrosoftToken);
router.use(ensureResourceAccess('mail'));

/**
 * @route   GET /api/m365/mail/folders
 * @desc    Get mail folders
 * @access  Private + Mail.Read
 */
router.get(
    '/folders',
    requireScopes(['Mail.Read']),
    asyncHandler(mailController.getMailFolders.bind(mailController))
);

/**
 * @route   GET /api/m365/mail/folders/:folderId/messages
 * @desc    Get messages from a folder
 * @access  Private + Mail.Read
 */
router.get(
    '/folders/:folderId/messages',
    requireScopes(['Mail.Read']),
    asyncHandler(mailController.getMessages.bind(mailController))
);

/**
 * @route   GET /api/m365/mail/messages/:messageId
 * @desc    Get single message with full details
 * @access  Private + Mail.Read
 */
router.get(
    '/messages/:messageId',
    requireScopes(['Mail.Read']),
    asyncHandler(mailController.getMessage.bind(mailController))
);

/**
 * @route   POST /api/m365/mail/send
 * @desc    Send email
 * @access  Private + Mail.Send
 */
router.post(
    '/send',
    requireScopes(['Mail.Send']),
    mailUpload.array('attachments', 10),
    asyncHandler(mailController.sendMail.bind(mailController))
);

/**
 * @route   POST /api/m365/mail/messages/:messageId/reply
 * @desc    Reply to email
 * @access  Private + Mail.Send
 */
router.post(
    '/messages/:messageId/reply',
    requireScopes(['Mail.Send']),
    asyncHandler(mailController.replyToMail.bind(mailController))
);

/**
 * @route   POST /api/m365/mail/messages/:messageId/forward
 * @desc    Forward email
 * @access  Private + Mail.Send
 */
router.post(
    '/messages/:messageId/forward',
    requireScopes(['Mail.Send']),
    asyncHandler(mailController.forwardMail.bind(mailController))
);

/**
 * @route   PATCH /api/m365/mail/messages/:messageId
 * @desc    Update message properties (read, flag, etc.)
 * @access  Private + Mail.ReadWrite
 */
router.patch(
    '/messages/:messageId',
    requireScopes(['Mail.ReadWrite']),
    asyncHandler(mailController.updateMessage.bind(mailController))
);

/**
 * @route   POST /api/m365/mail/messages/:messageId/move
 * @desc    Move message to folder
 * @access  Private + Mail.ReadWrite
 */
router.post(
    '/messages/:messageId/move',
    requireScopes(['Mail.ReadWrite']),
    asyncHandler(mailController.moveMessage.bind(mailController))
);

/**
 * @route   DELETE /api/m365/mail/messages/:messageId
 * @desc    Delete message
 * @access  Private + Mail.ReadWrite
 */
router.delete(
    '/messages/:messageId',
    requireScopes(['Mail.ReadWrite']),
    asyncHandler(mailController.deleteMessage.bind(mailController))
);

/**
 * @route   POST /api/m365/mail/folders
 * @desc    Create mail folder
 * @access  Private + Mail.ReadWrite
 */
router.post(
    '/folders',
    requireScopes(['Mail.ReadWrite']),
    asyncHandler(mailController.createFolder.bind(mailController))
);

/**
 * @route   GET /api/m365/mail/settings
 * @desc    Get mailbox settings
 * @access  Private + MailboxSettings.Read
 */
router.get(
    '/settings',
    requireScopes(['MailboxSettings.Read']),
    asyncHandler(mailController.getMailboxSettings.bind(mailController))
);

/**
 * @route   GET /api/m365/mail/search
 * @desc    Search messages
 * @access  Private + Mail.Read
 */
router.get(
    '/search',
    requireScopes(['Mail.Read']),
    asyncHandler(mailController.searchMessages.bind(mailController))
);

/**
 * @route   GET /api/m365/mail/messages/:messageId/attachments/:attachmentId
 * @desc    Get attachment
 * @access  Private + Mail.Read
 */
router.get(
    '/messages/:messageId/attachments/:attachmentId',
    requireScopes(['Mail.Read']),
    asyncHandler(mailController.getAttachment.bind(mailController))
);

/**
 * @route   GET /api/m365/mail/messages/:messageId/attachments/:attachmentId/download
 * @desc    Download attachment
 * @access  Private + Mail.Read
 */
router.get(
    '/messages/:messageId/attachments/:attachmentId/download',
    requireScopes(['Mail.Read']),
    asyncHandler(mailController.downloadAttachment.bind(mailController))
);

/**
 * @route   POST /api/m365/mail/drafts
 * @desc    Create draft message
 * @access  Private + Mail.ReadWrite
 */
router.post(
    '/drafts',
    requireScopes(['Mail.ReadWrite']),
    asyncHandler(mailController.createDraft.bind(mailController))
);

/**
 * @route   PATCH /api/m365/mail/drafts/:messageId
 * @desc    Update draft message
 * @access  Private + Mail.ReadWrite
 */
router.patch(
    '/drafts/:messageId',
    requireScopes(['Mail.ReadWrite']),
    asyncHandler(mailController.updateDraft.bind(mailController))
);

/**
 * @route   POST /api/m365/mail/drafts/:messageId/send
 * @desc    Send draft message
 * @access  Private + Mail.Send
 */
router.post(
    '/drafts/:messageId/send',
    requireScopes(['Mail.Send']),
    asyncHandler(mailController.sendDraft.bind(mailController))
);

export default router;