/**
 * Inventory Pro - Cryptographic Utilities
 * Secure password hashing using Web Crypto API
 */
'use strict';

const CryptoUtils = {
    /**
     * Hash a password using SHA-256 with salt
     * @param {string} password - Plain text password
     * @param {string} [salt] - Optional salt (generated if not provided)
     * @returns {Promise<Object>} Hash and salt
     */
    async hashPassword(password, salt = null) {
        if (!password || typeof password !== 'string') {
            throw new Error('Invalid password');
        }

        const encoder = new TextEncoder();
        
        // Generate salt if not provided
        const saltValue = salt || this.generateSalt();
        
        // Combine password and salt
        const data = encoder.encode(password + saltValue);
        
        // Hash using SHA-256
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        
        return {
            hash: hashHex,
            salt: saltValue
        };
    },

    /**
     * Verify a password against a stored hash
     * @param {string} password - Plain text password to verify
     * @param {string} storedHash - Stored hash value
     * @param {string} salt - Salt used for hashing
     * @returns {Promise<boolean>} Is password valid
     */
    async verifyPassword(password, storedHash, salt) {
        try {
            const result = await this.hashPassword(password, salt);
            return result.hash === storedHash;
        } catch (error) {
            console.error('Password verification failed:', error);
            return false;
        }
    },

    /**
     * Generate a random salt
     * @returns {string} Random salt hex string
     */
    generateSalt() {
        const array = new Uint8Array(16);
        crypto.getRandomValues(array);
        return Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('');
    },

    /**
     * Generate secure random token
     * @param {number} length - Token length in bytes
     * @returns {string} Random token hex string
     */
    generateToken(length = 32) {
        const array = new Uint8Array(length);
        crypto.getRandomValues(array);
        return Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('');
    }
};

// Export for module systems and browser globals
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CryptoUtils;
} else {
    window.CryptoUtils = CryptoUtils;
}
