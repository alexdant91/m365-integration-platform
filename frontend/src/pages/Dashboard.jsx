import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    FolderIcon,
    EnvelopeIcon,
    UserGroupIcon,
    DocumentIcon,
    CalendarIcon,
    ChartBarIcon,
    ArrowUpIcon,
    ArrowDownIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '@/hooks/useAuth';
import { useDrives, useMailFolders, useTeams } from '@/hooks/useGraph';
import { formatDate, formatFileSize } from '@/utils/helpers';
import LoadingSpinner from '@/components/common/LoadingSpinner';

const Dashboard = () => {
    const { user } = useAuth();
    const [greeting, setGreeting] = useState('');

    // Fetch data
    const { data: drives, isLoading: drivesLoading } = useDrives();
    const { data: mailFolders, isLoading: mailLoading } = useMailFolders();
    const { data: teams, isLoading: teamsLoading } = useTeams();

    // Set greeting based on time
    useEffect(() => {
        const hour = new Date().getHours();
        if (hour < 12) setGreeting('Good morning');
        else if (hour < 18) setGreeting('Good afternoon');
        else setGreeting('Good evening');
    }, []);

    // Calculate stats
    const stats = [
        {
            name: 'Total Files',
            value: drives?.drives?.reduce((acc, drive) => acc + (drive.quota?.used || 0), 0) || 0,
            formatter: (val) => formatFileSize(val),
            icon: DocumentIcon,
            color: 'bg-blue-500',
            change: '+12%',
            changeType: 'increase',
        },
        {
            name: 'Unread Emails',
            value: mailFolders?.folders?.find(f => f.displayName === 'Inbox')?.unreadItemCount || 0,
            icon: EnvelopeIcon,
            color: 'bg-red-500',
            change: '-5%',
            changeType: 'decrease',
        },
        {
            name: 'Active Teams',
            value: teams?.teams?.length || 0,
            icon: UserGroupIcon,
            color: 'bg-purple-500',
            change: '+2',
            changeType: 'increase',
        },
        {
            name: 'Meetings Today',
            value: 3, // This would come from calendar API
            icon: CalendarIcon,
            color: 'bg-green-500',
            change: '0',
            changeType: 'neutral',
        },
    ];

    // Quick actions
    const quickActions = [
        {
            name: 'New Document',
            href: '/sharepoint/new/document',
            icon: DocumentIcon,
            color: 'text-office-word',
            bgColor: 'bg-blue-50',
        },
        {
            name: 'Compose Email',
            href: '/outlook/compose',
            icon: EnvelopeIcon,
            color: 'text-outlook-blue',
            bgColor: 'bg-blue-50',
        },
        {
            name: 'Start Meeting',
            href: '/teams/meeting/new',
            icon: UserGroupIcon,
            color: 'text-teams-purple',
            bgColor: 'bg-purple-50',
        },
        {
            name: 'Upload Files',
            href: '/sharepoint/upload',
            icon: FolderIcon,
            color: 'text-sharepoint-green',
            bgColor: 'bg-green-50',
        },
    ];

    // Recent items (mock data for now)
    const recentItems = [
        {
            id: 1,
            name: 'Q4 Sales Report.xlsx',
            type: 'Excel',
            modified: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
            modifiedBy: 'John Doe',
            icon: '📊',
        },
        {
            id: 2,
            name: 'Product Roadmap.pptx',
            type: 'PowerPoint',
            modified: new Date(Date.now() - 5 * 60 * 60 * 1000), // 5 hours ago
            modifiedBy: 'Jane Smith',
            icon: '📽️',
        },
        {
            id: 3,
            name: 'Meeting Notes.docx',
            type: 'Word',
            modified: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
            modifiedBy: 'You',
            icon: '📄',
        },
    ];

    const isLoading = drivesLoading || mailLoading || teamsLoading;

    return (
        <div className="p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-gray-900">
                    {greeting}, {user?.givenName || user?.displayName || 'User'}!
                </h1>
                <p className="mt-1 text-sm text-gray-600">
                    {formatDate(new Date(), 'full')}
                </p>
            </div>

            {/* Stats */}
            {isLoading ? (
                <div className="mb-8 flex justify-center">
                    <LoadingSpinner size="lg" />
                </div>
            ) : (
                <div className="mb-8">
                    <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        {stats.map((stat, index) => (
                            <motion.div
                                key={stat.name}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, delay: index * 0.1 }}
                                className="relative bg-white pt-5 px-4 pb-12 sm:pt-6 sm:px-6 shadow rounded-lg overflow-hidden"
                            >
                                <dt>
                                    <div className={`absolute rounded-md p-3 ${stat.color}`}>
                                        <stat.icon className="h-6 w-6 text-white" aria-hidden="true" />
                                    </div>
                                    <p className="ml-16 text-sm font-medium text-gray-500 truncate">
                                        {stat.name}
                                    </p>
                                </dt>
                                <dd className="ml-16 pb-6 flex items-baseline sm:pb-7">
                                    <p className="text-2xl font-semibold text-gray-900">
                                        {stat.formatter ? stat.formatter(stat.value) : stat.value}
                                    </p>
                                    <p className={`ml-2 flex items-baseline text-sm font-semibold ${stat.changeType === 'increase'
                                            ? 'text-green-600'
                                            : stat.changeType === 'decrease'
                                                ? 'text-red-600'
                                                : 'text-gray-500'
                                        }`}>
                                        {stat.changeType === 'increase' ? (
                                            <ArrowUpIcon className="self-center flex-shrink-0 h-3 w-3 text-green-500" />
                                        ) : stat.changeType === 'decrease' ? (
                                            <ArrowDownIcon className="self-center flex-shrink-0 h-3 w-3 text-red-500" />
                                        ) : null}
                                        <span className="ml-1">{stat.change}</span>
                                    </p>
                                    <div className="absolute bottom-0 inset-x-0 bg-gray-50 px-4 py-4 sm:px-6">
                                        <div className="text-sm">
                                            <a href="#" className="font-medium text-primary-600 hover:text-primary-500">
                                                View all<span className="sr-only"> {stat.name} stats</span>
                                            </a>
                                        </div>
                                    </div>
                                </dd>
                            </motion.div>
                        ))}
                    </dl>
                </div>
            )}

            {/* Quick Actions and Recent Items */}
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                {/* Quick Actions */}
                <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.4 }}
                    className="bg-white shadow rounded-lg"
                >
                    <div className="px-4 py-5 sm:p-6">
                        <h3 className="text-lg leading-6 font-medium text-gray-900">
                            Quick Actions
                        </h3>
                        <div className="mt-5 grid grid-cols-2 gap-3">
                            {quickActions.map((action) => (
                                <Link
                                    key={action.name}
                                    to={action.href}
                                    className={`relative rounded-lg border border-gray-300 ${action.bgColor} px-6 py-5 shadow-sm flex items-center space-x-3 hover:border-gray-400 focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-primary-500`}
                                >
                                    <div className="flex-shrink-0">
                                        <action.icon className={`h-6 w-6 ${action.color}`} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <span className="absolute inset-0" aria-hidden="true" />
                                        <p className="text-sm font-medium text-gray-900">
                                            {action.name}
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                </motion.div>

                {/* Recent Files */}
                <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.5 }}
                    className="bg-white shadow rounded-lg"
                >
                    <div className="px-4 py-5 sm:p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg leading-6 font-medium text-gray-900">
                                Recent Files
                            </h3>
                            <Link
                                to="/sharepoint"
                                className="text-sm font-medium text-primary-600 hover:text-primary-500"
                            >
                                View all
                            </Link>
                        </div>
                        <div className="flow-root">
                            <ul className="-my-5 divide-y divide-gray-200">
                                {recentItems.map((item) => (
                                    <li key={item.id} className="py-4">
                                        <div className="flex items-center space-x-4">
                                            <div className="flex-shrink-0">
                                                <span className="text-2xl">{item.icon}</span>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-gray-900 truncate">
                                                    {item.name}
                                                </p>
                                                <p className="text-sm text-gray-500">
                                                    Modified {formatDate(item.modified, 'relative')} by {item.modifiedBy}
                                                </p>
                                            </div>
                                            <div>
                                                <a
                                                    href="#"
                                                    className="inline-flex items-center shadow-sm px-2.5 py-0.5 border border-gray-300 text-sm leading-5 font-medium rounded-full text-gray-700 bg-white hover:bg-gray-50"
                                                >
                                                    Open
                                                </a>
                                            </div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </motion.div>
            </div>

            {/* Activity Chart */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.6 }}
                className="mt-8 bg-white shadow rounded-lg"
            >
                <div className="px-4 py-5 sm:p-6">
                    <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                        Activity Overview
                    </h3>
                    <div className="h-64 flex items-center justify-center bg-gray-50 rounded">
                        <div className="text-center">
                            <ChartBarIcon className="mx-auto h-12 w-12 text-gray-400" />
                            <p className="mt-2 text-sm text-gray-500">
                                Activity chart will be displayed here
                            </p>
                        </div>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};

export default Dashboard;