import { useState, useEffect, useCallback } from 'react';

/**
 * Local storage hook with sync across tabs
 */
export const useLocalStorage = (key, initialValue) => {
    // Get initial value from localStorage or use provided initial value
    const readValue = useCallback(() => {
        if (typeof window === 'undefined') {
            return initialValue;
        }

        try {
            const item = window.localStorage.getItem(key);
            return item ? JSON.parse(item) : initialValue;
        } catch (error) {
            console.warn(`Error reading localStorage key "${key}":`, error);
            return initialValue;
        }
    }, [initialValue, key]);

    const [storedValue, setStoredValue] = useState(readValue);

    // Return a wrapped version of useState's setter function that persists to localStorage
    const setValue = useCallback((value) => {
        if (typeof window === 'undefined') {
            console.warn(`Tried setting localStorage key "${key}" even though environment is not a browser`);
        }

        try {
            // Allow value to be a function so we have the same API as useState
            const newValue = value instanceof Function ? value(storedValue) : value;

            // Save to local storage
            window.localStorage.setItem(key, JSON.stringify(newValue));

            // Save state
            setStoredValue(newValue);

            // Dispatch a custom event so other tabs/windows can sync
            window.dispatchEvent(new CustomEvent('local-storage', { detail: { key, newValue } }));
        } catch (error) {
            console.warn(`Error setting localStorage key "${key}":`, error);
        }
    }, [key, storedValue]);

    // Listen for changes in other tabs/windows
    useEffect(() => {
        const handleStorageChange = (e) => {
            if (e.key === key && e.newValue !== null) {
                try {
                    setStoredValue(JSON.parse(e.newValue));
                } catch (error) {
                    console.warn(`Error parsing localStorage value for key "${key}":`, error);
                }
            }
        };

        const handleCustomEvent = (e) => {
            if (e.detail.key === key) {
                setStoredValue(e.detail.newValue);
            }
        };

        // Listen to storage events from other tabs
        window.addEventListener('storage', handleStorageChange);

        // Listen to custom events from the same tab
        window.addEventListener('local-storage', handleCustomEvent);

        return () => {
            window.removeEventListener('storage', handleStorageChange);
            window.removeEventListener('local-storage', handleCustomEvent);
        };
    }, [key]);

    return [storedValue, setValue];
};

/**
 * Session storage hook
 */
export const useSessionStorage = (key, initialValue) => {
    // Get initial value from sessionStorage or use provided initial value
    const readValue = useCallback(() => {
        if (typeof window === 'undefined') {
            return initialValue;
        }

        try {
            const item = window.sessionStorage.getItem(key);
            return item ? JSON.parse(item) : initialValue;
        } catch (error) {
            console.warn(`Error reading sessionStorage key "${key}":`, error);
            return initialValue;
        }
    }, [initialValue, key]);

    const [storedValue, setStoredValue] = useState(readValue);

    // Return a wrapped version of useState's setter function that persists to sessionStorage
    const setValue = useCallback((value) => {
        if (typeof window === 'undefined') {
            console.warn(`Tried setting sessionStorage key "${key}" even though environment is not a browser`);
        }

        try {
            // Allow value to be a function so we have the same API as useState
            const newValue = value instanceof Function ? value(storedValue) : value;

            // Save to session storage
            window.sessionStorage.setItem(key, JSON.stringify(newValue));

            // Save state
            setStoredValue(newValue);
        } catch (error) {
            console.warn(`Error setting sessionStorage key "${key}":`, error);
        }
    }, [key, storedValue]);

    return [storedValue, setValue];
};