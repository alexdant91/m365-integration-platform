import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import session from 'express-session';
import { createServer } from 'http';

// Import configurations
import { connectDB } from './config/database.js';
import configureSocketIO from './config/socketio.js';

// Import middleware
import {
    notFound,
    errorHandler,
    requestLogger,
    securityHeaders
} from './middleware/errorHandler.js';
import { attachSocketIO } from './middleware/auth.js';

// Import routes
import authRoutes from './routes/auth.js';
import filesRoutes from './routes/files.js';
import mailRoutes from './routes/mail.js';
import teamsRoutes from './routes/teams.js';
import subscriptionsRoutes from './routes/subscriptions.js';

// Import scheduled jobs
import './utils/scheduledJobs.js';

// Create Express app
const app = express();

// Create HTTP server
const httpServer = createServer(app);

// Configure Socket.IO
const io = configureSocketIO(httpServer);

// Trust proxy
app.set('trust proxy', 1);

// Security middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com"],
            imgSrc: ["'self'", "data:", "https:", "blob:"],
            connectSrc: ["'self'", "https://graph.microsoft.com", "wss:", "ws:"],
            frameSrc: ["'self'", "https://*.microsoft.com", "https://*.office.com"],
        },
    },
    crossOriginEmbedderPolicy: false, // Required for Office Online integration
}));

// CORS configuration
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['X-Token-Health', 'X-Token-Expires-In', 'X-Token-Warning'],
}));

// Compression
app.use(compression());

// Body parsing
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
    },
}));

// Request logging
app.use(requestLogger);

// Security headers
app.use(securityHeaders);

// Attach Socket.IO to requests
app.use(attachSocketIO(io));

// Health check
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV,
    });
});

// API routes
app.use('/api/m365/auth', authRoutes);
app.use('/api/m365/files', filesRoutes);
app.use('/api/m365/mail', mailRoutes);
app.use('/api/m365/teams', teamsRoutes);
app.use('/api/m365/subscriptions', subscriptionsRoutes);

// Webhook endpoint (outside of auth)
app.post('/api/webhooks/notifications', (req, res, next) => {
    // Forward to subscription controller
    req.url = '/api/m365/subscriptions/notifications';
    subscriptionsRoutes.handle(req, res, next);
});

// 404 handler
app.use(notFound);

// Error handler
app.use(errorHandler);

// Connect to database
const initializeApp = async () => {
    try {
        await connectDB();
        console.log('Application initialized successfully');
    } catch (error) {
        console.error('Failed to initialize application:', error);
        process.exit(1);
    }
};

// Initialize app
initializeApp();

// Export app and server
export { app, httpServer, io };