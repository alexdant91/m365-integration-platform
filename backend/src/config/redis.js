import Redis from 'ioredis';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env') });

/**
 * Redis client configuration
 * Used for caching tokens, session data, and temporary data
 */
class RedisClient {
    constructor() {
        this.client = new Redis({
            host: process.env.REDIS_HOST || 'localhost',
            port: process.env.REDIS_PORT || 6379,
            password: process.env.REDIS_PASSWORD || undefined,
            retryStrategy: (times) => {
                const delay = Math.min(times * 50, 2000);
                return delay;
            },
            maxRetriesPerRequest: 3,
        });

        // Error handling
        this.client.on('error', (err) => {
            console.error('Redis Client Error:', err);
        });

        this.client.on('connect', () => {
            console.log('Redis Client Connected');
        });

        this.client.on('ready', () => {
            console.log('Redis Client Ready');
        });
    }

    /**
     * Store user tokens with TTL
     * @param {string} userId - User ID
     * @param {object} tokens - Access and refresh tokens
     * @param {number} ttl - Time to live in seconds
     */
    async setUserTokens(userId, tokens, ttl = 3600) {
        const key = `tokens:${userId}`;
        await this.client.setex(key, ttl, JSON.stringify(tokens));
    }

    /**
     * Get user tokens
     * @param {string} userId - User ID
     * @returns {object|null} Tokens object or null
     */
    async getUserTokens(userId) {
        const key = `tokens:${userId}`;
        const data = await this.client.get(key);
        return data ? JSON.parse(data) : null;
    }

    /**
     * Delete user tokens
     * @param {string} userId - User ID
     */
    async deleteUserTokens(userId) {
        const key = `tokens:${userId}`;
        await this.client.del(key);
    }

    /**
     * Store subscription data
     * @param {string} subscriptionId - Subscription ID
     * @param {object} data - Subscription data
     * @param {number} ttl - Time to live in seconds
     */
    async setSubscription(subscriptionId, data, ttl = 86400) {
        const key = `subscription:${subscriptionId}`;
        await this.client.setex(key, ttl, JSON.stringify(data));
    }

    /**
     * Get subscription data
     * @param {string} subscriptionId - Subscription ID
     * @returns {object|null} Subscription data or null
     */
    async getSubscription(subscriptionId) {
        const key = `subscription:${subscriptionId}`;
        const data = await this.client.get(key);
        return data ? JSON.parse(data) : null;
    }

    /**
     * Cache file metadata
     * @param {string} userId - User ID
     * @param {string} fileId - File ID
     * @param {object} metadata - File metadata
     * @param {number} ttl - Time to live in seconds
     */
    async cacheFileMetadata(userId, fileId, metadata, ttl = 300) {
        const key = `file:${userId}:${fileId}`;
        await this.client.setex(key, ttl, JSON.stringify(metadata));
    }

    /**
     * Get cached file metadata
     * @param {string} userId - User ID
     * @param {string} fileId - File ID
     * @returns {object|null} File metadata or null
     */
    async getCachedFileMetadata(userId, fileId) {
        const key = `file:${userId}:${fileId}`;
        const data = await this.client.get(key);
        return data ? JSON.parse(data) : null;
    }

    /**
     * Store session data
     * @param {string} sessionId - Session ID
     * @param {object} data - Session data
     * @param {number} ttl - Time to live in seconds
     */
    async setSession(sessionId, data, ttl = 86400) {
        const key = `session:${sessionId}`;
        await this.client.setex(key, ttl, JSON.stringify(data));
    }

    /**
     * Get session data
     * @param {string} sessionId - Session ID
     * @returns {object|null} Session data or null
     */
    async getSession(sessionId) {
        const key = `session:${sessionId}`;
        const data = await this.client.get(key);
        return data ? JSON.parse(data) : null;
    }

    /**
     * Publish message to channel
     * @param {string} channel - Channel name
     * @param {object} message - Message data
     */
    async publish(channel, message) {
        await this.client.publish(channel, JSON.stringify(message));
    }

    /**
     * Subscribe to channel
     * @param {string} channel - Channel name
     * @param {function} callback - Callback function
     */
    async subscribe(channel, callback) {
        const subscriber = this.client.duplicate();
        await subscriber.subscribe(channel);
        subscriber.on('message', (ch, message) => {
            if (ch === channel) {
                callback(JSON.parse(message));
            }
        });
        return subscriber;
    }

    /**
     * Close Redis connection
     */
    async close() {
        await this.client.quit();
    }
}

// Export singleton instance
export const redisClient = new RedisClient();
export default redisClient;