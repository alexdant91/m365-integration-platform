import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import LoadingSpinner from '@/components/common/LoadingSpinner';

const AuthCallback = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { handleCallback } = useAuthStore();
    const [error, setError] = useState(null);

    useEffect(() => {
        const processCallback = async () => {
            try {
                // Get token from URL params
                const token = searchParams.get('token');
                const error = searchParams.get('error');

                if (error) {
                    setError(decodeURIComponent(error));
                    setTimeout(() => {
                        navigate('/login', {
                            state: { error: decodeURIComponent(error) }
                        });
                    }, 3000);
                    return;
                }

                if (!token) {
                    setError('No authentication token received');
                    setTimeout(() => {
                        navigate('/login', {
                            state: { error: 'Authentication failed' }
                        });
                    }, 3000);
                    return;
                }

                // Process the callback
                const success = await handleCallback(token);

                if (success) {
                    // Redirect to dashboard or intended destination
                    const redirectTo = localStorage.getItem('authRedirect') || '/dashboard';
                    localStorage.removeItem('authRedirect');
                    navigate(redirectTo, { replace: true });
                } else {
                    setError('Failed to process authentication');
                    setTimeout(() => {
                        navigate('/login', {
                            state: { error: 'Authentication processing failed' }
                        });
                    }, 3000);
                }
            } catch (err) {
                console.error('Auth callback error:', err);
                setError(err.message || 'Authentication failed');
                setTimeout(() => {
                    navigate('/login', {
                        state: { error: err.message || 'Authentication failed' }
                    });
                }, 3000);
            }
        };

        processCallback();
    }, [searchParams, handleCallback, navigate]);

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
                    <div className="text-center">
                        {error ? (
                            <>
                                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
                                    <svg
                                        className="h-6 w-6 text-red-600"
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                        />
                                    </svg>
                                </div>
                                <h2 className="mt-4 text-lg font-medium text-gray-900">
                                    Authentication Failed
                                </h2>
                                <p className="mt-2 text-sm text-gray-600">
                                    {error}
                                </p>
                                <p className="mt-4 text-xs text-gray-500">
                                    Redirecting to login page...
                                </p>
                            </>
                        ) : (
                            <>
                                <LoadingSpinner size="lg" />
                                <h2 className="mt-4 text-lg font-medium text-gray-900">
                                    Completing sign in...
                                </h2>
                                <p className="mt-2 text-sm text-gray-600">
                                    Please wait while we set up your account
                                </p>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AuthCallback;