import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

/**
 * Teams management store
 */
export const useTeamsStore = create(
    devtools(
        (set, get) => ({
            // State
            teams: [],
            currentTeam: null,
            channels: [],
            currentChannel: null,
            messages: [],
            chats: [],
            currentChat: null,
            chatMessages: [],
            members: [],
            presence: {},
            isLoading: false,
            error: null,
            messageInput: '',
            replyTo: null,
            searchQuery: '',
            activeView: 'teams', // teams | chats | calendar | files

            // Actions
            /**
             * Set teams
             */
            setTeams: (teams) => set({ teams }),

            /**
             * Set current team
             */
            setCurrentTeam: (team) => set({
                currentTeam: team,
                channels: [],
                currentChannel: null,
                messages: [],
                members: [],
            }),

            /**
             * Set channels
             */
            setChannels: (channels) => set({ channels }),

            /**
             * Set current channel
             */
            setCurrentChannel: (channel) => set({
                currentChannel: channel,
                messages: [],
                replyTo: null,
            }),

            /**
             * Set messages
             */
            setMessages: (messages) => set({ messages }),

            /**
             * Add message
             */
            addMessage: (message) => set((state) => ({
                messages: [...state.messages, message],
            })),

            /**
             * Update message
             */
            updateMessage: (messageId, updates) => set((state) => ({
                messages: state.messages.map(msg =>
                    msg.id === messageId ? { ...msg, ...updates } : msg
                ),
            })),

            /**
             * Add reply to message
             */
            addReply: (messageId, reply) => set((state) => ({
                messages: state.messages.map(msg =>
                    msg.id === messageId
                        ? { ...msg, replies: [...(msg.replies || []), reply] }
                        : msg
                ),
            })),

            /**
             * Set chats
             */
            setChats: (chats) => set({ chats }),

            /**
             * Set current chat
             */
            setCurrentChat: (chat) => set({
                currentChat: chat,
                chatMessages: [],
            }),

            /**
             * Set chat messages
             */
            setChatMessages: (chatMessages) => set({ chatMessages }),

            /**
             * Add chat message
             */
            addChatMessage: (message) => set((state) => ({
                chatMessages: [...state.chatMessages, message],
            })),

            /**
             * Set members
             */
            setMembers: (members) => set({ members }),

            /**
             * Update member presence
             */
            updatePresence: (userId, presence) => set((state) => ({
                presence: {
                    ...state.presence,
                    [userId]: presence,
                },
            })),

            /**
             * Set message input
             */
            setMessageInput: (messageInput) => set({ messageInput }),

            /**
             * Set reply to
             */
            setReplyTo: (message) => set({ replyTo: message }),

            /**
             * Clear reply to
             */
            clearReplyTo: () => set({ replyTo: null }),

            /**
             * Set search query
             */
            setSearchQuery: (searchQuery) => set({ searchQuery }),

            /**
             * Set active view
             */
            setActiveView: (activeView) => set({ activeView }),

            /**
             * Set loading state
             */
            setLoading: (isLoading) => set({ isLoading }),

            /**
             * Set error
             */
            setError: (error) => set({ error }),

            /**
             * Get filtered teams
             */
            getFilteredTeams: () => {
                const { teams, searchQuery } = get();

                if (!searchQuery) return teams;

                const query = searchQuery.toLowerCase();
                return teams.filter(team =>
                    team.displayName?.toLowerCase().includes(query) ||
                    team.description?.toLowerCase().includes(query)
                );
            },

            /**
             * Get filtered channels
             */
            getFilteredChannels: () => {
                const { channels, searchQuery } = get();

                if (!searchQuery) return channels;

                const query = searchQuery.toLowerCase();
                return channels.filter(channel =>
                    channel.displayName?.toLowerCase().includes(query) ||
                    channel.description?.toLowerCase().includes(query)
                );
            },

            /**
             * Get filtered chats
             */
            getFilteredChats: () => {
                const { chats, searchQuery } = get();

                if (!searchQuery) return chats;

                const query = searchQuery.toLowerCase();
                return chats.filter(chat => {
                    // Search in chat members or topic
                    const topic = chat.topic?.toLowerCase() || '';
                    const members = chat.members?.map(m =>
                        m.displayName?.toLowerCase() || m.email?.toLowerCase()
                    ).join(' ') || '';

                    return topic.includes(query) || members.includes(query);
                });
            },

            /**
             * Get member by ID
             */
            getMemberById: (userId) => {
                const { members } = get();
                return members.find(member => member.userId === userId);
            },

            /**
             * Get member presence
             */
            getMemberPresence: (userId) => {
                const { presence } = get();
                return presence[userId] || { availability: 'offline' };
            },

            /**
             * Get unread count for chat
             */
            getChatUnreadCount: (chatId) => {
                const { chats } = get();
                const chat = chats.find(c => c.id === chatId);
                return chat?.unreadCount || 0;
            },

            /**
             * Mark chat as read
             */
            markChatAsRead: (chatId) => set((state) => ({
                chats: state.chats.map(chat =>
                    chat.id === chatId ? { ...chat, unreadCount: 0 } : chat
                ),
            })),

            /**
             * Handle real-time message
             */
            handleRealtimeMessage: (data) => {
                const { type, channelId, chatId, message } = data;

                if (type === 'channel') {
                    const { currentChannel } = get();
                    if (currentChannel?.id === channelId) {
                        get().addMessage(message);
                    }
                } else if (type === 'chat') {
                    const { currentChat } = get();
                    if (currentChat?.id === chatId) {
                        get().addChatMessage(message);
                    } else {
                        // Increment unread count
                        set((state) => ({
                            chats: state.chats.map(chat =>
                                chat.id === chatId
                                    ? { ...chat, unreadCount: (chat.unreadCount || 0) + 1 }
                                    : chat
                            ),
                        }));
                    }
                }
            },

            /**
             * Reset store
             */
            reset: () => set({
                teams: [],
                currentTeam: null,
                channels: [],
                currentChannel: null,
                messages: [],
                chats: [],
                currentChat: null,
                chatMessages: [],
                members: [],
                presence: {},
                isLoading: false,
                error: null,
                messageInput: '',
                replyTo: null,
                searchQuery: '',
                activeView: 'teams',
            }),
        }),
        {
            name: 'TeamsStore',
        }
    )
);