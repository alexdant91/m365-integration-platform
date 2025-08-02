import { useEffect, useRef } from 'react';

/**
 * Click outside hook
 */
export const useClickOutside = (handler, mouseEvent = 'mousedown') => {
    const ref = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (ref.current && !ref.current.contains(event.target)) {
                handler(event);
            }
        };

        document.addEventListener(mouseEvent, handleClickOutside);
        return () => {
            document.removeEventListener(mouseEvent, handleClickOutside);
        };
    }, [handler, mouseEvent]);

    return ref;
};

/**
 * Multiple refs click outside hook
 */
export const useClickOutsideMultiple = (refs, handler, mouseEvent = 'mousedown') => {
    useEffect(() => {
        const handleClickOutside = (event) => {
            const isOutside = refs.every(ref =>
                ref.current && !ref.current.contains(event.target)
            );

            if (isOutside) {
                handler(event);
            }
        };

        document.addEventListener(mouseEvent, handleClickOutside);
        return () => {
            document.removeEventListener(mouseEvent, handleClickOutside);
        };
    }, [refs, handler, mouseEvent]);
};

/**
 * Hover outside hook
 */
export const useHoverOutside = (handler) => {
    const ref = useRef(null);
    const isHovering = useRef(false);

    useEffect(() => {
        const handleMouseEnter = () => {
            isHovering.current = true;
        };

        const handleMouseLeave = () => {
            isHovering.current = false;
            handler();
        };

        const node = ref.current;
        if (node) {
            node.addEventListener('mouseenter', handleMouseEnter);
            node.addEventListener('mouseleave', handleMouseLeave);

            return () => {
                node.removeEventListener('mouseenter', handleMouseEnter);
                node.removeEventListener('mouseleave', handleMouseLeave);
            };
        }
    }, [handler]);

    return ref;
};