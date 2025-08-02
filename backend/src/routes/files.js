import { Router } from 'express';
import filesController, { upload } from '../controllers/filesController.js';
import { authenticate, requireScopes, ensureResourceAccess } from '../middleware/auth.js';
import { validateMicrosoftToken } from '../middleware/validateToken.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

// Apply authentication and token validation to all routes
router.use(authenticate);
router.use(validateMicrosoftToken);
router.use(ensureResourceAccess('files'));

/**
 * @route   GET /api/m365/files/drives
 * @desc    Get user's drives (OneDrive and SharePoint)
 * @access  Private + Files.Read
 */
router.get(
    '/drives',
    requireScopes(['Files.Read']),
    asyncHandler(filesController.getDrives.bind(filesController))
);

/**
 * @route   GET /api/m365/files/sites
 * @desc    Get SharePoint sites
 * @access  Private + Sites.Read.All
 */
router.get(
    '/sites',
    requireScopes(['Sites.Read.All']),
    asyncHandler(filesController.getSites.bind(filesController))
);

/**
 * @route   GET /api/m365/files/sites/:siteId/libraries
 * @desc    Get site document libraries
 * @access  Private + Sites.Read.All
 */
router.get(
    '/sites/:siteId/libraries',
    requireScopes(['Sites.Read.All']),
    asyncHandler(filesController.getSiteLibraries.bind(filesController))
);

/**
 * @route   GET /api/m365/files/drives/:driveId/items/:folderId/children
 * @desc    List files in a folder
 * @access  Private + Files.Read
 */
router.get(
    '/drives/:driveId/items/:folderId/children',
    requireScopes(['Files.Read']),
    asyncHandler(filesController.listFiles.bind(filesController))
);

/**
 * @route   GET /api/m365/files/drives/:driveId/items/:fileId
 * @desc    Get file details
 * @access  Private + Files.Read
 */
router.get(
    '/drives/:driveId/items/:fileId',
    requireScopes(['Files.Read']),
    asyncHandler(filesController.getFile.bind(filesController))
);

/**
 * @route   GET /api/m365/files/drives/:driveId/items/:fileId/content
 * @desc    Download file
 * @access  Private + Files.Read
 */
router.get(
    '/drives/:driveId/items/:fileId/content',
    requireScopes(['Files.Read']),
    asyncHandler(filesController.downloadFile.bind(filesController))
);

/**
 * @route   POST /api/m365/files/drives/:driveId/items/:folderId/children
 * @desc    Upload file
 * @access  Private + Files.ReadWrite
 */
router.post(
    '/drives/:driveId/items/:folderId/children',
    requireScopes(['Files.ReadWrite']),
    upload.single('file'),
    asyncHandler(filesController.uploadFile.bind(filesController))
);

/**
 * @route   POST /api/m365/files/drives/:driveId/items/:parentId/folder
 * @desc    Create folder
 * @access  Private + Files.ReadWrite
 */
router.post(
    '/drives/:driveId/items/:parentId/folder',
    requireScopes(['Files.ReadWrite']),
    asyncHandler(filesController.createFolder.bind(filesController))
);

/**
 * @route   PATCH /api/m365/files/drives/:driveId/items/:itemId/move
 * @desc    Move file or folder
 * @access  Private + Files.ReadWrite
 */
router.patch(
    '/drives/:driveId/items/:itemId/move',
    requireScopes(['Files.ReadWrite']),
    asyncHandler(filesController.moveItem.bind(filesController))
);

/**
 * @route   POST /api/m365/files/drives/:driveId/items/:itemId/copy
 * @desc    Copy file or folder
 * @access  Private + Files.ReadWrite
 */
router.post(
    '/drives/:driveId/items/:itemId/copy',
    requireScopes(['Files.ReadWrite']),
    asyncHandler(filesController.copyItem.bind(filesController))
);

/**
 * @route   PATCH /api/m365/files/drives/:driveId/items/:itemId
 * @desc    Rename file or folder
 * @access  Private + Files.ReadWrite
 */
router.patch(
    '/drives/:driveId/items/:itemId',
    requireScopes(['Files.ReadWrite']),
    asyncHandler(filesController.renameItem.bind(filesController))
);

/**
 * @route   DELETE /api/m365/files/drives/:driveId/items/:itemId
 * @desc    Delete file or folder
 * @access  Private + Files.ReadWrite
 */
router.delete(
    '/drives/:driveId/items/:itemId',
    requireScopes(['Files.ReadWrite']),
    asyncHandler(filesController.deleteItem.bind(filesController))
);

/**
 * @route   POST /api/m365/files/drives/:driveId/items/:itemId/share
 * @desc    Share file or folder
 * @access  Private + Files.ReadWrite
 */
router.post(
    '/drives/:driveId/items/:itemId/share',
    requireScopes(['Files.ReadWrite']),
    asyncHandler(filesController.shareItem.bind(filesController))
);

/**
 * @route   GET /api/m365/files/search
 * @desc    Search files
 * @access  Private + Files.Read
 */
router.get(
    '/search',
    requireScopes(['Files.Read']),
    asyncHandler(filesController.searchFiles.bind(filesController))
);

/**
 * @route   GET /api/m365/files/drives/:driveId/items/:itemId/thumbnails
 * @desc    Get file thumbnails
 * @access  Private + Files.Read
 */
router.get(
    '/drives/:driveId/items/:itemId/thumbnails',
    requireScopes(['Files.Read']),
    asyncHandler(filesController.getThumbnails.bind(filesController))
);

/**
 * @route   GET /api/m365/files/drives/:driveId/items/:fileId/editor
 * @desc    Get Office 365 editor URL
 * @access  Private + Files.Read
 */
router.get(
    '/drives/:driveId/items/:fileId/editor',
    requireScopes(['Files.Read']),
    asyncHandler(filesController.getEditorUrl.bind(filesController))
);

export default router;