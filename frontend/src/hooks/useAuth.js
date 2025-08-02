import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import authService from '@/services/auth';

/**
 * Authentication hook
 */
export const useAuth = () => {
    const navigate = useNavigate();
    const {
        isAuthenticated,
        isLoading,
        token,
        user,
        permissions,
        preferences,
        setAuth,
        logout: storeLogout,
        hasPermissions,
        getPreference,
        setPreference,
    } = useAuthStore();

    /**
     * Initiate login
     */
    const login = useCallback(() => {
        window.location.href = authService.getMicrosoftLoginUrl();
    }, []);

    /**
     * Logout
     */
    const logout = useCallback(async () => {
        await storeLogout();
    }, [storeLogout]);

    /**
     * Check if user has specific permission
     */
    const hasPermission = useCallback((permission) => {
        return hasPermissions([permission]);
    }, [hasPermissions]);

    /**
     * Check if user has all permissions
     */
    const hasAllPermissions = useCallback((permissions) => {
        return hasPermissions(permissions);
    }, [hasPermissions]);

    /**
     * Check if user has any of the permissions
     */
    const hasAnyPermission = useCallback((permissions) => {
        if (!permissions || permissions.length === 0) return true;
        return permissions.some(permission => hasPermissions([permission]));
    }, [hasPermissions]);

    /**
     * Navigate with authentication check
     */
    const navigateSecure = useCallback((path, requiredPermissions = []) => {
        if (!isAuthenticated) {
            navigate('/login');
            return;
        }

        if (requiredPermissions.length > 0 && !hasPermissions(requiredPermissions)) {
            navigate('/dashboard');
            return;
        }

        navigate(path);
    }, [isAuthenticated, hasPermissions, navigate]);

    return {
        // State
        isAuthenticated,
        isLoading,
        token,
        user,
        permissions,
        preferences,

        // Actions
        login,
        logout,

        // Permission checks
        hasPermission,
        hasAllPermissions,
        hasAnyPermission,

        // Preferences
        getPreference,
        setPreference,

        // Navigation
        navigateSecure,
    };
};