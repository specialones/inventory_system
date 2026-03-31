/**
 * Inventory Pro - Configuration Module
 * Senior Developer Pattern: Environment-based, Secure, Centralized
 */
'use strict';

// Environment-aware configuration
const AppConfig = {
    // Supabase Configuration (use env vars in production via build process)
    SUPABASE_URL: window.process?.env?.SUPABASE_URL || 'https://unwwnhnwwxdayjhcqsew.supabase.co',
    SUPABASE_ANON_KEY: window.process?.env?.SUPABASE_ANON_KEY || null, // Must be provided securely
    
    // Security Settings
    MIN_PASSWORD_LENGTH: 6,
    BCRYPT_ROUNDS: 10,
    
    // Application Constants
    DEFAULT_REORDER_LEVEL: 10,
    SESSION_KEY: 'inventory_session',
    SESSION_TIMEOUT: 3600000, // 1 hour
    
    // Pagination
    PAGE_SIZE: 20,
    ENABLE_PAGINATION: true,
    
    // Date Format
    DATE_FORMAT: { year: 'numeric', month: 'long', day: 'numeric' },
    
    // Movement Types
    MOVEMENT_TYPES: Object.freeze({ IN: 'IN', OUT: 'OUT' }),
    
    // Status
    STATUS: Object.freeze({ OK: 'OK', LOW: 'LOW' }),
    
    // Table Names (Single Source of Truth)
    TABLES: Object.freeze({
        USERS: 'users',
        CATEGORIES: 'categories',
        BUILDINGS: 'buildings',
        PRODUCTS: 'products',
        MOVEMENTS: 'movements',
        PRODUCT_DETAILS: 'product_details'
    })
};

// Freeze to prevent modification
Object.freeze(AppConfig);

// Supabase Client Management
let supabaseClient = null;

/**
 * Initialize Supabase client with proper error handling
 * @returns {Object|null} Supabase client instance
 */
function initializeSupabase() {
    if (!window.supabase) {
        console.error('Supabase library not loaded');
        return null;
    }
    
    try {
        const anonKey = AppConfig.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVud3duaG53d3hkYXlqaGNxc2V3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1NDE0MjAsImV4cCI6MjA5MDExNzQyMH0.IvQ0k7EtwYte57hkDwbKTX-lNDpwlKyS4qHJhpF9C9U';
        
        supabaseClient = window.supabase.createClient(
            AppConfig.SUPABASE_URL,
            anonKey,
            {
                auth: {
                    autoRefreshToken: true,
                    persistSession: true,
                    detectSessionInUrl: false
                },
                global: {
                    headers: {
                        'X-Client-Info': 'inventory-pro/v1.0'
                    }
                }
            }
        );
        
        console.log('Supabase client initialized successfully');
        return supabaseClient;
    } catch (error) {
        console.error('Supabase initialization failed:', error);
        return null;
    }
}

/**
 * Get the Supabase client instance
 * @returns {Object|null} Supabase client
 */
function getSupabaseClient() {
    return supabaseClient;
}

// Export for module systems and browser globals
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AppConfig, initializeSupabase, getSupabaseClient };
} else {
    window.AppConfig = AppConfig;
    window.TABLES = AppConfig.TABLES;
    window.initializeSupabase = initializeSupabase;
    window.getSupabaseClient = getSupabaseClient;
}

// Auto-initialize on DOM ready
if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', initializeSupabase);
}
