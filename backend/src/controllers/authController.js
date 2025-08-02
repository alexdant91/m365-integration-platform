import jwt from 'jsonwebtoken';
import { msalClient, authConfig, getAllScopes } from '../config/m365.js';
import User from '../models/User.js';
import Token from '../models/Token.js';
import redisClient from '../config/redis.js';
import graphService from '../services/graphService.js';

/**
 * Authentication controller
 * Handles Microsoft 365 OAuth flow and token management
 */
class AuthController {
    /**
     * Initiate authentication flow
     * Redirects user to Microsoft login
     */
    async login(req, res) {
        try {
            const authCodeUrlParameters = {
                scopes: getAllScopes(),
                redirectUri: authConfig.redirectUri,
                prompt: 'select_account',
                state: req.sessionID, // Use session ID as state for CSRF protection
            };

            const authUrl = await msalClient.getAuthCodeUrl(authCodeUrlParameters);
            res.redirect(authUrl);
        } catch (error) {
            console.error('Login error:', error);
            res.status(500).json({
                error: 'Failed to initiate login',
                message: error.message,
            });
        }
    }

    /**
     * Handle OAuth callback
     * Exchange authorization code for tokens
     */
    async callback(req, res) {
        try {
            const { code, state } = req.query;

            // Validate state for CSRF protection
            if (state !== req.sessionID) {
                return res.status(400).json({ error: 'Invalid state parameter' });
            }

            // Exchange code for tokens
            const tokenRequest = {
                code,
                scopes: getAllScopes(),
                redirectUri: authConfig.redirectUri,
            };

            const tokenResponse = await msalClient.acquireTokenByCode(tokenRequest);

            // Get user profile from Microsoft Graph
            const userProfile = await graphService.getUserProfile(tokenResponse.accessToken);

            // Create or update user in database
            const user = await User.findOrCreate({
                id: tokenResponse.uniqueId,
                ...userProfile,
                tenantId: tokenResponse.tenantId,
            });

            // Update granted scopes
            user.grantedScopes = tokenResponse.scopes;
            await user.save();

            // Store tokens in database
            const tokenData = {
                accessToken: tokenResponse.accessToken,
                refreshToken: tokenResponse.refreshToken,
                idToken: tokenResponse.idToken,
                expiresIn: tokenResponse.expiresOn
                    ? Math.floor((new Date(tokenResponse.expiresOn) - new Date()) / 1000)
                    : 3600,
                scope: tokenResponse.scopes.join(' '),
            };

            await Token.createOrUpdateToken(
                user._id,
                user.microsoftId,
                tokenData,
                {
                    ipAddress: req.ip,
                    userAgent: req.get('user-agent'),
                    source: 'login',
                }
            );

            // Store tokens in Redis for quick access
            await redisClient.setUserTokens(user._id.toString(), {
                accessToken: tokenResponse.accessToken,
                refreshToken: tokenResponse.refreshToken,
                expiresAt: tokenResponse.expiresOn,
            }, tokenData.expiresIn);

            // Generate JWT for frontend
            const jwtToken = jwt.sign(
                {
                    userId: user._id,
                    email: user.email,
                    displayName: user.displayName,
                },
                process.env.JWT_SECRET,
                { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
            );

            // Store JWT in Redis
            await redisClient.setSession(jwtToken, {
                userId: user._id.toString(),
                email: user.email,
            }, 7 * 24 * 60 * 60); // 7 days

            // Redirect to frontend with token
            const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
            res.redirect(`${frontendUrl}/auth/callback?token=${jwtToken}`);

        } catch (error) {
            console.error('Callback error:', error);
            const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
            res.redirect(`${frontendUrl}/auth/error?message=${encodeURIComponent(error.message)}`);
        }
    }

    /**
     * Refresh access token
     */
    async refreshToken(req, res) {
        try {
            const { userId } = req.user;

            // Get current token from database
            const tokenDoc = await Token.findValidToken(userId);
            if (!tokenDoc) {
                return res.status(401).json({ error: 'No valid refresh token found' });
            }

            // Use MSAL to refresh token
            const refreshTokenRequest = {
                refreshToken: tokenDoc.getRefreshToken(),
                scopes: getAllScopes(),
            };

            const tokenResponse = await msalClient.acquireTokenByRefreshToken(refreshTokenRequest);

            // Update tokens in database
            const tokenData = {
                accessToken: tokenResponse.accessToken,
                refreshToken: tokenResponse.refreshToken || tokenDoc.getRefreshToken(),
                idToken: tokenResponse.idToken,
                expiresIn: tokenResponse.expiresOn
                    ? Math.floor((new Date(tokenResponse.expiresOn) - new Date()) / 1000)
                    : 3600,
                scope: tokenResponse.scopes.join(' '),
            };

            await tokenDoc.updateTokens(tokenData, {
                ipAddress: req.ip,
                userAgent: req.get('user-agent'),
            });

            // Update Redis cache
            await redisClient.setUserTokens(userId.toString(), {
                accessToken: tokenResponse.accessToken,
                refreshToken: tokenData.refreshToken,
                expiresAt: tokenResponse.expiresOn,
            }, tokenData.expiresIn);

            res.json({
                success: true,
                expiresIn: tokenData.expiresIn,
            });

        } catch (error) {
            console.error('Token refresh error:', error);
            res.status(401).json({
                error: 'Failed to refresh token',
                message: error.message,
            });
        }
    }

    /**
     * Logout user
     */
    async logout(req, res) {
        try {
            const { userId } = req.user;

            // Revoke all user tokens
            await Token.revokeAllUserTokens(userId, 'User logout');

            // Clear Redis cache
            await redisClient.deleteUserTokens(userId.toString());

            // Clear session if exists
            if (req.session) {
                req.session.destroy();
            }

            // Get Microsoft logout URL
            const logoutUrl = `https://login.microsoftonline.com/${process.env.M365_TENANT_ID}/oauth2/v2.0/logout`;
            const postLogoutRedirectUri = `${process.env.FRONTEND_URL}/logout`;

            res.json({
                success: true,
                logoutUrl: `${logoutUrl}?post_logout_redirect_uri=${encodeURIComponent(postLogoutRedirectUri)}`,
            });

        } catch (error) {
            console.error('Logout error:', error);
            res.status(500).json({
                error: 'Failed to logout',
                message: error.message,
            });
        }
    }

    /**
     * Get current user profile
     */
    async getProfile(req, res) {
        try {
            const { userId } = req.user;

            const user = await User.findById(userId).select('-__v -cache');
            if (!user) {
                return res.status(404).json({ error: 'User not found' });
            }

            // Get fresh profile data from Microsoft Graph if needed
            try {
                const accessToken = await this.getValidAccessToken(userId);
                const freshProfile = await graphService.getUserProfile(accessToken);

                // Update user profile with fresh data
                Object.assign(user, {
                    displayName: freshProfile.displayName,
                    givenName: freshProfile.givenName,
                    surname: freshProfile.surname,
                    jobTitle: freshProfile.jobTitle,
                    department: freshProfile.department,
                    officeLocation: freshProfile.officeLocation,
                });

                await user.save();
            } catch (error) {
                console.warn('Could not refresh profile from Graph:', error.message);
            }

            res.json({
                user: user.toObject(),
                permissions: user.grantedScopes,
            });

        } catch (error) {
            console.error('Get profile error:', error);
            res.status(500).json({
                error: 'Failed to get profile',
                message: error.message,
            });
        }
    }

    /**
     * Update user preferences
     */
    async updatePreferences(req, res) {
        try {
            const { userId } = req.user;
            const { preferences } = req.body;

            const user = await User.findByIdAndUpdate(
                userId,
                { preferences },
                { new: true, runValidators: true }
            ).select('preferences');

            res.json({
                success: true,
                preferences: user.preferences,
            });

        } catch (error) {
            console.error('Update preferences error:', error);
            res.status(500).json({
                error: 'Failed to update preferences',
                message: error.message,
            });
        }
    }

    /**
     * Get valid access token for user
     * Refreshes if necessary
     */
    async getValidAccessToken(userId) {
        try {
            // Try Redis first
            const cachedTokens = await redisClient.getUserTokens(userId.toString());
            if (cachedTokens && new Date(cachedTokens.expiresAt) > new Date()) {
                return cachedTokens.accessToken;
            }

            // Get from database
            const tokenDoc = await Token.findValidToken(userId);
            if (!tokenDoc) {
                throw new Error('No valid token found');
            }

            // Check if expired
            if (!tokenDoc.isAccessTokenExpired()) {
                return tokenDoc.getAccessToken();
            }

            // Refresh token
            const refreshTokenRequest = {
                refreshToken: tokenDoc.getRefreshToken(),
                scopes: getAllScopes(),
            };

            const tokenResponse = await msalClient.acquireTokenByRefreshToken(refreshTokenRequest);

            // Update tokens
            const tokenData = {
                accessToken: tokenResponse.accessToken,
                refreshToken: tokenResponse.refreshToken || tokenDoc.getRefreshToken(),
                idToken: tokenResponse.idToken,
                expiresIn: tokenResponse.expiresOn
                    ? Math.floor((new Date(tokenResponse.expiresOn) - new Date()) / 1000)
                    : 3600,
                scope: tokenResponse.scopes.join(' '),
            };

            await tokenDoc.updateTokens(tokenData);

            // Update Redis
            await redisClient.setUserTokens(userId.toString(), {
                accessToken: tokenResponse.accessToken,
                refreshToken: tokenData.refreshToken,
                expiresAt: tokenResponse.expiresOn,
            }, tokenData.expiresIn);

            return tokenResponse.accessToken;

        } catch (error) {
            console.error('Get valid access token error:', error);
            throw error;
        }
    }
}

export default new AuthController();