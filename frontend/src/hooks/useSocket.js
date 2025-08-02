import { useEffect, useCallback, useRef } from 'react';
import { useAuthStore } from '@/store/authStore';
import socketService from '@/services/socket';
import toast from 'react-hot-toast';

/**
 * Socket connection hook
 */
export const useSocketConnection = () => {
    const { isAuthenticated, token } = useAuthStore();
    const reconnectTimeoutRef = useRef(null);

    useEffect(() => {
        if (isAuthenticated && token) {
            // Connect to socket
            socketService.connect();

            // Setup listeners
            const unsubscribers = [
                socketService.on('socket:connected', () => {
                    console.log('Socket connected');
                }),

                socketService.on('socket:disconnected', (reason) => {
                    console.log('Socket disconnected:', reason);

                    // Auto reconnect after 5 seconds
                    if (isAuthenticated) {
                        reconnectTimeoutRef.current = setTimeout(() => {
                            socketService.connect();
                        }, 5000);
                    }
                }),

                socketService.on('socket:unauthorized', () => {
                    toast.error('Socket authentication failed');
                }),
            ];

            // Cleanup
            return () => {
                unsubscribers.forEach(unsub => unsub());
                if (reconnectTimeoutRef.current) {
                    clearTimeout(reconnectTimeoutRef.current);
                }
                socketService.disconnect();
            };
        }
    }, [isAuthenticated, token]);

    return {
        isConnected: socketService.isConnected(),
        socketId: socketService.getSocketId(),
    };
};

/**
 * Socket event listener hook
 */
export const useSocketEvent = (event, handler) => {
    const handlerRef = useRef(handler);

    // Update handler ref
    useEffect(() => {
        handlerRef.current = handler;
    }, [handler]);

    useEffect(() => {
        // Create stable handler
        const stableHandler = (...args) => {
            if (handlerRef.current) {
                handlerRef.current(...args);
            }
        };

        // Subscribe to event
        const unsubscribe = socketService.on(event, stableHandler);

        // Cleanup
        return unsubscribe;
    }, [event]);
};

/**
 * Socket subscription hook
 */
export const useSocketSubscription = (resource, resourceId = null) => {
    useEffect(() => {
        if (!resource) return;

        // Subscribe
        socketService.subscribe(resource, resourceId);

        // Unsubscribe on cleanup
        return () => {
            socketService.unsubscribe(resource, resourceId);
        };
    }, [resource, resourceId]);
};

/**
 * Real-time notifications hook
 */
export const useRealtimeNotifications = () => {
    // Mail updates
    useSocketEvent('mail:update', (data) => {
        const { changeType, subject } = data;
        if (changeType === 'created') {
            toast.success(`New email: ${subject}`);
        }
    });

    // File updates
    useSocketEvent('file:update', (data) => {
        const { operation, file, user } = data;
        if (user !== useAuthStore.getState().user?.email) {
            toast.info(`${user} ${operation} file: ${file.name}`);
        }
    });

    // Teams updates
    useSocketEvent('teams:update', (data) => {
        const { changeType, teamId } = data;
        console.log('Teams update:', changeType, teamId);
    });

    // Presence updates
    useSocketEvent('presence:update', (data) => {
        const { email, status } = data;
        console.log('Presence update:', email, status);
    });
};

/**
 * Socket emitter hook
 */
export const useSocketEmit = () => {
    const sendMessage = useCallback((type, to, message) => {
        socketService.sendMessage(type, to, message);
    }, []);

    const updatePresence = useCallback((status) => {
        socketService.updatePresence(status);
    }, []);

    const emitFileOperation = useCallback((operation, fileId, fileName) => {
        socketService.emitFileOperation(operation, fileId, fileName);
    }, []);

    return {
        sendMessage,
        updatePresence,
        emitFileOperation,
    };
};