import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Debounce hook for values
 */
export const useDebounce = (value, delay = 500) => {
    const [debouncedValue, setDebouncedValue] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        return () => {
            clearTimeout(timer);
        };
    }, [value, delay]);

    return debouncedValue;
};

/**
 * Debounce hook for callbacks
 */
export const useDebouncedCallback = (callback, delay = 500, deps = []) => {
    const timeoutRef = useRef(null);
    const callbackRef = useRef(callback);

    // Update callback ref when it changes
    useEffect(() => {
        callbackRef.current = callback;
    }, [callback]);

    const debouncedCallback = useCallback((...args) => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
        }

        timeoutRef.current = setTimeout(() => {
            callbackRef.current(...args);
        }, delay);
    }, [delay, ...deps]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, []);

    return debouncedCallback;
};

/**
 * Throttle hook for callbacks
 */
export const useThrottle = (callback, delay = 500, deps = []) => {
    const lastRanRef = useRef(0);
    const timeoutRef = useRef(null);
    const callbackRef = useRef(callback);

    // Update callback ref when it changes
    useEffect(() => {
        callbackRef.current = callback;
    }, [callback]);

    const throttledCallback = useCallback((...args) => {
        const now = Date.now();
        const timeSinceLastRun = now - lastRanRef.current;

        if (timeSinceLastRun >= delay) {
            lastRanRef.current = now;
            callbackRef.current(...args);
        } else {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }

            timeoutRef.current = setTimeout(() => {
                lastRanRef.current = Date.now();
                callbackRef.current(...args);
            }, delay - timeSinceLastRun);
        }
    }, [delay, ...deps]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, []);

    return throttledCallback;
};