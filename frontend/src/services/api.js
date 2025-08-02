import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/authStore';

// Create axios instance
const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '/api/m365',
    timeout: 30000,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor
api.interceptors.request.use(
    (config) => {
        // Add auth token to requests
        const token = useAuthStore.getState().token;
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // Add timestamp to prevent caching
        if (config.method === 'get') {
            config.params = {
                ...config.params,
                _t: Date.now(),
            };
        }

        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor
api.interceptors.response.use(
    (response) => {
        // Check for token health headers
        const tokenHealth = response.headers['x-token-health'];
        const tokenExpiresIn = response.headers['x-token-expires-in'];
        const tokenWarning = response.headers['x-token-warning'];

        if (tokenWarning) {
            const warningLevel = response.headers['x-token-warning-level'];
            if (warningLevel === 'critical') {
                toast.error(tokenWarning);
                // Trigger token refresh
                useAuthStore.getState().refreshToken();
            } else if (warningLevel === 'warning') {
                toast.warning(tokenWarning);
            }
        }

        return response;
    },
    async (error) => {
        const { response } = error;
        const authStore = useAuthStore.getState();

        if (!response) {
            // Network error
            toast.error('Network error. Please check your connection.');
            return Promise.reject(error);
        }

        const { status, data } = response;

        // Handle specific error codes
        switch (status) {
            case 401:
                // Unauthorized - token expired or invalid
                if (data?.error?.includes('Token expired')) {
                    // Try to refresh token
                    try {
                        await authStore.refreshToken();
                        // Retry original request
                        return api.request(error.config);
                    } catch (refreshError) {
                        // Refresh failed, logout
                        authStore.logout();
                        toast.error('Session expired. Please login again.');
                    }
                } else {
                    // Invalid token, logout
                    authStore.logout();
                    toast.error('Authentication failed. Please login again.');
                }
                break;

            case 403:
                // Forbidden - insufficient permissions
                toast.error(data?.error || 'You do not have permission to perform this action.');
                break;

            case 404:
                // Not found
                toast.error(data?.error || 'Resource not found.');
                break;

            case 429:
                // Rate limited
                toast.error('Too many requests. Please try again later.');
                break;

            case 500:
            case 502:
            case 503:
                // Server error
                toast.error('Server error. Please try again later.');
                break;

            default:
                // Other errors
                const errorMessage = data?.error?.message || data?.error || 'An error occurred';
                toast.error(errorMessage);
        }

        return Promise.reject(error);
    }
);

// Helper functions

/**
 * Set authorization header
 */
export const setAuthToken = (token) => {
    if (token) {
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
        delete api.defaults.headers.common['Authorization'];
    }
};

/**
 * Remove authorization header
 */
export const removeAuthToken = () => {
    delete api.defaults.headers.common['Authorization'];
};

/**
 * Make GET request
 */
export const get = (url, config) => api.get(url, config);

/**
 * Make POST request
 */
export const post = (url, data, config) => api.post(url, data, config);

/**
 * Make PUT request
 */
export const put = (url, data, config) => api.put(url, data, config);

/**
 * Make PATCH request
 */
export const patch = (url, data, config) => api.patch(url, data, config);

/**
 * Make DELETE request
 */
export const del = (url, config) => api.delete(url, config);

/**
 * Upload file with progress
 */
export const uploadFile = (url, formData, onProgress) => {
    return api.post(url, formData, {
        headers: {
            'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
            if (onProgress) {
                const percentCompleted = Math.round(
                    (progressEvent.loaded * 100) / progressEvent.total
                );
                onProgress(percentCompleted);
            }
        },
    });
};

/**
 * Download file
 */
export const downloadFile = async (url, filename) => {
    try {
        const response = await api.get(url, {
            responseType: 'blob',
        });

        // Create download link
        const blob = new Blob([response.data]);
        const link = document.createElement('a');
        link.href = window.URL.createObjectURL(blob);
        link.download = filename;
        link.click();

        // Cleanup
        window.URL.revokeObjectURL(link.href);
    } catch (error) {
        console.error('Download error:', error);
        throw error;
    }
};

/**
 * Create cancel token
 */
export const createCancelToken = () => {
    return axios.CancelToken.source();
};

/**
 * Check if error is cancel error
 */
export const isCancelError = (error) => {
    return axios.isCancel(error);
};

export default api;