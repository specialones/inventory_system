/**
 * Inventory Pro - UI Manager Service
 * Handles all UI operations with proper accessibility support
 */
'use strict';

const UIManager = {
    /**
     * Show loading overlay
     */
    showLoading() {
        const el = document.getElementById('loading-overlay');
        if (el) {
            el.style.display = 'flex';
            el.setAttribute('aria-hidden', 'false');
            AppState.isLoading = true;
        }
    },

    /**
     * Hide loading overlay
     */
    hideLoading() {
        const el = document.getElementById('loading-overlay');
        if (el) {
            el.style.display = 'none';
            el.setAttribute('aria-hidden', 'true');
            AppState.isLoading = false;
        }
    },

    /**
     * Show error message
     * @param {string} elementId - Error element ID
     * @param {string} message - Error message
     * @param {number} duration - Display duration in ms
     */
    showError(elementId, message, duration = 5000) {
        const el = document.getElementById(elementId);
        if (!el) return;
        
        el.textContent = message;
        el.style.display = 'block';
        el.setAttribute('role', 'alert');
        el.setAttribute('aria-live', 'assertive');
        
        if (duration) {
            setTimeout(() => {
                el.textContent = '';
                el.style.display = 'none';
            }, duration);
        }
        
        console.error('UI Error:', message);
        Utils.showNotification(message, 'error', duration);
    },

    /**
     * Hide error message
     * @param {string} elementId - Error element ID
     */
    hideError(elementId) {
        const el = document.getElementById(elementId);
        if (el) {
            el.textContent = '';
            el.style.display = 'none';
            el.removeAttribute('role');
            el.removeAttribute('aria-live');
        }
    },

    /**
     * Show specific view
     * @param {string} viewId - View element ID
     */
    showView(viewId) {
        document.querySelectorAll('.view').forEach(v => {
            v.classList.remove('active');
            v.setAttribute('aria-hidden', 'true');
        });
        
        const target = document.getElementById(viewId);
        if (target) {
            target.classList.add('active');
            target.setAttribute('aria-hidden', 'false');
            // Focus first focusable element for accessibility
            const firstFocusable = target.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
            if (firstFocusable) {
                setTimeout(() => firstFocusable.focus(), 100);
            }
        }
    },

    /**
     * Show specific section
     * @param {string} sectionId - Section element ID
     */
    showSection(sectionId) {
        document.querySelectorAll('.content-section').forEach(s => {
            s.classList.remove('active');
            s.setAttribute('aria-hidden', 'true');
        });
        
        const target = document.getElementById(sectionId);
        if (target) {
            target.classList.add('active');
            target.setAttribute('aria-hidden', 'false');
        }
    },

    /**
     * Update navigation active state
     * @param {string} activeView - Active view name
     */
    updateNavigation(activeView) {
        document.querySelectorAll('.nav-item').forEach(item => {
            const isActive = item.dataset.view === activeView;
            item.classList.toggle('active', isActive);
            item.setAttribute('aria-current', isActive ? 'page' : 'false');
        });
    },

    /**
     * Open modal with accessibility support
     * @param {string} modalId - Modal element ID
     */
    openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (!modal) return;
        
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        document.body.setAttribute('aria-modal', 'true');
        
        // Trap focus inside modal
        const focusableElements = modal.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusableElements.length > 0) {
            focusableElements[0].focus();
        }
        
        // Close on Escape key
        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                this.closeModal(modalId);
                document.removeEventListener('keydown', handleEscape);
            }
        };
        document.addEventListener('keydown', handleEscape);
    },

    /**
     * Close modal
     * @param {string} modalId - Modal element ID
     */
    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
            modal.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
            document.body.removeAttribute('aria-modal');
        }
    },

    /**
     * Update date and time display
     */
    updateDateTime() {
        const dateEl = document.getElementById('current-date');
        const timeEl = document.getElementById('current-time');
        
        const now = new Date();
        
        if (dateEl) {
            dateEl.textContent = now.toLocaleDateString('en-US', AppConfig.DATE_FORMAT);
        }
        
        if (timeEl) {
            timeEl.textContent = now.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: 'second',
                hour12: true
            });
        }
    },

    /**
     * Update date display only
     */
    updateDateDisplay() {
        const el = document.getElementById('current-date');
        if (el) {
            el.textContent = new Date().toLocaleDateString('en-US', AppConfig.DATE_FORMAT);
        }
    },

    /**
     * Update user info in UI
     */
    updateUserUI() {
        const nameEl = document.getElementById('user-name');
        const roleEl = document.getElementById('user-role');
        
        if (nameEl) {
            nameEl.textContent = AppState.currentUser?.full_name || 'User';
            nameEl.setAttribute('aria-label', `Logged in as ${AppState.currentUser?.full_name || 'User'}`);
        }
        if (roleEl) {
            roleEl.textContent = AppState.currentUser?.role || 'User';
        }
    },

    /**
     * Clear form fields
     * @param {string} formId - Form element ID
     */
    clearForm(formId) {
        const form = document.getElementById(formId);
        if (form) {
            form.reset();
            // Clear any error messages
            form.querySelectorAll('.error-message').forEach(el => {
                el.textContent = '';
                el.style.display = 'none';
            });
        }
    },

    /**
     * Set up keyboard navigation
     */
    setupKeyboardNavigation() {
        document.addEventListener('keydown', (e) => {
            // Global keyboard shortcuts
            if (e.ctrlKey || e.metaKey) {
                switch(e.key.toLowerCase()) {
                    case 'k':
                        e.preventDefault();
                        const searchInput = document.getElementById('search-input');
                        if (searchInput) searchInput.focus();
                        break;
                }
            }
            
            // Tab navigation enhancement
            if (e.key === 'Tab') {
                document.body.classList.add('keyboard-navigation');
            }
        });
        
        document.addEventListener('mousedown', () => {
            document.body.classList.remove('keyboard-navigation');
        });
    },

    /**
     * Initialize notification animations
     */
    initNotificationStyles() {
        if (document.querySelector('#notification-styles')) return;
        
        const style = document.createElement('style');
        style.id = 'notification-styles';
        style.textContent = `
            @keyframes slideIn { 
                from { transform: translateX(100%); opacity: 0; } 
                to { transform: translateX(0); opacity: 1; } 
            } 
            @keyframes slideOut { 
                from { transform: translateX(0); opacity: 1; } 
                to { transform: translateX(100%); opacity: 0; } 
            }
            
            .keyboard-navigation *:focus {
                outline: 3px solid #2b5ec9;
                outline-offset: 2px;
            }
            
            .sr-only {
                position: absolute;
                width: 1px;
                height: 1px;
                padding: 0;
                margin: -1px;
                overflow: hidden;
                clip: rect(0, 0, 0, 0);
                white-space: nowrap;
                border: 0;
            }
        `;
        document.head.appendChild(style);
    },

    /**
     * Show confirmation dialog
     * @param {string} message - Confirmation message
     * @returns {Promise<boolean>} User confirmation
     */
    async showConfirm(message) {
        return new Promise((resolve) => {
            const confirmed = window.confirm(message);
            resolve(confirmed);
        });
    },

    /**
     * Scroll to element with smooth animation
     * @param {string} elementId - Element ID to scroll to
     */
    scrollToElement(elementId) {
        const element = document.getElementById(elementId);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }
};

// Export for module systems and browser globals
if (typeof module !== 'undefined' && module.exports) {
    module.exports = UIManager;
} else {
    window.UIManager = UIManager;
}
