import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
    Bars3Icon,
    BellIcon,
    MagnifyingGlassIcon,
    Cog6ToothIcon,
} from '@heroicons/react/24/outline';
import { Menu, Transition } from '@headlessui/react';
import { Fragment } from 'react';
import { clsx } from 'clsx';
import { useAuth } from '@/hooks/useAuth';
import { useSocketConnection } from '@/hooks/useSocket';
import SearchModal from '../common/SearchModal';

const Header = ({ user, onMenuClick }) => {
    const location = useLocation();
    const { logout, preferences } = useAuth();
    const { isConnected } = useSocketConnection();
    const [searchOpen, setSearchOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);

    // Get page title based on current route
    const getPageTitle = () => {
        const path = location.pathname;
        if (path === '/dashboard') return 'Dashboard';
        if (path.startsWith('/sharepoint')) return 'SharePoint';
        if (path.startsWith('/outlook')) return 'Outlook';
        if (path.startsWith('/teams')) return 'Teams';
        return 'M365 Platform';
    };

    return (
        <>
            <header className="bg-white border-b border-gray-200">
                <div className="h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between">
                    {/* Left section */}
                    <div className="flex items-center">
                        {/* Mobile menu button */}
                        <button
                            onClick={onMenuClick}
                            className="p-2 rounded-md hover:bg-gray-100 lg:hidden"
                        >
                            <Bars3Icon className="w-6 h-6 text-gray-600" />
                        </button>

                        {/* Page title */}
                        <h1 className="ml-2 lg:ml-0 text-xl font-semibold text-gray-900">
                            {getPageTitle()}
                        </h1>

                        {/* Connection status indicator */}
                        <div className="ml-4 flex items-center">
                            <div className={clsx(
                                'w-2 h-2 rounded-full',
                                isConnected ? 'bg-green-400' : 'bg-gray-400'
                            )} />
                            <span className="ml-2 text-xs text-gray-500">
                                {isConnected ? 'Connected' : 'Offline'}
                            </span>
                        </div>
                    </div>

                    {/* Right section */}
                    <div className="flex items-center space-x-3">
                        {/* Search button */}
                        <button
                            onClick={() => setSearchOpen(true)}
                            className="p-2 rounded-md hover:bg-gray-100"
                            title="Search (⌘K)"
                        >
                            <MagnifyingGlassIcon className="w-5 h-5 text-gray-600" />
                        </button>

                        {/* Notifications */}
                        <Menu as="div" className="relative">
                            <Menu.Button className="relative p-2 rounded-md hover:bg-gray-100">
                                <BellIcon className="w-5 h-5 text-gray-600" />
                                {notifications.length > 0 && (
                                    <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
                                )}
                            </Menu.Button>

                            <Transition
                                as={Fragment}
                                enter="transition ease-out duration-100"
                                enterFrom="transform opacity-0 scale-95"
                                enterTo="transform opacity-100 scale-100"
                                leave="transition ease-in duration-75"
                                leaveFrom="transform opacity-100 scale-100"
                                leaveTo="transform opacity-0 scale-95"
                            >
                                <Menu.Items className="absolute right-0 mt-2 w-80 origin-top-right divide-y divide-gray-100 rounded-md bg-white shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none">
                                    <div className="p-4">
                                        <h3 className="text-sm font-medium text-gray-900">Notifications</h3>
                                    </div>
                                    <div className="max-h-96 overflow-y-auto">
                                        {notifications.length === 0 ? (
                                            <div className="p-4 text-center text-sm text-gray-500">
                                                No new notifications
                                            </div>
                                        ) : (
                                            notifications.map((notification, index) => (
                                                <Menu.Item key={index}>
                                                    {({ active }) => (
                                                        <button
                                                            className={clsx(
                                                                'w-full text-left px-4 py-3',
                                                                active ? 'bg-gray-50' : ''
                                                            )}
                                                        >
                                                            <p className="text-sm font-medium text-gray-900">
                                                                {notification.title}
                                                            </p>
                                                            <p className="text-sm text-gray-500 mt-1">
                                                                {notification.message}
                                                            </p>
                                                            <p className="text-xs text-gray-400 mt-1">
                                                                {notification.time}
                                                            </p>
                                                        </button>
                                                    )}
                                                </Menu.Item>
                                            ))
                                        )}
                                    </div>
                                    <div className="p-2">
                                        <button className="w-full text-center text-sm text-primary-600 hover:text-primary-700 font-medium py-2">
                                            View all notifications
                                        </button>
                                    </div>
                                </Menu.Items>
                            </Transition>
                        </Menu>

                        {/* User menu */}
                        <Menu as="div" className="relative">
                            <Menu.Button className="flex items-center p-2 rounded-md hover:bg-gray-100">
                                <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white text-sm font-medium">
                                    {user?.displayName?.charAt(0).toUpperCase() || 'U'}
                                </div>
                                <span className="ml-2 text-sm font-medium text-gray-700 hidden sm:block">
                                    {user?.displayName}
                                </span>
                            </Menu.Button>

                            <Transition
                                as={Fragment}
                                enter="transition ease-out duration-100"
                                enterFrom="transform opacity-0 scale-95"
                                enterTo="transform opacity-100 scale-100"
                                leave="transition ease-in duration-75"
                                leaveFrom="transform opacity-100 scale-100"
                                leaveTo="transform opacity-0 scale-95"
                            >
                                <Menu.Items className="absolute right-0 mt-2 w-56 origin-top-right divide-y divide-gray-100 rounded-md bg-white shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none">
                                    <div className="px-4 py-3">
                                        <p className="text-sm font-medium text-gray-900">
                                            {user?.displayName}
                                        </p>
                                        <p className="text-sm text-gray-500 truncate">
                                            {user?.email}
                                        </p>
                                    </div>

                                    <div className="py-1">
                                        <Menu.Item>
                                            {({ active }) => (
                                                <a
                                                    href="/profile"
                                                    className={clsx(
                                                        'flex items-center px-4 py-2 text-sm',
                                                        active ? 'bg-gray-100 text-gray-900' : 'text-gray-700'
                                                    )}
                                                >
                                                    Profile
                                                </a>
                                            )}
                                        </Menu.Item>
                                        <Menu.Item>
                                            {({ active }) => (
                                                <a
                                                    href="/settings"
                                                    className={clsx(
                                                        'flex items-center px-4 py-2 text-sm',
                                                        active ? 'bg-gray-100 text-gray-900' : 'text-gray-700'
                                                    )}
                                                >
                                                    <Cog6ToothIcon className="w-4 h-4 mr-2" />
                                                    Settings
                                                </a>
                                            )}
                                        </Menu.Item>
                                    </div>

                                    <div className="py-1">
                                        <Menu.Item>
                                            {({ active }) => (
                                                <button
                                                    onClick={logout}
                                                    className={clsx(
                                                        'w-full text-left px-4 py-2 text-sm',
                                                        active ? 'bg-gray-100 text-gray-900' : 'text-gray-700'
                                                    )}
                                                >
                                                    Sign out
                                                </button>
                                            )}
                                        </Menu.Item>
                                    </div>
                                </Menu.Items>
                            </Transition>
                        </Menu>
                    </div>
                </div>
            </header>

            {/* Search modal */}
            <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
        </>
    );
};

export default Header;