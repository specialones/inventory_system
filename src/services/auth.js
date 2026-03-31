/**
 * Inventory Pro - Authentication Service
 * Secure authentication with password hashing and session management
 */
'use strict';

const AuthService = {
    /**
     * Check if user is authenticated
     * @returns {Promise<boolean>} Is authenticated
     */
    async checkAuth() {
        try {
            const session = localStorage.getItem(AppConfig.SESSION_KEY);
            if (!session) {
                UIManager.showView('login-view');
                return false;
            }
            
            const user = JSON.parse(session);
            const supabase = getSupabaseClient();
            
            if (!supabase) {
                this.logout();
                return false;
            }
             
            const { data, error } = await supabase
                .from(AppConfig.TABLES.USERS)
                .select('id, email, full_name, role, is_active')
                .eq('id', user.id)
                .single();
                
            if (data && !error && data.is_active !== false) {
                AppState.currentUser = data;
                UIManager.updateUserUI();
                await DataService.loadDashboard();
                UIManager.showView('dashboard-view');
                return true;
            }
            
            this.logout();
            return false;
        } catch (error) {
            console.error('Auth check failed:', error);
            this.logout();
            return false;
        }
    },

    /**
     * Login user with email and password
     * @param {string} email - User email
     * @param {string} password - User password
     * @returns {Promise<Object>} User data
     */
    async login(email, password) {
        if (!email || !password) {
            throw new Error('Email and password required');
        }
        
        // Input validation
        if (!Utils.isValidEmail(email)) {
            throw new Error('Invalid email format');
        }
        
        const supabase = getSupabaseClient();
        if (!supabase) {
            throw new Error('Database unavailable');
        }
        
        // Fetch user with only necessary fields
        const { data, error } = await supabase
            .from(AppConfig.TABLES.USERS)
            .select('id, email, full_name, role, is_active, password_hash, salt')
            .eq('email', email.toLowerCase().trim())
            .single();
            
        if (error || !data) {
            throw new Error('Invalid credentials');
        }
        
        if (!data.is_active) {
            throw new Error('Account is disabled');
        }
        
        // Verify password using secure hash comparison
        let isValid = false;
        if (data.salt) {
            // New secure password verification
            isValid = await CryptoUtils.verifyPassword(password, data.password_hash, data.salt);
        } else {
            // Legacy plain text comparison (for migration only)
            isValid = password === data.password_hash;
        }
        
        if (!isValid) {
            throw new Error('Invalid credentials');
        }
        
        const session = { 
            id: data.id, 
            email: data.email, 
            full_name: data.full_name, 
            role: data.role 
        };
        
        localStorage.setItem(AppConfig.SESSION_KEY, JSON.stringify(session));
        AppState.currentUser = session;
        
        // Update last login
        await supabase
            .from(AppConfig.TABLES.USERS)
            .update({ last_login: new Date().toISOString() })
            .eq('id', data.id);
            
        Utils.showNotification('Login successful', 'success');
        return data;
    },

    /**
     * Register new user
     * @param {string} fullName - Full name
     * @param {string} email - Email
     * @param {string} password - Password
     * @param {string} confirmPassword - Password confirmation
     * @returns {Promise<Object>} User data
     */
    async register(fullName, email, password, confirmPassword) {
        if (!fullName || !email || !password) {
            throw new Error('All fields required');
        }
        if (!Utils.isValidEmail(email)) {
            throw new Error('Invalid email format');
        }
        if (password !== confirmPassword) {
            throw new Error('Passwords do not match');
        }
        if (password.length < AppConfig.MIN_PASSWORD_LENGTH) {
            throw new Error(`Password must be at least ${AppConfig.MIN_PASSWORD_LENGTH} characters`);
        }
        
        const supabase = getSupabaseClient();
        if (!supabase) {
            throw new Error('Database unavailable');
        }
        
        // Hash password securely
        const { hash, salt } = await CryptoUtils.hashPassword(password);
        
        const { data, error } = await supabase
            .from(AppConfig.TABLES.USERS)
            .insert([{
                email: email.toLowerCase().trim(),
                full_name: fullName.trim(),
                password_hash: hash,
                salt: salt,
                role: 'user',
                is_active: true
            }])
            .select('id, email, full_name, role')
            .single();
            
        if (error) {
            if (error.code === '23505') {
                throw new Error('Email already exists');
            }
            throw new Error(`Registration failed: ${error.message}`);
        }
        
        Utils.showNotification('Registration successful', 'success');
        return data;
    },

    /**
     * Logout current user
     */
    logout() {
        AppState.reset();
        localStorage.removeItem(AppConfig.SESSION_KEY);
        UIManager.clearForm('login-form');
        UIManager.showView('login-view');
        Utils.showNotification('Logged out successfully', 'info');
    },

    /**
     * Change user password
     * @param {string} currentPassword - Current password
     * @param {string} newPassword - New password
     * @param {string} confirmNewPassword - New password confirmation
     * @returns {Promise<boolean>} Success status
     */
    async changePassword(currentPassword, newPassword, confirmNewPassword) {
        if (!currentPassword || !newPassword || !confirmNewPassword) {
            throw new Error('All fields required');
        }
        if (newPassword !== confirmNewPassword) {
            throw new Error('New passwords do not match');
        }
        if (newPassword.length < AppConfig.MIN_PASSWORD_LENGTH) {
            throw new Error(`Password must be at least ${AppConfig.MIN_PASSWORD_LENGTH} characters`);
        }
        
        const supabase = getSupabaseClient();
        if (!supabase || !AppState.currentUser) {
            throw new Error('Not authenticated');
        }
        
        const { data: user, error: fetchErr } = await supabase
            .from(AppConfig.TABLES.USERS)
            .select('password_hash, salt')
            .eq('id', AppState.currentUser.id)
            .single();
            
        if (fetchErr || !user) {
            throw new Error('User not found');
        }
        
        // Verify current password
        let isValid = false;
        if (user.salt) {
            isValid = await CryptoUtils.verifyPassword(currentPassword, user.password_hash, user.salt);
        } else {
            isValid = currentPassword === user.password_hash;
        }
        
        if (!isValid) {
            throw new Error('Current password is incorrect');
        }
        
        // Hash new password
        const { hash, salt } = await CryptoUtils.hashPassword(newPassword);
        
        const { error: updateErr } = await supabase
            .from(AppConfig.TABLES.USERS)
            .update({ 
                password_hash: hash,
                salt: salt
            })
            .eq('id', AppState.currentUser.id);
            
        if (updateErr) {
            throw new Error('Password update failed');
        }
        
        Utils.showNotification('Password changed successfully', 'success');
        return true;
    },

    /**
     * Migrate legacy plain text passwords to hashed
     * Should be called once per user on first login after deployment
     */
    async migratePasswordIfNeeded(userId, plainPassword) {
        const supabase = getSupabaseClient();
        if (!supabase) return false;
        
        const { data: user } = await supabase
            .from(AppConfig.TABLES.USERS)
            .select('salt')
            .eq('id', userId)
            .single();
            
        if (user && !user.salt) {
            // User has legacy password, migrate it
            const { hash, salt } = await CryptoUtils.hashPassword(plainPassword);
            await supabase
                .from(AppConfig.TABLES.USERS)
                .update({ password_hash: hash, salt: salt })
                .eq('id', userId);
            return true;
        }
        return false;
    }
};

// Export for module systems and browser globals
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AuthService;
} else {
    window.AuthService = AuthService;
}
