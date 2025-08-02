import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useAuthStore } from './store/authStore';
import { useSocketConnection } from './hooks/useSocket';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import SharePoint from './pages/SharePoint';
import Outlook from './pages/Outlook';
import Teams from './pages/Teams';
import AuthCallback from './pages/AuthCallback';

// Components
import Layout from './components/layout/Layout';
import ProtectedRoute from './components/common/ProtectedRoute';
import LoadingSpinner from './components/common/LoadingSpinner';
import ErrorBoundary from './components/common/ErrorBoundary';

function App() {
    const location = useLocation();
    const { isAuthenticated, isLoading, checkAuth } = useAuthStore();

    // Initialize socket connection
    useSocketConnection();

    // Check authentication on mount
    useEffect(() => {
        checkAuth();
    }, [checkAuth]);

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <LoadingSpinner size="lg" />
            </div>
        );
    }

    return (
        <ErrorBoundary>
            <AnimatePresence mode="wait">
                <Routes location={location} key={location.pathname}>
                    {/* Public routes */}
                    <Route
                        path="/login"
                        element={
                            isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />
                        }
                    />
                    <Route path="/auth/callback" element={<AuthCallback />} />
                    <Route path="/auth/error" element={<Login />} />

                    {/* Protected routes */}
                    <Route
                        path="/"
                        element={
                            <ProtectedRoute>
                                <Layout />
                            </ProtectedRoute>
                        }
                    >
                        <Route index element={<Navigate to="/dashboard" replace />} />
                        <Route path="dashboard" element={<Dashboard />} />
                        <Route path="sharepoint/*" element={<SharePoint />} />
                        <Route path="outlook/*" element={<Outlook />} />
                        <Route path="teams/*" element={<Teams />} />
                    </Route>

                    {/* 404 */}
                    <Route
                        path="*"
                        element={
                            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                                <div className="text-center">
                                    <h1 className="text-6xl font-bold text-gray-900">404</h1>
                                    <p className="mt-2 text-lg text-gray-600">Page not found</p>
                                    <a
                                        href="/dashboard"
                                        className="mt-4 inline-block px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
                                    >
                                        Go to Dashboard
                                    </a>
                                </div>
                            </div>
                        }
                    />
                </Routes>
            </AnimatePresence>
        </ErrorBoundary>
    );
}

export default App;