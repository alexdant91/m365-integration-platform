import { useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { KEYBOARD_SHORTCUTS } from '@/utils/constants';

/**
 * Keyboard shortcuts hook
 */
export const useKeyboardShortcuts = (customShortcuts = {}) => {
    const navigate = useNavigate();
    const handlersRef = useRef(new Map());

    // Default handlers
    const defaultHandlers = {
        'navigate:dashboard': () => navigate('/dashboard'),
        'navigate:sharepoint': () => navigate('/sharepoint'),
        'navigate:outlook': () => navigate('/outlook'),
        'navigate:teams': () => navigate('/teams'),
        'select:all': () => document.dispatchEvent(new CustomEvent('selectAll')),
        'escape': () => document.dispatchEvent(new CustomEvent('escape')),
    };

    // Merge default and custom shortcuts
    const shortcuts = { ...KEYBOARD_SHORTCUTS, ...customShortcuts };

    useEffect(() => {
        const handleKeyDown = (event) => {
            // Build key combination string
            const keys = [];
            if (event.metaKey || event.ctrlKey) keys.push('cmd');
            if (event.altKey) keys.push('alt');
            if (event.shiftKey) keys.push('shift');

            // Add the actual key
            const key = event.key.toLowerCase();
            if (key !== 'control' && key !== 'meta' && key !== 'alt' && key !== 'shift') {
                keys.push(key);
            }

            const keyCombo = keys.join('+');

            // Check if this combination has a handler
            const shortcut = shortcuts[keyCombo];
            if (shortcut) {
                const handler = handlersRef.current.get(shortcut.action) || defaultHandlers[shortcut.action];

                if (handler) {
                    event.preventDefault();
                    handler(event);
                }
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [shortcuts, navigate]);

    /**
     * Register a custom handler
     */
    const registerHandler = useCallback((action, handler) => {
        handlersRef.current.set(action, handler);

        // Return cleanup function
        return () => {
            handlersRef.current.delete(action);
        };
    }, []);

    return {
        registerHandler,
        shortcuts,
    };
};

/**
 * Single key press hook
 */
export const useKeyPress = (targetKey, handler, options = {}) => {
    const { preventDefault = true, stopPropagation = false, disabled = false } = options;
    const handlerRef = useRef(handler);

    // Update handler ref
    useEffect(() => {
        handlerRef.current = handler;
    }, [handler]);

    useEffect(() => {
        if (disabled) return;

        const handleKeyDown = (event) => {
            if (event.key === targetKey) {
                if (preventDefault) event.preventDefault();
                if (stopPropagation) event.stopPropagation();

                if (handlerRef.current) {
                    handlerRef.current(event);
                }
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [targetKey, preventDefault, stopPropagation, disabled]);
};

/**
 * Escape key handler
 */
export const useEscapeKey = (handler, options = {}) => {
    useKeyPress('Escape', handler, options);
};

/**
 * Enter key handler
 */
export const useEnterKey = (handler, options = {}) => {
    useKeyPress('Enter', handler, options);
};