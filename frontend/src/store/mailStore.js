import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

/**
 * Mail management store
 */
export const useMailStore = create(
    devtools(
        (set, get) => ({
            // State
            folders: [],
            currentFolder: null,
            messages: [],
            selectedMessages: [],
            currentMessage: null,
            drafts: [],
            isLoading: false,
            error: null,
            searchQuery: '',
            filters: {
                unread: false,
                hasAttachments: false,
                flagged: false,
                importance: null, // low | normal | high
            },
            sortBy: 'receivedDateTime', // receivedDateTime | from | subject
            sortOrder: 'desc', // asc | desc
            pagination: {
                page: 1,
                limit: 25,
                total: 0,
                hasNext: false,
            },
            composing: {
                isOpen: false,
                mode: 'new', // new | reply | replyAll | forward | draft
                message: null,
                parentMessage: null,
            },
            unreadCounts: {},

            // Actions
            /**
             * Set folders
             */
            setFolders: (folders) => {
                const unreadCounts = {};
                folders.forEach(folder => {
                    unreadCounts[folder.id] = folder.unreadItemCount || 0;
                });
                set({ folders, unreadCounts });
            },

            /**
             * Set current folder
             */
            setCurrentFolder: (folder) => set({
                currentFolder: folder,
                messages: [],
                selectedMessages: [],
                currentMessage: null,
                pagination: {
                    page: 1,
                    limit: 25,
                    total: 0,
                    hasNext: false,
                },
            }),

            /**
             * Set messages
             */
            setMessages: (messages, pagination = null) => set((state) => ({
                messages,
                pagination: pagination || state.pagination,
            })),

            /**
             * Add messages (for pagination)
             */
            addMessages: (messages, pagination) => set((state) => ({
                messages: [...state.messages, ...messages],
                pagination,
            })),

            /**
             * Update message
             */
            updateMessage: (messageId, updates) => set((state) => ({
                messages: state.messages.map(msg =>
                    msg.id === messageId ? { ...msg, ...updates } : msg
                ),
                currentMessage: state.currentMessage?.id === messageId
                    ? { ...state.currentMessage, ...updates }
                    : state.currentMessage,
            })),

            /**
             * Remove message
             */
            removeMessage: (messageId) => set((state) => ({
                messages: state.messages.filter(msg => msg.id !== messageId),
                selectedMessages: state.selectedMessages.filter(id => id !== messageId),
                currentMessage: state.currentMessage?.id === messageId ? null : state.currentMessage,
            })),

            /**
             * Set current message
             */
            setCurrentMessage: (message) => set({ currentMessage: message }),

            /**
             * Toggle message selection
             */
            toggleMessageSelection: (messageId) => set((state) => {
                const isSelected = state.selectedMessages.includes(messageId);
                return {
                    selectedMessages: isSelected
                        ? state.selectedMessages.filter(id => id !== messageId)
                        : [...state.selectedMessages, messageId],
                };
            }),

            /**
             * Select all messages
             */
            selectAllMessages: () => set((state) => ({
                selectedMessages: state.messages.map(msg => msg.id),
            })),

            /**
             * Clear message selection
             */
            clearMessageSelection: () => set({ selectedMessages: [] }),

            /**
             * Mark messages as read
             */
            markAsRead: (messageIds) => set((state) => {
                const updatedMessages = state.messages.map(msg =>
                    messageIds.includes(msg.id) ? { ...msg, isRead: true } : msg
                );

                // Update unread count
                const unreadDelta = messageIds.filter(id =>
                    state.messages.find(msg => msg.id === id && !msg.isRead)
                ).length;

                const currentFolderId = state.currentFolder?.id || 'inbox';
                const newUnreadCounts = {
                    ...state.unreadCounts,
                    [currentFolderId]: Math.max(0, (state.unreadCounts[currentFolderId] || 0) - unreadDelta),
                };

                return {
                    messages: updatedMessages,
                    unreadCounts: newUnreadCounts,
                };
            }),

            /**
             * Mark messages as unread
             */
            markAsUnread: (messageIds) => set((state) => {
                const updatedMessages = state.messages.map(msg =>
                    messageIds.includes(msg.id) ? { ...msg, isRead: false } : msg
                );

                // Update unread count
                const unreadDelta = messageIds.filter(id =>
                    state.messages.find(msg => msg.id === id && msg.isRead)
                ).length;

                const currentFolderId = state.currentFolder?.id || 'inbox';
                const newUnreadCounts = {
                    ...state.unreadCounts,
                    [currentFolderId]: (state.unreadCounts[currentFolderId] || 0) + unreadDelta,
                };

                return {
                    messages: updatedMessages,
                    unreadCounts: newUnreadCounts,
                };
            }),

            /**
             * Toggle message flag
             */
            toggleFlag: (messageId) => set((state) => ({
                messages: state.messages.map(msg =>
                    msg.id === messageId
                        ? { ...msg, flag: { status: msg.flag?.status === 'flagged' ? 'notFlagged' : 'flagged' } }
                        : msg
                ),
            })),

            /**
             * Set search query
             */
            setSearchQuery: (searchQuery) => set({ searchQuery }),

            /**
             * Set filters
             */
            setFilters: (filters) => set((state) => ({
                filters: { ...state.filters, ...filters },
            })),

            /**
             * Reset filters
             */
            resetFilters: () => set({
                filters: {
                    unread: false,
                    hasAttachments: false,
                    flagged: false,
                    importance: null,
                },
            }),

            /**
             * Set sort
             */
            setSort: (sortBy, sortOrder = null) => set((state) => ({
                sortBy,
                sortOrder: sortOrder || (state.sortBy === sortBy && state.sortOrder === 'desc' ? 'asc' : 'desc'),
            })),

            /**
             * Open compose
             */
            openCompose: (mode = 'new', parentMessage = null) => set({
                composing: {
                    isOpen: true,
                    mode,
                    message: mode === 'draft' ? parentMessage : null,
                    parentMessage: mode !== 'new' && mode !== 'draft' ? parentMessage : null,
                },
            }),

            /**
             * Close compose
             */
            closeCompose: () => set({
                composing: {
                    isOpen: false,
                    mode: 'new',
                    message: null,
                    parentMessage: null,
                },
            }),

            /**
             * Update compose message
             */
            updateComposeMessage: (updates) => set((state) => ({
                composing: {
                    ...state.composing,
                    message: { ...state.composing.message, ...updates },
                },
            })),

            /**
             * Add draft
             */
            addDraft: (draft) => set((state) => ({
                drafts: [...state.drafts, draft],
            })),

            /**
             * Update draft
             */
            updateDraft: (draftId, updates) => set((state) => ({
                drafts: state.drafts.map(draft =>
                    draft.id === draftId ? { ...draft, ...updates } : draft
                ),
            })),

            /**
             * Remove draft
             */
            removeDraft: (draftId) => set((state) => ({
                drafts: state.drafts.filter(draft => draft.id !== draftId),
            })),

            /**
             * Set loading state
             */
            setLoading: (isLoading) => set({ isLoading }),

            /**
             * Set error
             */
            setError: (error) => set({ error }),

            /**
             * Update unread count for folder
             */
            updateUnreadCount: (folderId, delta) => set((state) => ({
                unreadCounts: {
                    ...state.unreadCounts,
                    [folderId]: Math.max(0, (state.unreadCounts[folderId] || 0) + delta),
                },
            })),

            /**
             * Get filtered messages
             */
            getFilteredMessages: () => {
                const { messages, searchQuery, filters } = get();

                let filtered = messages;

                // Apply search
                if (searchQuery) {
                    const query = searchQuery.toLowerCase();
                    filtered = filtered.filter(msg =>
                        msg.subject?.toLowerCase().includes(query) ||
                        msg.from?.emailAddress?.name?.toLowerCase().includes(query) ||
                        msg.from?.emailAddress?.address?.toLowerCase().includes(query) ||
                        msg.bodyPreview?.toLowerCase().includes(query)
                    );
                }

                // Apply filters
                if (filters.unread) {
                    filtered = filtered.filter(msg => !msg.isRead);
                }
                if (filters.hasAttachments) {
                    filtered = filtered.filter(msg => msg.hasAttachments);
                }
                if (filters.flagged) {
                    filtered = filtered.filter(msg => msg.flag?.status === 'flagged');
                }
                if (filters.importance) {
                    filtered = filtered.filter(msg => msg.importance === filters.importance);
                }

                return filtered;
            },

            /**
             * Get selected messages data
             */
            getSelectedMessages: () => {
                const { messages, selectedMessages } = get();
                return messages.filter(msg => selectedMessages.includes(msg.id));
            },

            /**
             * Reset store
             */
            reset: () => set({
                folders: [],
                currentFolder: null,
                messages: [],
                selectedMessages: [],
                currentMessage: null,
                drafts: [],
                isLoading: false,
                error: null,
                searchQuery: '',
                filters: {
                    unread: false,
                    hasAttachments: false,
                    flagged: false,
                    importance: null,
                },
                sortBy: 'receivedDateTime',
                sortOrder: 'desc',
                pagination: {
                    page: 1,
                    limit: 25,
                    total: 0,
                    hasNext: false,
                },
                composing: {
                    isOpen: false,
                    mode: 'new',
                    message: null,
                    parentMessage: null,
                },
                unreadCounts: {},
            }),
        }),
        {
            name: 'MailStore',
        }
    )
);