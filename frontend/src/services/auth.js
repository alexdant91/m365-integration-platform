import { get, post, setAuthToken, removeAuthToken } from './api';

/**
 * Authentication service
 */
class AuthService {
    /**
     * Get login URL
     */
    async getLoginUrl() {
        const response = await get('/auth/login');
        return response.data;
    }

    /**
     * Handle OAuth callback
     */
    async handleCallback(token) {
        if (token) {
            // Set token in API client
            setAuthToken(token);

            // Get user profile
            const response = await get('/auth/profile');
            return {
                token,
                user: response.data.user,
                permissions: response.data.permissions,
            };
        }
        throw new Error('No token received');
    }

    /**
     * Get current user profile
     */
    async getProfile() {
        const response = await get('/auth/profile');
        return response.data;
    }

    /**
     * Refresh access token
     */
    async refreshToken() {
        const response = await post('/auth/refresh');
        return response.data;
    }

    /**
     * Logout user
     */
    async logout() {
        try {
            const response = await post('/auth/logout');
            return response.data;
        } finally {
            // Always remove token
            removeAuthToken();
        }
    }

    /**
     * Update user preferences
     */
    async updatePreferences(preferences) {
        const response = await put('/auth/preferences', { preferences });
        return response.data;
    }

    /**
     * Check if user has required scopes
     */
    hasScopes(requiredScopes, userScopes) {
        if (!requiredScopes || requiredScopes.length === 0) {
            return true;
        }

        if (!userScopes || userScopes.length === 0) {
            return false;
        }

        return requiredScopes.every(scope => userScopes.includes(scope));
    }

    /**
     * Get Microsoft login URL
     */
    getMicrosoftLoginUrl() {
        // Direct link to backend login endpoint
        return `${import.meta.env.VITE_API_URL}/auth/login`;
    }

    /**
     * Store auth data in local storage
     */
    storeAuthData(token, user) {
        localStorage.setItem('m365_token', token);
        localStorage.setItem('m365_user', JSON.stringify(user));
    }

    /**
     * Get stored auth data
     */
    getStoredAuthData() {
        const token = localStorage.getItem('m365_token');
        const userStr = localStorage.getItem('m365_user');

        if (token && userStr) {
            try {
                const user = JSON.parse(userStr);
                return { token, user };
            } catch (error) {
                console.error('Error parsing stored user data:', error);
                this.clearStoredAuthData();
            }
        }

        return null;
    }

    /**
     * Clear stored auth data
     */
    clearStoredAuthData() {
        localStorage.removeItem('m365_token');
        localStorage.removeItem('m365_user');
    }

    /**
     * Check if token is expired
     */
    isTokenExpired(token) {
        if (!token) return true;

        try {
            // Decode JWT token
            const payload = JSON.parse(atob(token.split('.')[1]));
            const exp = payload.exp * 1000; // Convert to milliseconds

            // Check if expired (with 5 minute buffer)
            return Date.now() >= exp - (5 * 60 * 1000);
        } catch (error) {
            console.error('Error checking token expiration:', error);
            return true;
        }
    }
}

export default new AuthService();