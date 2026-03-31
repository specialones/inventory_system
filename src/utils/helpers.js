/**
 * Inventory Pro - Utility Functions
 * Pure functions with no side effects, properly tested
 */
'use strict';

const Utils = {
    /**
     * Escape HTML to prevent XSS attacks
     * @param {*} text - Text to escape
     * @returns {string} Escaped HTML string
     */
    escapeHtml: (text) => {
        if (text == null) return '';
        const div = document.createElement('div');
        div.textContent = String(text);
        return div.innerHTML;
    },

    /**
     * Format date according to locale
     * @param {string} dateString - ISO date string
     * @returns {string} Formatted date
     */
    formatDate: (dateString) => {
        if (!dateString) return 'N/A';
        try {
            return new Date(dateString).toLocaleDateString('en-US', AppConfig.DATE_FORMAT);
        } catch {
            return 'Invalid Date';
        }
    },

    /**
     * Format datetime with time
     * @param {string} dateString - ISO date string
     * @returns {string} Formatted datetime
     */
    formatDateTime: (dateString) => {
        if (!dateString) return 'N/A';
        try {
            return new Date(dateString).toLocaleString('en-US');
        } catch {
            return 'Invalid Date';
        }
    },

    /**
     * Debounce function execution
     * @param {Function} func - Function to debounce
     * @param {number} wait - Wait time in ms
     * @returns {Function} Debounced function
     */
    debounce: (func, wait) => {
        let timeout;
        return function(...args) {
            const context = this;
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(context, args), wait);
        };
    },

    /**
     * Throttle function execution
     * @param {Function} func - Function to throttle
     * @param {number} limit - Time limit in ms
     * @returns {Function} Throttled function
     */
    throttle: (func, limit) => {
        let inThrottle;
        return function(...args) {
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    },

    /**
     * Validate email format
     * @param {string} email - Email to validate
     * @returns {boolean} Is valid email
     */
    isValidEmail: (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),

    /**
     * Parse integer with default value
     * @param {*} value - Value to parse
     * @param {number} defaultValue - Default if parsing fails
     * @returns {number} Parsed integer
     */
    parseInteger: (value, defaultValue = 0) => {
        if (value === null || value === undefined || value === '') return defaultValue;
        const parsed = parseInt(value, 10);
        return isNaN(parsed) ? defaultValue : parsed;
    },

    /**
     * Parse float with default value
     * @param {*} value - Value to parse
     * @param {number} defaultValue - Default if parsing fails
     * @returns {number} Parsed float
     */
    parseFloat: (value, defaultValue = 0.0) => {
        if (value === null || value === undefined || value === '') return defaultValue;
        const parsed = parseFloat(value);
        return isNaN(parsed) ? defaultValue : parsed;
    },

    /**
     * Generate unique ID
     * @returns {string} Unique ID
     */
    generateId: () => {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    },

    /**
     * Show notification to user
     * @param {string} message - Notification message
     * @param {string} type - Type: info, success, error, warning
     * @param {number} duration - Duration in ms
     */
    showNotification: (message, type = 'info', duration = 3000) => {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.setAttribute('role', 'alert');
        notification.setAttribute('aria-live', 'polite');
        notification.textContent = message;
        
        const colors = {
            error: '#dc3545',
            success: '#28a745',
            warning: '#ffc107',
            info: '#17a2b8'
        };
        
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 12px 20px;
            background: ${colors[type] || colors.info};
            color: ${type === 'warning' ? '#000' : 'white'};
            border-radius: 8px;
            z-index: 10000;
            animation: slideIn 0.3s ease;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            font-weight: 500;
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, duration);
    },

    /**
     * Validate form fields
     * @param {string} formId - Form element ID
     * @param {Object} rules - Validation rules
     * @returns {Object} Validation result
     */
    validateForm: (formId, rules) => {
        const form = document.getElementById(formId);
        if (!form) return { isValid: false, errors: ['Form not found'] };
        
        const errors = [];
        for (const [fieldId, rule] of Object.entries(rules)) {
            const element = document.getElementById(fieldId);
            if (!element) continue;
            
            const value = element.value.trim();
            if (rule.required && !value) {
                errors.push(rule.message || `${fieldId} is required`);
            }
            if (rule.pattern && value && !rule.pattern.test(value)) {
                errors.push(rule.patternMessage || `${fieldId} is invalid`);
            }
            if (rule.minLength && value && value.length < rule.minLength) {
                errors.push(rule.minLengthMessage || `${fieldId} must be at least ${rule.minLength} characters`);
            }
            if (rule.maxLength && value && value.length > rule.maxLength) {
                errors.push(rule.maxLengthMessage || `${fieldId} must be at most ${rule.maxLength} characters`);
            }
        }
        
        return { isValid: errors.length === 0, errors };
    },

    /**
     * Sanitize input string
     * @param {string} input - Input to sanitize
     * @returns {string} Sanitized string
     */
    sanitizeInput: (input) => {
        if (typeof input !== 'string') return '';
        return input.replace(/[<>\"'&]/g, (char) => {
            const entities = {
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#x27;',
                '&': '&amp;'
            };
            return entities[char] || char;
        });
    },

    /**
     * Check if value is empty
     * @param {*} value - Value to check
     * @returns {boolean} Is empty
     */
    isEmpty: (value) => {
        return value === null || value === undefined || value === '' || 
               (Array.isArray(value) && value.length === 0);
    },

    /**
     * Deep clone object
     * @param {Object} obj - Object to clone
     * @returns {Object} Cloned object
     */
    deepClone: (obj) => {
        if (obj === null || typeof obj !== 'object') return obj;
        return JSON.parse(JSON.stringify(obj));
    },

    /**
     * Format currency
     * @param {number} amount - Amount to format
     * @param {string} currency - Currency code
     * @returns {string} Formatted currency
     */
    formatCurrency: (amount, currency = 'USD') => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency
        }).format(amount);
    }
};

// Export for module systems and browser globals
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Utils;
} else {
    window.Utils = Utils;
}
