import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import authService from '@/services/auth';
import socketService from '@/services/socket';
import { setAuthToken, removeAuthToken } from '@/services/api';
import toast from 'react-hot-toast';

/**
 * Authentication store
 */
export const useAuthStore = create(
    devtools(
        persist(
            (set, get) => ({
                // State
                isAuthenticated: false,
                isLoading: true,
                token: null,
                user: null,
                permissions: [],
                preferences: {},

                // Actions
                /**
                 * Set authentication data
                 */
                setAuth: (token, user, permissions = []) => {
                    setAuthToken(token);
                    socketService.connect();

                    set({
                        isAuthenticated: true,
                        isLoading: false,
                        token,
                        user,
                        permissions,
                        preferences: user.preferences || {},
                    });
                },

                /**
                 * Check authentication status
                 */
                checkAuth: async () => {
                    set({ isLoading: true });

                    try {
                        // Check for stored auth data
                        const storedData = authService.getStoredAuthData();

                        if (storedData?.token) {
                            // Check if token is expired
                            if (authService.isTokenExpired(storedData.token)) {
                                // Try to refresh
                                await get().refreshToken();
                            } else {
                                // Validate token with backend
                                setAuthToken(storedData.token);
                                const { user, permissions } = await authService.getProfile();

                                get().setAuth(storedData.token, user, permissions);
                            }
                        } else {
                            set({ isAuthenticated: false, isLoading: false });
                        }
                    } catch (error) {
                        console.error('Auth check failed:', error);
                        get().logout();
                    }
                },

                /**
                 * Handle OAuth callback
                 */
                handleCallback: async (token) => {
                    set({ isLoading: true });

                    try {
                        const { user, permissions } = await authService.handleCallback(token);
                        authService.storeAuthData(token, user);
                        get().setAuth(token, user, permissions);

                        toast.success(`Welcome back, ${user.displayName}!`);
                        return true;
                    } catch (error) {
                        console.error('Callback handling failed:', error);
                        toast.error('Authentication failed');
                        set({ isAuthenticated: false, isLoading: false });
                        return false;
                    }
                },

                /**
                 * Refresh token
                 */
                refreshToken: async () => {
                    try {
                        const response = await authService.refreshToken();

                        if (response.success) {
                            toast.success('Session refreshed');
                            return true;
                        }

                        throw new Error('Refresh failed');
                    } catch (error) {
                        console.error('Token refresh failed:', error);
                        get().logout();
                        return false;
                    }
                },

                /**
                 * Logout
                 */
                logout: async () => {
                    try {
                        const response = await authService.logout();

                        // Clear local data
                        authService.clearStoredAuthData();
                        removeAuthToken();
                        socketService.disconnect();

                        set({
                            isAuthenticated: false,
                            isLoading: false,
                            token: null,
                            user: null,
                            permissions: [],
                            preferences: {},
                        });

                        // Redirect to Microsoft logout if URL provided
                        if (response?.logoutUrl) {
                            window.location.href = response.logoutUrl;
                        } else {
                            window.location.href = '/login';
                        }
                    } catch (error) {
                        console.error('Logout failed:', error);

                        // Force logout anyway
                        authService.clearStoredAuthData();
                        removeAuthToken();
                        socketService.disconnect();

                        set({
                            isAuthenticated: false,
                            isLoading: false,
                            token: null,
                            user: null,
                            permissions: [],
                            preferences: {},
                        });

                        window.location.href = '/login';
                    }
                },

                /**
                 * Update user preferences
                 */
                updatePreferences: async (preferences) => {
                    try {
                        const response = await authService.updatePreferences(preferences);

                        set((state) => ({
                            preferences: response.preferences,
                            user: {
                                ...state.user,
                                preferences: response.preferences,
                            },
                        }));

                        toast.success('Preferences updated');
                        return true;
                    } catch (error) {
                        console.error('Update preferences failed:', error);
                        toast.error('Failed to update preferences');
                        return false;
                    }
                },

                /**
                 * Check if user has required permissions
                 */
                hasPermissions: (requiredScopes) => {
                    const { permissions } = get();
                    return authService.hasScopes(requiredScopes, permissions);
                },

                /**
                 * Get preference value
                 */
                getPreference: (key, defaultValue = null) => {
                    const { preferences } = get();
                    return preferences[key] || defaultValue;
                },

                /**
                 * Update single preference
                 */
                setPreference: async (key, value) => {
                    const { preferences } = get();
                    return get().updatePreferences({
                        ...preferences,
                        [key]: value,
                    });
                },

                /**
                 * Clear store
                 */
                clear: () => {
                    set({
                        isAuthenticated: false,
                        isLoading: false,
                        token: null,
                        user: null,
                        permissions: [],
                        preferences: {},
                    });
                },
            }),
            {
                name: 'm365-auth',
                partialize: (state) => ({
                    token: state.token,
                    user: state.user,
                    permissions: state.permissions,
                    preferences: state.preferences,
                }),
            }
        ),
        {
            name: 'AuthStore',
        }
    )
);