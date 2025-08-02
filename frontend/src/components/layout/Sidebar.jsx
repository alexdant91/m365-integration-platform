import { NavLink } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    HomeIcon,
    FolderIcon,
    EnvelopeIcon,
    UserGroupIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    Cog6ToothIcon,
    QuestionMarkCircleIcon,
    ArrowLeftOnRectangleIcon,
    XMarkIcon,
} from '@heroicons/react/24/outline';
import { clsx } from 'clsx';
import { useAuth } from '@/hooks/useAuth';
import { NAVIGATION_ITEMS } from '@/utils/constants';

const iconMap = {
    HomeIcon,
    FolderIcon,
    EnvelopeIcon,
    UserGroupIcon,
};

const Sidebar = ({ open, mobileOpen, onToggle, onMobileClose }) => {
    const { user, logout, hasAllPermissions } = useAuth();

    const navItems = NAVIGATION_ITEMS.filter(item =>
        !item.permissions || hasAllPermissions(item.permissions)
    );

    const bottomNavItems = [
        {
            name: 'Settings',
            href: '/settings',
            icon: Cog6ToothIcon,
            color: 'text-gray-600',
        },
        {
            name: 'Help',
            href: '/help',
            icon: QuestionMarkCircleIcon,
            color: 'text-gray-600',
        },
    ];

    return (
        <>
            {/* Desktop sidebar */}
            <motion.aside
                initial={false}
                animate={{ width: open ? 256 : 64 }}
                transition={{ duration: 0.2 }}
                className="hidden lg:flex flex-col bg-white border-r border-gray-200 relative"
            >
                {/* Logo/Brand */}
                <div className="h-16 flex items-center justify-between px-4 border-b border-gray-200">
                    <AnimatePresence mode="wait">
                        {open ? (
                            <motion.div
                                key="logo-full"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="flex items-center"
                            >
                                <div className="w-8 h-8 bg-primary-600 rounded flex items-center justify-center text-white font-bold">
                                    M
                                </div>
                                <span className="ml-2 text-lg font-semibold text-gray-900">
                                    M365 Platform
                                </span>
                            </motion.div>
                        ) : (
                            <motion.div
                                key="logo-mini"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="w-8 h-8 bg-primary-600 rounded flex items-center justify-center text-white font-bold"
                            >
                                M
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Toggle button */}
                <button
                    onClick={onToggle}
                    className="absolute -right-3 top-20 w-6 h-6 bg-white border border-gray-300 rounded-full flex items-center justify-center hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                    {open ? (
                        <ChevronLeftIcon className="w-3 h-3 text-gray-600" />
                    ) : (
                        <ChevronRightIcon className="w-3 h-3 text-gray-600" />
                    )}
                </button>

                {/* Navigation */}
                <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
                    {navItems.map((item) => {
                        const Icon = iconMap[item.icon];
                        return (
                            <NavLink
                                key={item.id}
                                to={item.href}
                                className={({ isActive }) =>
                                    clsx(
                                        'group flex items-center px-2 py-2 text-sm font-medium rounded-md transition-colors',
                                        isActive
                                            ? 'bg-primary-50 text-primary-700'
                                            : 'text-gray-700 hover:text-gray-900 hover:bg-gray-50'
                                    )
                                }
                            >
                                <Icon
                                    className={clsx(
                                        'flex-shrink-0 w-6 h-6',
                                        open ? 'mr-3' : 'mr-0'
                                    )}
                                />
                                <AnimatePresence>
                                    {open && (
                                        <motion.span
                                            initial={{ opacity: 0, width: 0 }}
                                            animate={{ opacity: 1, width: 'auto' }}
                                            exit={{ opacity: 0, width: 0 }}
                                            transition={{ duration: 0.2 }}
                                            className="truncate"
                                        >
                                            {item.name}
                                        </motion.span>
                                    )}
                                </AnimatePresence>
                            </NavLink>
                        );
                    })}
                </nav>

                {/* Bottom section */}
                <div className="border-t border-gray-200 p-2">
                    {/* User info */}
                    <div className={clsx(
                        'flex items-center px-2 py-2 mb-2 rounded-md',
                        open ? 'bg-gray-50' : ''
                    )}>
                        <div className="flex-shrink-0">
                            <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white text-sm font-medium">
                                {user?.displayName?.charAt(0).toUpperCase() || 'U'}
                            </div>
                        </div>
                        <AnimatePresence>
                            {open && (
                                <motion.div
                                    initial={{ opacity: 0, width: 0 }}
                                    animate={{ opacity: 1, width: 'auto' }}
                                    exit={{ opacity: 0, width: 0 }}
                                    className="ml-3 min-w-0"
                                >
                                    <p className="text-sm font-medium text-gray-900 truncate">
                                        {user?.displayName}
                                    </p>
                                    <p className="text-xs text-gray-500 truncate">
                                        {user?.email}
                                    </p>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Bottom nav items */}
                    <div className="space-y-1">
                        {bottomNavItems.map((item) => (
                            <NavLink
                                key={item.name}
                                to={item.href}
                                className="group flex items-center px-2 py-2 text-sm font-medium text-gray-700 rounded-md hover:text-gray-900 hover:bg-gray-50"
                            >
                                <item.icon className={clsx(
                                    'flex-shrink-0 w-6 h-6',
                                    open ? 'mr-3' : 'mr-0'
                                )} />
                                <AnimatePresence>
                                    {open && (
                                        <motion.span
                                            initial={{ opacity: 0, width: 0 }}
                                            animate={{ opacity: 1, width: 'auto' }}
                                            exit={{ opacity: 0, width: 0 }}
                                            className="truncate"
                                        >
                                            {item.name}
                                        </motion.span>
                                    )}
                                </AnimatePresence>
                            </NavLink>
                        ))}

                        {/* Logout button */}
                        <button
                            onClick={logout}
                            className="w-full group flex items-center px-2 py-2 text-sm font-medium text-gray-700 rounded-md hover:text-gray-900 hover:bg-gray-50"
                        >
                            <ArrowLeftOnRectangleIcon className={clsx(
                                'flex-shrink-0 w-6 h-6',
                                open ? 'mr-3' : 'mr-0'
                            )} />
                            <AnimatePresence>
                                {open && (
                                    <motion.span
                                        initial={{ opacity: 0, width: 0 }}
                                        animate={{ opacity: 1, width: 'auto' }}
                                        exit={{ opacity: 0, width: 0 }}
                                        className="truncate"
                                    >
                                        Logout
                                    </motion.span>
                                )}
                            </AnimatePresence>
                        </button>
                    </div>
                </div>
            </motion.aside>

            {/* Mobile sidebar */}
            <AnimatePresence>
                {mobileOpen && (
                    <motion.aside
                        initial={{ x: -256 }}
                        animate={{ x: 0 }}
                        exit={{ x: -256 }}
                        transition={{ type: 'tween', duration: 0.2 }}
                        className="fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 lg:hidden"
                    >
                        {/* Header */}
                        <div className="h-16 flex items-center justify-between px-4 border-b border-gray-200">
                            <div className="flex items-center">
                                <div className="w-8 h-8 bg-primary-600 rounded flex items-center justify-center text-white font-bold">
                                    M
                                </div>
                                <span className="ml-2 text-lg font-semibold text-gray-900">
                                    M365 Platform
                                </span>
                            </div>
                            <button
                                onClick={onMobileClose}
                                className="p-1 rounded-md hover:bg-gray-100"
                            >
                                <XMarkIcon className="w-6 h-6 text-gray-600" />
                            </button>
                        </div>

                        {/* Navigation */}
                        <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
                            {navItems.map((item) => {
                                const Icon = iconMap[item.icon];
                                return (
                                    <NavLink
                                        key={item.id}
                                        to={item.href}
                                        onClick={onMobileClose}
                                        className={({ isActive }) =>
                                            clsx(
                                                'group flex items-center px-2 py-2 text-sm font-medium rounded-md transition-colors',
                                                isActive
                                                    ? 'bg-primary-50 text-primary-700'
                                                    : 'text-gray-700 hover:text-gray-900 hover:bg-gray-50'
                                            )
                                        }
                                    >
                                        <Icon className="mr-3 flex-shrink-0 w-6 h-6" />
                                        <span className="truncate">{item.name}</span>
                                    </NavLink>
                                );
                            })}
                        </nav>

                        {/* Bottom section */}
                        <div className="border-t border-gray-200 p-2">
                            {/* User info */}
                            <div className="flex items-center px-2 py-2 mb-2 bg-gray-50 rounded-md">
                                <div className="flex-shrink-0">
                                    <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white text-sm font-medium">
                                        {user?.displayName?.charAt(0).toUpperCase() || 'U'}
                                    </div>
                                </div>
                                <div className="ml-3 min-w-0">
                                    <p className="text-sm font-medium text-gray-900 truncate">
                                        {user?.displayName}
                                    </p>
                                    <p className="text-xs text-gray-500 truncate">
                                        {user?.email}
                                    </p>
                                </div>
                            </div>

                            {/* Bottom nav items */}
                            <div className="space-y-1">
                                {bottomNavItems.map((item) => (
                                    <NavLink
                                        key={item.name}
                                        to={item.href}
                                        onClick={onMobileClose}
                                        className="group flex items-center px-2 py-2 text-sm font-medium text-gray-700 rounded-md hover:text-gray-900 hover:bg-gray-50"
                                    >
                                        <item.icon className="mr-3 flex-shrink-0 w-6 h-6" />
                                        <span className="truncate">{item.name}</span>
                                    </NavLink>
                                ))}

                                {/* Logout button */}
                                <button
                                    onClick={() => {
                                        logout();
                                        onMobileClose();
                                    }}
                                    className="w-full group flex items-center px-2 py-2 text-sm font-medium text-gray-700 rounded-md hover:text-gray-900 hover:bg-gray-50"
                                >
                                    <ArrowLeftOnRectangleIcon className="mr-3 flex-shrink-0 w-6 h-6" />
                                    <span className="truncate">Logout</span>
                                </button>
                            </div>
                        </div>
                    </motion.aside>
                )}
            </AnimatePresence>
        </>
    );
};

export default Sidebar;