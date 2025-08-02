import { io } from 'socket.io-client';
import { useAuthStore } from '@/store/authStore';

/**
 * Socket.IO service for real-time communication
 */
class SocketService {
    constructor() {
        this.socket = null;
        this.listeners = new Map();
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
    }

    /**
     * Connect to socket server
     */
    connect() {
        const token = useAuthStore.getState().token;

        if (!token) {
            console.error('No auth token available for socket connection');
            return;
        }

        if (this.socket?.connected) {
            console.log('Socket already connected');
            return;
        }

        const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

        this.socket = io(socketUrl, {
            auth: {
                token,
            },
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: this.maxReconnectAttempts,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
        });

        this.setupEventHandlers();
    }

    /**
     * Setup socket event handlers
     */
    setupEventHandlers() {
        // Connection events
        this.socket.on('connect', () => {
            console.log('Socket connected:', this.socket.id);
            this.reconnectAttempts = 0;
            this.emit('socket:connected');
        });

        this.socket.on('disconnect', (reason) => {
            console.log('Socket disconnected:', reason);
            this.emit('socket:disconnected', reason);
        });

        this.socket.on('connect_error', (error) => {
            console.error('Socket connection error:', error.message);
            this.reconnectAttempts++;

            if (this.reconnectAttempts >= this.maxReconnectAttempts) {
                console.error('Max reconnection attempts reached');
                this.disconnect();
            }
        });

        // Authentication events
        this.socket.on('authenticated', () => {
            console.log('Socket authenticated');
            this.emit('socket:authenticated');
        });

        this.socket.on('unauthorized', (error) => {
            console.error('Socket unauthorized:', error);
            this.emit('socket:unauthorized', error);
            this.disconnect();
        });

        // Real-time update events
        this.socket.on('mailUpdate', (data) => {
            this.emit('mail:update', data);
        });

        this.socket.on('fileUpdate', (data) => {
            this.emit('file:update', data);
        });

        this.socket.on('teamsUpdate', (data) => {
            this.emit('teams:update', data);
        });

        this.socket.on('presenceUpdate', (data) => {
            this.emit('presence:update', data);
        });

        this.socket.on('newMessage', (data) => {
            this.emit('message:new', data);
        });

        this.socket.on('messageUpdated', (data) => {
            this.emit('message:updated', data);
        });

        this.socket.on('messageDeleted', (data) => {
            this.emit('message:deleted', data);
        });

        // Subscription events
        this.socket.on('subscribed', (data) => {
            this.emit('subscription:created', data);
        });

        this.socket.on('unsubscribed', (data) => {
            this.emit('subscription:removed', data);
        });
    }

    /**
     * Disconnect from socket server
     */
    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
    }

    /**
     * Subscribe to a resource
     */
    subscribe(resource, resourceId = null) {
        if (!this.socket?.connected) {
            console.error('Socket not connected');
            return;
        }

        this.socket.emit('subscribe', { resource, resourceId });
    }

    /**
     * Unsubscribe from a resource
     */
    unsubscribe(resource, resourceId = null) {
        if (!this.socket?.connected) {
            console.error('Socket not connected');
            return;
        }

        this.socket.emit('unsubscribe', { resource, resourceId });
    }

    /**
     * Send a message
     */
    sendMessage(type, to, message) {
        if (!this.socket?.connected) {
            console.error('Socket not connected');
            return;
        }

        this.socket.emit('sendMessage', { type, to, message });
    }

    /**
     * Update presence
     */
    updatePresence(status) {
        if (!this.socket?.connected) {
            console.error('Socket not connected');
            return;
        }

        this.socket.emit('updatePresence', status);
    }

    /**
     * Emit file operation
     */
    emitFileOperation(operation, fileId, fileName) {
        if (!this.socket?.connected) {
            console.error('Socket not connected');
            return;
        }

        this.socket.emit('fileOperation', { operation, fileId, fileName });
    }

    /**
     * Add event listener
     */
    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set());
        }
        this.listeners.get(event).add(callback);

        // Return unsubscribe function
        return () => {
            const callbacks = this.listeners.get(event);
            if (callbacks) {
                callbacks.delete(callback);
            }
        };
    }

    /**
     * Remove event listener
     */
    off(event, callback) {
        const callbacks = this.listeners.get(event);
        if (callbacks) {
            callbacks.delete(callback);
        }
    }

    /**
     * Emit event to listeners
     */
    emit(event, data) {
        const callbacks = this.listeners.get(event);
        if (callbacks) {
            callbacks.forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`Error in socket event listener for ${event}:`, error);
                }
            });
        }
    }

    /**
     * Get connection status
     */
    isConnected() {
        return this.socket?.connected || false;
    }

    /**
     * Get socket ID
     */
    getSocketId() {
        return this.socket?.id || null;
    }
}

// Export singleton instance
export default new SocketService();