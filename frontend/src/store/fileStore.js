import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import toast from 'react-hot-toast';

/**
 * File management store
 */
export const useFileStore = create(
    devtools(
        (set, get) => ({
            // State
            drives: [],
            currentDrive: null,
            currentPath: [],
            items: [],
            selectedItems: [],
            isLoading: false,
            error: null,
            viewMode: 'grid', // grid | list
            sortBy: 'name', // name | modified | size
            sortOrder: 'asc', // asc | desc
            searchQuery: '',
            uploadProgress: {},
            clipboard: {
                items: [],
                operation: null, // cut | copy
            },

            // Actions
            /**
             * Set drives
             */
            setDrives: (drives) => set({ drives }),

            /**
             * Set current drive
             */
            setCurrentDrive: (drive) => set({
                currentDrive: drive,
                currentPath: [],
                items: [],
                selectedItems: [],
            }),

            /**
             * Set current path
             */
            setCurrentPath: (path) => set({ currentPath: path }),

            /**
             * Navigate to folder
             */
            navigateToFolder: (folder) => {
                const { currentPath } = get();
                set({
                    currentPath: [...currentPath, { id: folder.id, name: folder.name }],
                    items: [],
                    selectedItems: [],
                });
            },

            /**
             * Navigate back
             */
            navigateBack: () => {
                const { currentPath } = get();
                if (currentPath.length > 0) {
                    set({
                        currentPath: currentPath.slice(0, -1),
                        items: [],
                        selectedItems: [],
                    });
                }
            },

            /**
             * Navigate to specific path index
             */
            navigateToIndex: (index) => {
                const { currentPath } = get();
                set({
                    currentPath: currentPath.slice(0, index + 1),
                    items: [],
                    selectedItems: [],
                });
            },

            /**
             * Set items
             */
            setItems: (items) => set({ items }),

            /**
             * Add item
             */
            addItem: (item) => set((state) => ({
                items: [...state.items, item],
            })),

            /**
             * Update item
             */
            updateItem: (itemId, updates) => set((state) => ({
                items: state.items.map(item =>
                    item.id === itemId ? { ...item, ...updates } : item
                ),
            })),

            /**
             * Remove item
             */
            removeItem: (itemId) => set((state) => ({
                items: state.items.filter(item => item.id !== itemId),
                selectedItems: state.selectedItems.filter(id => id !== itemId),
            })),

            /**
             * Toggle item selection
             */
            toggleItemSelection: (itemId) => set((state) => {
                const isSelected = state.selectedItems.includes(itemId);
                return {
                    selectedItems: isSelected
                        ? state.selectedItems.filter(id => id !== itemId)
                        : [...state.selectedItems, itemId],
                };
            }),

            /**
             * Select all items
             */
            selectAll: () => set((state) => ({
                selectedItems: state.items.map(item => item.id),
            })),

            /**
             * Clear selection
             */
            clearSelection: () => set({ selectedItems: [] }),

            /**
             * Set loading state
             */
            setLoading: (isLoading) => set({ isLoading }),

            /**
             * Set error
             */
            setError: (error) => set({ error }),

            /**
             * Set view mode
             */
            setViewMode: (viewMode) => set({ viewMode }),

            /**
             * Set sort
             */
            setSort: (sortBy, sortOrder = null) => set((state) => ({
                sortBy,
                sortOrder: sortOrder || (state.sortBy === sortBy && state.sortOrder === 'asc' ? 'desc' : 'asc'),
            })),

            /**
             * Set search query
             */
            setSearchQuery: (searchQuery) => set({ searchQuery }),

            /**
             * Set upload progress
             */
            setUploadProgress: (fileId, progress) => set((state) => ({
                uploadProgress: {
                    ...state.uploadProgress,
                    [fileId]: progress,
                },
            })),

            /**
             * Remove upload progress
             */
            removeUploadProgress: (fileId) => set((state) => {
                const { [fileId]: _, ...rest } = state.uploadProgress;
                return { uploadProgress: rest };
            }),

            /**
             * Copy items to clipboard
             */
            copyToClipboard: (items) => {
                set({
                    clipboard: {
                        items,
                        operation: 'copy',
                    },
                });
                toast.success(`${items.length} item(s) copied to clipboard`);
            },

            /**
             * Cut items to clipboard
             */
            cutToClipboard: (items) => {
                set({
                    clipboard: {
                        items,
                        operation: 'cut',
                    },
                });
                toast.success(`${items.length} item(s) cut to clipboard`);
            },

            /**
             * Clear clipboard
             */
            clearClipboard: () => set({
                clipboard: {
                    items: [],
                    operation: null,
                },
            }),

            /**
             * Get filtered and sorted items
             */
            getFilteredItems: () => {
                const { items, searchQuery, sortBy, sortOrder } = get();

                // Filter by search query
                let filtered = items;
                if (searchQuery) {
                    const query = searchQuery.toLowerCase();
                    filtered = items.filter(item =>
                        item.name.toLowerCase().includes(query)
                    );
                }

                // Sort items
                const sorted = [...filtered].sort((a, b) => {
                    let compareValue = 0;

                    switch (sortBy) {
                        case 'name':
                            compareValue = a.name.localeCompare(b.name);
                            break;
                        case 'modified':
                            compareValue = new Date(a.lastModifiedDateTime) - new Date(b.lastModifiedDateTime);
                            break;
                        case 'size':
                            compareValue = (a.size || 0) - (b.size || 0);
                            break;
                    }

                    return sortOrder === 'asc' ? compareValue : -compareValue;
                });

                // Folders first, then files
                const folders = sorted.filter(item => item.folder);
                const files = sorted.filter(item => item.file);

                return [...folders, ...files];
            },

            /**
             * Get selected items data
             */
            getSelectedItems: () => {
                const { items, selectedItems } = get();
                return items.filter(item => selectedItems.includes(item.id));
            },

            /**
             * Reset store
             */
            reset: () => set({
                drives: [],
                currentDrive: null,
                currentPath: [],
                items: [],
                selectedItems: [],
                isLoading: false,
                error: null,
                viewMode: 'grid',
                sortBy: 'name',
                sortOrder: 'asc',
                searchQuery: '',
                uploadProgress: {},
                clipboard: {
                    items: [],
                    operation: null,
                },
            }),
        }),
        {
            name: 'FileStore',
        }
    )
);