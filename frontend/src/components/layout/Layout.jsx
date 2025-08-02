import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Sidebar from './Sidebar';
import Header from './Header';
import { useAuth } from '@/hooks/useAuth';
import { useRealtimeNotifications } from '@/hooks/useSocket';
import { useLocalStorage } from '@/hooks/useLocalStorage';

const Layout = () => {
    const { user } = useAuth();
    const [sidebarOpen, setSidebarOpen] = useLocalStorage('sidebarOpen', true);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    // Enable real-time notifications
    useRealtimeNotifications();

    return (
        <div className="flex h-screen bg-gray-50 overflow-hidden">
            {/* Mobile sidebar backdrop */}
            <AnimatePresence>
                {mobileMenuOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-40 bg-black/50 lg:hidden"
                        onClick={() => setMobileMenuOpen(false)}
                    />
                )}
            </AnimatePresence>

            {/* Sidebar */}
            <Sidebar
                open={sidebarOpen}
                mobileOpen={mobileMenuOpen}
                onToggle={() => setSidebarOpen(!sidebarOpen)}
                onMobileClose={() => setMobileMenuOpen(false)}
            />

            {/* Main content */}
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <Header
                    user={user}
                    onMenuClick={() => setMobileMenuOpen(true)}
                />

                {/* Page content */}
                <main className="flex-1 overflow-hidden">
                    <motion.div
                        key={location.pathname}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.2 }}
                        className="h-full"
                    >
                        <Outlet />
                    </motion.div>
                </main>
            </div>
        </div>
    );
};

export default Layout;