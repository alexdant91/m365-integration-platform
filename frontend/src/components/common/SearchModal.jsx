import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Combobox, Dialog, Transition } from '@headlessui/react';
import { MagnifyingGlassIcon } from '@heroicons/react/20/solid';
import {
    DocumentIcon,
    EnvelopeIcon,
    UserGroupIcon,
    ClockIcon,
} from '@heroicons/react/24/outline';
import { clsx } from 'clsx';
import { Fragment } from 'react';
import { useSearchFiles, useSearchMessages, useSearchTeams } from '@/hooks/useGraph';
import { debounce } from '@/utils/helpers';

const SearchModal = ({ open, onClose }) => {
    const navigate = useNavigate();
    const inputRef = useRef(null);
    const [query, setQuery] = useState('');
    const [activeTab, setActiveTab] = useState('all');

    // Search queries
    const { data: filesData, isLoading: filesLoading } = useSearchFiles(query);
    const { data: messagesData, isLoading: messagesLoading } = useSearchMessages(query);
    const { data: teamsData, isLoading: teamsLoading } = useSearchTeams(query);

    // Recent searches from localStorage
    const [recentSearches, setRecentSearches] = useState(() => {
        const saved = localStorage.getItem('recentSearches');
        return saved ? JSON.parse(saved) : [];
    });

    // Focus input when modal opens
    useEffect(() => {
        if (open && inputRef.current) {
            setTimeout(() => {
                inputRef.current?.focus();
            }, 100);
        }
    }, [open]);

    // Combine all results
    const allResults = [
        ...(filesData?.results || []).map(item => ({ ...item, type: 'file' })),
        ...(messagesData?.messages || []).map(item => ({ ...item, type: 'message' })),
        ...(teamsData?.results || []).map(item => ({ ...item, type: 'team' })),
    ];

    const filteredResults = activeTab === 'all'
        ? allResults
        : allResults.filter(item => item.type === activeTab);

    const isLoading = filesLoading || messagesLoading || teamsLoading;

    // Save search to recent
    const saveToRecent = (searchQuery) => {
        const updated = [
            searchQuery,
            ...recentSearches.filter(s => s !== searchQuery),
        ].slice(0, 5);

        setRecentSearches(updated);
        localStorage.setItem('recentSearches', JSON.stringify(updated));
    };

    // Handle selection
    const handleSelect = (item) => {
        if (!item) return;

        saveToRecent(query);
        onClose();
        setQuery('');

        // Navigate based on type
        switch (item.type) {
            case 'file':
                navigate(`/sharepoint/file/${item.id}`);
                break;
            case 'message':
                navigate(`/outlook/message/${item.id}`);
                break;
            case 'team':
                navigate(`/teams/${item.id}`);
                break;
        }
    };

    // Get icon for result type
    const getIcon = (type) => {
        switch (type) {
            case 'file':
                return DocumentIcon;
            case 'message':
                return EnvelopeIcon;
            case 'team':
                return UserGroupIcon;
            default:
                return DocumentIcon;
        }
    };

    return (
        <Transition.Root show={open} as={Fragment} afterLeave={() => setQuery('')}>
            <Dialog as="div" className="relative z-50" onClose={onClose}>
                <Transition.Child
                    as={Fragment}
                    enter="ease-out duration-300"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-200"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-black/25 backdrop-blur-sm" />
                </Transition.Child>

                <div className="fixed inset-0 z-10 overflow-y-auto p-4 sm:p-6 md:p-20">
                    <Transition.Child
                        as={Fragment}
                        enter="ease-out duration-300"
                        enterFrom="opacity-0 scale-95"
                        enterTo="opacity-100 scale-100"
                        leave="ease-in duration-200"
                        leaveFrom="opacity-100 scale-100"
                        leaveTo="opacity-0 scale-95"
                    >
                        <Dialog.Panel className="mx-auto max-w-2xl transform divide-y divide-gray-100 overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-black ring-opacity-5 transition-all">
                            <Combobox value={null} onChange={handleSelect}>
                                <div className="relative">
                                    <MagnifyingGlassIcon
                                        className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-gray-400"
                                        aria-hidden="true"
                                    />
                                    <Combobox.Input
                                        ref={inputRef}
                                        className="h-12 w-full border-0 bg-transparent pl-11 pr-4 text-gray-900 placeholder:text-gray-400 focus:ring-0 sm:text-sm"
                                        placeholder="Search files, emails, teams..."
                                        value={query}
                                        onChange={(event) => setQuery(event.target.value)}
                                    />
                                </div>

                                {/* Tabs */}
                                <div className="flex space-x-1 border-b border-gray-200 px-4">
                                    {['all', 'file', 'message', 'team'].map((tab) => (
                                        <button
                                            key={tab}
                                            onClick={() => setActiveTab(tab)}
                                            className={clsx(
                                                'px-3 py-2 text-sm font-medium capitalize',
                                                activeTab === tab
                                                    ? 'border-b-2 border-primary-500 text-primary-600'
                                                    : 'text-gray-500 hover:text-gray-700'
                                            )}
                                        >
                                            {tab === 'all' ? 'All' : `${tab}s`}
                                        </button>
                                    ))}
                                </div>

                                {(query === '' || isLoading || filteredResults.length > 0) && (
                                    <Combobox.Options
                                        static
                                        className="max-h-80 scroll-pb-2 scroll-pt-11 space-y-2 overflow-y-auto pb-2"
                                    >
                                        {query === '' && recentSearches.length > 0 && (
                                            <li>
                                                <h2 className="bg-gray-50 px-4 py-2.5 text-xs font-semibold text-gray-900">
                                                    Recent searches
                                                </h2>
                                                <ul className="mt-2 text-sm text-gray-800">
                                                    {recentSearches.map((search, index) => (
                                                        <button
                                                            key={index}
                                                            onClick={() => setQuery(search)}
                                                            className="flex w-full items-center px-4 py-2 hover:bg-gray-50"
                                                        >
                                                            <ClockIcon className="h-4 w-4 text-gray-400 mr-3" />
                                                            {search}
                                                        </button>
                                                    ))}
                                                </ul>
                                            </li>
                                        )}

                                        {isLoading && (
                                            <li className="px-4 py-14 text-center">
                                                <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent" />
                                                <p className="mt-2 text-sm text-gray-500">Searching...</p>
                                            </li>
                                        )}

                                        {!isLoading && query !== '' && filteredResults.length === 0 && (
                                            <li className="px-4 py-14 text-center">
                                                <p className="text-sm text-gray-500">
                                                    No results found for "{query}"
                                                </p>
                                            </li>
                                        )}

                                        {!isLoading && filteredResults.length > 0 && (
                                            <>
                                                <li>
                                                    <h2 className="bg-gray-50 px-4 py-2.5 text-xs font-semibold text-gray-900">
                                                        Results
                                                    </h2>
                                                </li>
                                                {filteredResults.map((item) => {
                                                    const Icon = getIcon(item.type);
                                                    return (
                                                        <Combobox.Option
                                                            key={`${item.type}-${item.id}`}
                                                            value={item}
                                                            className={({ active }) =>
                                                                clsx(
                                                                    'flex cursor-pointer select-none items-center px-4 py-2',
                                                                    active && 'bg-gray-50'
                                                                )
                                                            }
                                                        >
                                                            <Icon className="h-5 w-5 flex-shrink-0 text-gray-400 mr-3" />
                                                            <span className="flex-1 truncate">
                                                                {item.name || item.subject || item.displayName}
                                                            </span>
                                                            <span className="ml-3 flex-none text-xs text-gray-500">
                                                                {item.type}
                                                            </span>
                                                        </Combobox.Option>
                                                    );
                                                })}
                                            </>
                                        )}
                                    </Combobox.Options>
                                )}

                                {query !== '' && !isLoading && filteredResults.length === 0 && (
                                    <div className="px-6 py-14 text-center text-sm">
                                        <p className="text-gray-500">
                                            No results found for <span className="font-semibold">"{query}"</span>
                                        </p>
                                    </div>
                                )}
                            </Combobox>
                        </Dialog.Panel>
                    </Transition.Child>
                </div>
            </Dialog>
        </Transition.Root>
    );
};

export default SearchModal;