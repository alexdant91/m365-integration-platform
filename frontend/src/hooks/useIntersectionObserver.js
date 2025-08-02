import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Intersection Observer hook
 */
export const useIntersectionObserver = (options = {}) => {
    const [entry, setEntry] = useState(null);
    const [isIntersecting, setIsIntersecting] = useState(false);
    const observerRef = useRef(null);
    const elementRef = useRef(null);

    const {
        threshold = 0,
        root = null,
        rootMargin = '0px',
        freezeOnceVisible = false,
    } = options;

    const frozen = useRef(false);

    const updateEntry = useCallback(([entry]) => {
        setEntry(entry);
        setIsIntersecting(entry.isIntersecting);

        if (entry.isIntersecting && freezeOnceVisible) {
            frozen.current = true;
            observerRef.current?.disconnect();
        }
    }, [freezeOnceVisible]);

    useEffect(() => {
        const node = elementRef.current;
        const hasIOSupport = !!window.IntersectionObserver;

        if (!hasIOSupport || frozen.current || !node) return;

        const observerParams = { threshold, root, rootMargin };
        observerRef.current = new IntersectionObserver(updateEntry, observerParams);

        observerRef.current.observe(node);

        return () => {
            observerRef.current?.disconnect();
        };
    }, [threshold, root, rootMargin, updateEntry]);

    return { ref: elementRef, entry, isIntersecting };
};

/**
 * Lazy load hook using Intersection Observer
 */
export const useLazyLoad = (options = {}) => {
    const [isLoaded, setIsLoaded] = useState(false);
    const { ref, isIntersecting } = useIntersectionObserver({
        ...options,
        freezeOnceVisible: true,
    });

    useEffect(() => {
        if (isIntersecting && !isLoaded) {
            setIsLoaded(true);
        }
    }, [isIntersecting, isLoaded]);

    return { ref, isLoaded };
};

/**
 * Infinite scroll hook
 */
export const useInfiniteScroll = (callback, options = {}) => {
    const [isFetching, setIsFetching] = useState(false);
    const { ref, isIntersecting } = useIntersectionObserver({
        threshold: 0.1,
        rootMargin: '100px',
        ...options,
    });

    useEffect(() => {
        if (isIntersecting && !isFetching) {
            setIsFetching(true);
            callback().finally(() => {
                setIsFetching(false);
            });
        }
    }, [isIntersecting, isFetching, callback]);

    return { ref, isFetching };
};