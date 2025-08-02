import authController from './authController.js';
import graphService from '../services/graphService.js';
import redisClient from '../config/redis.js';
import User from '../models/User.js';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';

// Configure multer for file uploads
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 100 * 1024 * 1024, // 100MB limit
    },
});

/**
 * Files controller
 * Handles SharePoint and OneDrive operations
 */
class FilesController {
    /**
     * Get user's drives (OneDrive and SharePoint document libraries)
     */
    async getDrives(req, res) {
        try {
            const { userId } = req.user;
            const accessToken = await authController.getValidAccessToken(userId);

            const drives = await graphService.getDrives(accessToken);

            res.json({
                drives,
                count: drives.length,
            });

        } catch (error) {
            console.error('Get drives error:', error);
            res.status(500).json({
                error: 'Failed to get drives',
                message: error.message,
            });
        }
    }

    /**
     * Get SharePoint sites
     */
    async getSites(req, res) {
        try {
            const { userId } = req.user;
            const { search } = req.query;
            const accessToken = await authController.getValidAccessToken(userId);

            const sites = await graphService.getSites(accessToken, search);

            res.json({
                sites,
                count: sites.length,
            });

        } catch (error) {
            console.error('Get sites error:', error);
            res.status(500).json({
                error: 'Failed to get sites',
                message: error.message,
            });
        }
    }

