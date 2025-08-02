import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del, uploadFile } from '@/services/api';
import toast from 'react-hot-toast';

/**
 * Microsoft Graph API hooks
 */

// Files hooks
export const useDrives = () => {
    return useQuery({
        queryKey: ['drives'],
        queryFn: () => get('/files/drives').then(res => res.data),
        staleTime: 5 * 60 * 1000, // 5 minutes
    });
};

export const useDriveItems = (driveId, folderId = 'root', options = {}) => {
    return useQuery({
        queryKey: ['driveItems', driveId, folderId, options],
        queryFn: () => get(`/files/drives/${driveId}/items/${folderId}/children`, { params: options }).then(res => res.data),
        enabled: !!driveId,
    });
};

export const useUploadFile = (driveId, folderId) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ file, onProgress }) => {
            const formData = new FormData();
            formData.append('file', file);
            return uploadFile(`/files/drives/${driveId}/items/${folderId}/children`, formData, onProgress);
        },
        onSuccess: (data, variables) => {
            toast.success(`${variables.file.name} uploaded successfully`);
            queryClient.invalidateQueries(['driveItems', driveId, folderId]);
        },
        onError: (error) => {
            toast.error('Failed to upload file');
        },
    });
};

export const useDeleteFile = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ driveId, itemId }) => del(`/files/drives/${driveId}/items/${itemId}`),
        onSuccess: (_, variables) => {
            toast.success('File deleted successfully');
            queryClient.invalidateQueries(['driveItems', variables.driveId]);
        },
        onError: () => {
            toast.error('Failed to delete file');
        },
    });
};

export const useRenameFile = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ driveId, itemId, name }) =>
            patch(`/files/drives/${driveId}/items/${itemId}`, { name }),
        onSuccess: (_, variables) => {
            toast.success('File renamed successfully');
            queryClient.invalidateQueries(['driveItems', variables.driveId]);
        },
        onError: () => {
            toast.error('Failed to rename file');
        },
    });
};

export const useCreateFolder = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ driveId, parentId, name }) =>
            post(`/files/drives/${driveId}/items/${parentId}/folder`, { name }),
        onSuccess: (_, variables) => {
            toast.success('Folder created successfully');
            queryClient.invalidateQueries(['driveItems', variables.driveId, variables.parentId]);
        },
        onError: () => {
            toast.error('Failed to create folder');
        },
    });
};

// Mail hooks
export const useMailFolders = () => {
    return useQuery({
        queryKey: ['mailFolders'],
        queryFn: () => get('/mail/folders').then(res => res.data),
        staleTime: 5 * 60 * 1000,
    });
};

export const useMessages = (folderId = 'inbox', options = {}) => {
    return useQuery({
        queryKey: ['messages', folderId, options],
        queryFn: () => get(`/mail/folders/${folderId}/messages`, { params: options }).then(res => res.data),
        enabled: !!folderId,
    });
};

export const useMessage = (messageId) => {
    return useQuery({
        queryKey: ['message', messageId],
        queryFn: () => get(`/mail/messages/${messageId}`).then(res => res.data),
        enabled: !!messageId,
    });
};

export const useSendMail = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (mailData) => post('/mail/send', mailData),
        onSuccess: () => {
            toast.success('Email sent successfully');
            queryClient.invalidateQueries(['messages']);
        },
        onError: () => {
            toast.error('Failed to send email');
        },
    });
};

export const useUpdateMessage = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ messageId, updates }) =>
            patch(`/mail/messages/${messageId}`, updates),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries(['messages']);
            queryClient.invalidateQueries(['message', variables.messageId]);
        },
    });
};

export const useDeleteMessage = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (messageId) => del(`/mail/messages/${messageId}`),
        onSuccess: () => {
            toast.success('Email deleted successfully');
            queryClient.invalidateQueries(['messages']);
        },
        onError: () => {
            toast.error('Failed to delete email');
        },
    });
};

// Teams hooks
export const useTeams = () => {
    return useQuery({
        queryKey: ['teams'],
        queryFn: () => get('/teams').then(res => res.data),
        staleTime: 5 * 60 * 1000,
    });
};

export const useChannels = (teamId) => {
    return useQuery({
        queryKey: ['channels', teamId],
        queryFn: () => get(`/teams/${teamId}/channels`).then(res => res.data),
        enabled: !!teamId,
    });
};

export const useChannelMessages = (teamId, channelId, options = {}) => {
    return useQuery({
        queryKey: ['channelMessages', teamId, channelId, options],
        queryFn: () => get(`/teams/${teamId}/channels/${channelId}/messages`, { params: options }).then(res => res.data),
        enabled: !!teamId && !!channelId,
    });
};

export const useSendChannelMessage = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ teamId, channelId, message }) =>
            post(`/teams/${teamId}/channels/${channelId}/messages`, message),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries(['channelMessages', variables.teamId, variables.channelId]);
        },
        onError: () => {
            toast.error('Failed to send message');
        },
    });
};

export const useChats = () => {
    return useQuery({
        queryKey: ['chats'],
        queryFn: () => get('/teams/chats').then(res => res.data),
        staleTime: 5 * 60 * 1000,
    });
};

export const useChatMessages = (chatId, options = {}) => {
    return useQuery({
        queryKey: ['chatMessages', chatId, options],
        queryFn: () => get(`/teams/chats/${chatId}/messages`, { params: options }).then(res => res.data),
        enabled: !!chatId,
    });
};

export const useSendChatMessage = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ chatId, message }) =>
            post(`/teams/chats/${chatId}/messages`, message),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries(['chatMessages', variables.chatId]);
        },
        onError: () => {
            toast.error('Failed to send message');
        },
    });
};

// Search hooks
export const useSearchFiles = (query, driveId = null) => {
    return useQuery({
        queryKey: ['searchFiles', query, driveId],
        queryFn: () => get('/files/search', { params: { query, driveId } }).then(res => res.data),
        enabled: !!query && query.length > 2,
    });
};

export const useSearchMessages = (query, folderId = null) => {
    return useQuery({
        queryKey: ['searchMessages', query, folderId],
        queryFn: () => get('/mail/search', { params: { query, folderId } }).then(res => res.data),
        enabled: !!query && query.length > 2,
    });
};

export const useSearchTeams = (query) => {
    return useQuery({
        queryKey: ['searchTeams', query],
        queryFn: () => get('/teams/search', { params: { query } }).then(res => res.data),
        enabled: !!query && query.length > 2,
    });
};