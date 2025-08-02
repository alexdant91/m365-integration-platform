import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import redisClient from './redis.js';

/**
 * Socket.IO configuration and setup
 */
export const configureSocketIO = (httpServer) => {
    const io = new Server(httpServer, {
        cors: {
            origin: process.env.FRONTEND_URL || 'http://localhost:5173',
            methods: ['GET', 'POST'],
            credentials: true,
        },
        transports: ['websocket', 'polling'],
    });

    // Authentication middleware
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token;

            if (!token) {
                return next(new Error('Authentication token required'));
            }

            // Verify JWT token
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // Get user data from Redis or database
            const userTokens = await redisClient.getUserTokens(decoded.userId);

            if (!userTokens) {
                return next(new Error('Invalid session'));
            }

            // Attach user data to socket
            socket.userId = decoded.userId;
            socket.userEmail = decoded.email;
            socket.tokens = userTokens;

            next();
        } catch (error) {
            console.error('Socket authentication error:', error);
            next(new Error('Authentication failed'));
        }
    });

    // Connection handler
    io.on('connection', (socket) => {
        console.log(`User connected: ${socket.userId}`);

        // Join user-specific room
        socket.join(`user:${socket.userId}`);

        // Handle subscription to specific resources
        socket.on('subscribe', async (data) => {
            const { resource, resourceId } = data;

            switch (resource) {
                case 'mail':
                    socket.join(`mail:${socket.userId}`);
                    break;
                case 'teams':
                    socket.join(`teams:${socket.userId}`);
                    if (resourceId) {
                        socket.join(`team:${resourceId}`);
                    }
                    break;
                case 'channel':
                    if (resourceId) {
                        socket.join(`channel:${resourceId}`);
                    }
                    break;
                case 'chat':
                    if (resourceId) {
                        socket.join(`chat:${resourceId}`);
                    }
                    break;
                case 'files':
                    socket.join(`files:${socket.userId}`);
                    break;
            }

            socket.emit('subscribed', { resource, resourceId });
        });

        // Handle unsubscription
        socket.on('unsubscribe', (data) => {
            const { resource, resourceId } = data;

            switch (resource) {
                case 'mail':
                    socket.leave(`mail:${socket.userId}`);
                    break;
                case 'teams':
                    socket.leave(`teams:${socket.userId}`);
                    if (resourceId) {
                        socket.leave(`team:${resourceId}`);
                    }
                    break;
                case 'channel':
                    if (resourceId) {
                        socket.leave(`channel:${resourceId}`);
                    }
                    break;
                case 'chat':
                    if (resourceId) {
                        socket.leave(`chat:${resourceId}`);
                    }
                    break;
                case 'files':
                    socket.leave(`files:${socket.userId}`);
                    break;
            }

            socket.emit('unsubscribed', { resource, resourceId });
        });

        // Handle real-time message sending
        socket.on('sendMessage', async (data) => {
            const { type, to, message } = data;

            // Emit to specific rooms based on message type
            switch (type) {
                case 'channel':
                    io.to(`channel:${to}`).emit('newMessage', {
                        type,
                        channelId: to,
                        message,
                        sender: socket.userEmail,
                        timestamp: new Date(),
                    });
                    break;
                case 'chat':
                    io.to(`chat:${to}`).emit('newMessage', {
                        type,
                        chatId: to,
                        message,
                        sender: socket.userEmail,
                        timestamp: new Date(),
                    });
                    break;
            }
        });

        // Handle file operations notifications
        socket.on('fileOperation', (data) => {
            const { operation, fileId, fileName } = data;

            // Notify other users in the same file room
            socket.to(`files:${socket.userId}`).emit('fileUpdate', {
                operation,
                fileId,
                fileName,
                user: socket.userEmail,
                timestamp: new Date(),
            });
        });

        // Handle presence updates
        socket.on('updatePresence', (status) => {
            socket.broadcast.emit('presenceUpdate', {
                userId: socket.userId,
                email: socket.userEmail,
                status,
                timestamp: new Date(),
            });
        });

        // Handle disconnection
        socket.on('disconnect', () => {
            console.log(`User disconnected: ${socket.userId}`);

            // Notify others about offline status
            socket.broadcast.emit('presenceUpdate', {
                userId: socket.userId,
                email: socket.userEmail,
                status: 'offline',
                timestamp: new Date(),
            });
        });

        // Error handling
        socket.on('error', (error) => {
            console.error(`Socket error for user ${socket.userId}:`, error);
        });
    });

    // Redis subscription for cross-server communication
    setupRedisSubscriptions(io);

    return io;
};

/**
 * Setup Redis subscriptions for cross-server communication
 */
const setupRedisSubscriptions = (io) => {
    // Subscribe to notification channels
    const channels = ['mail-notifications', 'file-notifications', 'teams-notifications'];

    channels.forEach(channel => {
        redisClient.subscribe(channel, (message) => {
            const { userId, type, data } = message;

            // Emit to specific user room
            io.to(`user:${userId}`).emit(type, data);
        });
    });
};

/**
 * Emit event to specific user
 */
export const emitToUser = (io, userId, event, data) => {
    io.to(`user:${userId}`).emit(event, data);
};

/**
 * Emit event to specific room
 */
export const emitToRoom = (io, room, event, data) => {
    io.to(room).emit(event, data);
};

/**
 * Broadcast event to all connected users except sender
 */
export const broadcastEvent = (io, socketId, event, data) => {
    io.except(socketId).emit(event, data);
};

export default configureSocketIO;