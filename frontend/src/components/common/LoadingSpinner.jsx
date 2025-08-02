import { clsx } from 'clsx';

const LoadingSpinner = ({ size = 'md', className = '' }) => {
    const sizeClasses = {
        sm: 'w-4 h-4',
        md: 'w-8 h-8',
        lg: 'w-12 h-12',
        xl: 'w-16 h-16',
    };

    return (
        <div className={clsx('flex items-center justify-center', className)}>
            <svg
                className={clsx(
                    'animate-spin text-primary-600',
                    sizeClasses[size]
                )}
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
            >
                <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                />
                <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
            </svg>
        </div>
    );
};

export const LoadingOverlay = ({ message = 'Loading...' }) => {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-sm">
            <div className="text-center">
                <LoadingSpinner size="lg" />
                {message && (
                    <p className="mt-4 text-sm text-gray-600">{message}</p>
                )}
            </div>
        </div>
    );
};

export const LoadingCard = ({ message = 'Loading...' }) => {
    return (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
            <div className="text-center">
                <LoadingSpinner size="lg" />
                {message && (
                    <p className="mt-4 text-sm text-gray-600">{message}</p>
                )}
            </div>
        </div>
    );
};

export const InlineLoading = ({ message = 'Loading...' }) => {
    return (
        <div className="flex items-center space-x-2">
            <LoadingSpinner size="sm" />
            {message && (
                <span className="text-sm text-gray-600">{message}</span>
            )}
        </div>
    );
};

export default LoadingSpinner;