    /**
     * Get site document libraries
     */
    async getSiteLibraries(req, res) {
        try {
            const { userId } = req.user;
            const { siteId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            const libraries = await graphService.getSiteLibraries(accessToken, siteId);

            res.json({
                libraries,
                siteId,
                count: libraries.length,
            });

        } catch (error) {
            console.error('Get site libraries error:', error);
            res.status(500).json({
                error: 'Failed to get site libraries',
                message: error.message,
            });
        }
    }

    /**
     * List files in a folder
     */
    async listFiles(req, res) {
        try {
            const { userId } = req.user;
            const { driveId, folderId } = req.params;
            const {
                $top = 50,
                $skip = 0,
                $orderby = 'name',
                $filter,
                $search,
            } = req.query;

            const accessToken = await authController.getValidAccessToken(userId);

            // Build query parameters
            const queryParams = {
                $top,
                $skip,
                $orderby,
                $select: 'id,name,size,file,folder,webUrl,createdDateTime,lastModifiedDateTime,createdBy,lastModifiedBy,parentReference,@microsoft.graph.downloadUrl',
                $expand: 'thumbnails',
            };

            if ($filter) queryParams.$filter = $filter;
            if ($search) queryParams.$search = $search;

            const result = await graphService.listDriveItems(
                accessToken,
                driveId,
                folderId,
                queryParams
            );

            // Cache file metadata for quick access
            const cachePromises = result.value.map(item =>
                redisClient.cacheFileMetadata(userId.toString(), item.id, item, 300)
            );
            await Promise.all(cachePromises);

            // Update recent files in user cache
            const user = await User.findById(userId);
            const recentFiles = result.value
                .filter(item => item.file)
                .slice(0, 10)
                .map(item => ({
                    id: item.id,
                    name: item.name,
                    path: item.parentReference?.path || '',
                    modifiedDateTime: item.lastModifiedDateTime,
                    webUrl: item.webUrl,
                    mimeType: item.file?.mimeType,
                }));

            await user.updateCache('recentFiles', recentFiles);

            res.json({
                items: result.value,
                nextLink: result['@odata.nextLink'],
                count: result.value.length,
                total: result['@odata.count'],
            });

        } catch (error) {
            console.error('List files error:', error);
            res.status(500).json({
                error: 'Failed to list files',
                message: error.message,
            });
        }
    }

    /**
     * Get file details
     */
    async getFile(req, res) {
        try {
            const { userId } = req.user;
            const { driveId, fileId } = req.params;

            // Try cache first
            const cached = await redisClient.getCachedFileMetadata(userId.toString(), fileId);
            if (cached) {
                return res.json(cached);
            }

            const accessToken = await authController.getValidAccessToken(userId);
            const file = await graphService.getDriveItem(accessToken, driveId, fileId);

            // Cache the result
            await redisClient.cacheFileMetadata(userId.toString(), fileId, file, 300);

            res.json(file);

        } catch (error) {
            console.error('Get file error:', error);
            res.status(500).json({
                error: 'Failed to get file',
                message: error.message,
            });
        }
    }

    /**
     * Download file
     */
    async downloadFile(req, res) {
        try {
            const { userId } = req.user;
            const { driveId, fileId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            // Get file metadata first
            const file = await graphService.getDriveItem(accessToken, driveId, fileId);

            if (!file.file) {
                return res.status(400).json({ error: 'Item is not a file' });
            }

            // Get download URL
            const downloadUrl = file['@microsoft.graph.downloadUrl'];
            if (!downloadUrl) {
                // Get content directly
                const content = await graphService.getFileContent(accessToken, driveId, fileId);
                res.setHeader('Content-Type', file.file.mimeType || 'application/octet-stream');
                res.setHeader('Content-Disposition', `attachment; filename="${file.name}"`);
                res.send(content);
            } else {
                // Redirect to download URL
                res.redirect(downloadUrl);
            }

        } catch (error) {
            console.error('Download file error:', error);
            res.status(500).json({
                error: 'Failed to download file',
                message: error.message,
            });
        }
    }

    /**
     * Upload file
     */
    async uploadFile(req, res) {
        try {
            const { userId } = req.user;
            const { driveId, folderId } = req.params;
            const { file } = req;

            if (!file) {
                return res.status(400).json({ error: 'No file provided' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            // For small files (< 4MB), use simple upload
            if (file.size < 4 * 1024 * 1024) {
                const uploadedFile = await graphService.uploadSmallFile(
                    accessToken,
                    driveId,
                    folderId,
                    file.originalname,
                    file.buffer
                );

                // Emit file operation event
                req.io.to(`files:${userId}`).emit('fileUpdate', {
                    operation: 'created',
                    file: uploadedFile,
                    user: req.user.email,
                    timestamp: new Date(),
                });

                res.json({
                    success: true,
                    file: uploadedFile,
                });
            } else {
                // For large files, use upload session
                const session = await graphService.createUploadSession(
                    accessToken,
                    driveId,
                    folderId,
                    file.originalname
                );

                // In production, you'd want to handle the chunked upload
                // For now, we'll return the session info
                res.json({
                    success: true,
                    uploadSession: session,
                    message: 'Large file upload session created',
                });
            }

        } catch (error) {
            console.error('Upload file error:', error);
            res.status(500).json({
                error: 'Failed to upload file',
                message: error.message,
            });
        }
    }

    /**
     * Create folder
     */
    async createFolder(req, res) {
        try {
            const { userId } = req.user;
            const { driveId, parentId } = req.params;
            const { name } = req.body;

            if (!name) {
                return res.status(400).json({ error: 'Folder name is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            const folder = await graphService.createFolder(
                accessToken,
                driveId,
                parentId,
                name
            );

            // Emit file operation event
            req.io.to(`files:${userId}`).emit('fileUpdate', {
                operation: 'created',
                folder,
                user: req.user.email,
                timestamp: new Date(),
            });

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
     * Move file or folder
     */
    async moveItem(req, res) {
        try {
            const { userId } = req.user;
            const { driveId, itemId } = req.params;
            const { destinationId, newName } = req.body;

            const accessToken = await authController.getValidAccessToken(userId);

            const movedItem = await graphService.moveItem(
                accessToken,
                driveId,
                itemId,
                destinationId,
                newName
            );

            // Emit file operation event
            req.io.to(`files:${userId}`).emit('fileUpdate', {
                operation: 'moved',
                item: movedItem,
                user: req.user.email,
                timestamp: new Date(),
            });

            res.json({
                success: true,
                item: movedItem,
            });

        } catch (error) {
            console.error('Move item error:', error);
            res.status(500).json({
                error: 'Failed to move item',
                message: error.message,
            });
        }
    }

    /**
     * Copy file or folder
     */
    async copyItem(req, res) {
        try {
            const { userId } = req.user;
            const { driveId, itemId } = req.params;
            const { destinationId, name } = req.body;

            const accessToken = await authController.getValidAccessToken(userId);

            // Copy operation is async in Graph API
            const operationUrl = await graphService.copyItem(
                accessToken,
                driveId,
                itemId,
                destinationId,
                name
            );

            res.json({
                success: true,
                operationUrl,
                message: 'Copy operation started',
            });

        } catch (error) {
            console.error('Copy item error:', error);
            res.status(500).json({
                error: 'Failed to copy item',
                message: error.message,
            });
        }
    }

    /**
     * Rename file or folder
     */
    async renameItem(req, res) {
        try {
            const { userId } = req.user;
            const { driveId, itemId } = req.params;
            const { name } = req.body;

            if (!name) {
                return res.status(400).json({ error: 'New name is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            const renamedItem = await graphService.updateItem(
                accessToken,
                driveId,
                itemId,
                { name }
            );

            // Clear cache
            await redisClient.client.del(`file:${userId}:${itemId}`);

            // Emit file operation event
            req.io.to(`files:${userId}`).emit('fileUpdate', {
                operation: 'renamed',
                item: renamedItem,
                user: req.user.email,
                timestamp: new Date(),
            });

            res.json({
                success: true,
                item: renamedItem,
            });

        } catch (error) {
            console.error('Rename item error:', error);
            res.status(500).json({
                error: 'Failed to rename item',
                message: error.message,
            });
        }
    }

    /**
     * Delete file or folder
     */
    async deleteItem(req, res) {
        try {
            const { userId } = req.user;
            const { driveId, itemId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            await graphService.deleteItem(accessToken, driveId, itemId);

            // Clear cache
            await redisClient.client.del(`file:${userId}:${itemId}`);

            // Emit file operation event
            req.io.to(`files:${userId}`).emit('fileUpdate', {
                operation: 'deleted',
                itemId,
                user: req.user.email,
                timestamp: new Date(),
            });

            res.json({
                success: true,
                message: 'Item deleted successfully',
            });

        } catch (error) {
            console.error('Delete item error:', error);
            res.status(500).json({
                error: 'Failed to delete item',
                message: error.message,
            });
        }
    }

    /**
     * Share file or folder
     */
    async shareItem(req, res) {
        try {
            const { userId } = req.user;
            const { driveId, itemId } = req.params;
            const { type, scope, recipients, message, requireSignIn, expirationDateTime } = req.body;

            const accessToken = await authController.getValidAccessToken(userId);

            const shareLink = await graphService.createShareLink(
                accessToken,
                driveId,
                itemId,
                {
                    type: type || 'view', // view, edit, embed
                    scope: scope || 'anonymous', // anonymous, organization, users
                    recipients,
                    message,
                    requireSignIn,
                    expirationDateTime,
                }
            );

            res.json({
                success: true,
                shareLink,
            });

        } catch (error) {
            console.error('Share item error:', error);
            res.status(500).json({
                error: 'Failed to share item',
                message: error.message,
            });
        }
    }

    /**
     * Search files
     */
    async searchFiles(req, res) {
        try {
            const { userId } = req.user;
            const { query, driveId, $top = 25 } = req.query;

            if (!query) {
                return res.status(400).json({ error: 'Search query is required' });
            }

            const accessToken = await authController.getValidAccessToken(userId);

            const results = await graphService.searchDriveItems(
                accessToken,
                query,
                driveId,
                { $top }
            );

            res.json({
                results: results.value || results,
                query,
                count: results.value?.length || results.length,
            });

        } catch (error) {
            console.error('Search files error:', error);
            res.status(500).json({
                error: 'Failed to search files',
                message: error.message,
            });
        }
    }

    /**
     * Get file thumbnails
     */
    async getThumbnails(req, res) {
        try {
            const { userId } = req.user;
            const { driveId, itemId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            const thumbnails = await graphService.getThumbnails(accessToken, driveId, itemId);

            res.json({
                thumbnails,
            });

        } catch (error) {
            console.error('Get thumbnails error:', error);
            res.status(500).json({
                error: 'Failed to get thumbnails',
                message: error.message,
            });
        }
    }

    /**
     * Get Office 365 editor URL for a file
     */
    async getEditorUrl(req, res) {
        try {
            const { userId } = req.user;
            const { driveId, fileId } = req.params;
            const accessToken = await authController.getValidAccessToken(userId);

            // Get file details
            const file = await graphService.getDriveItem(accessToken, driveId, fileId);

            if (!file.file) {
                return res.status(400).json({ error: 'Item is not a file' });
            }

            // Return web URL for editing
            res.json({
                editorUrl: file.webUrl,
                fileName: file.name,
                mimeType: file.file.mimeType,
            });

        } catch (error) {
            console.error('Get editor URL error:', error);
            res.status(500).json({
                error: 'Failed to get editor URL',
                message: error.message,
            });
        }
    }
}

// Export instance and upload middleware
const controller = new FilesController();
export default controller;
export { upload };