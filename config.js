/**
 * Inventory Pro - Configuration Module
 * Senior Developer Pattern: Immutable, Environment-Ready, Centralized
 */
'use strict';

// Supabase Configuration (Use env vars in production)
const SUPABASE_CONFIG = Object.freeze({
    URL: 'https://unwwnhnwwxdayjhcqsew.supabase.co',
    ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVud3duaG53d3hkYXlqaGNxc2V3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ1NDE0MjAsImV4cCI6MjA5MDExNzQyMH0.IvQ0k7EtwYte57hkDwbKTX-lNDpwlKyS4qHJhpF9C9U'
});

// Database Table Names (Single Source of Truth)
const TABLES = Object.freeze({
    USERS: 'users',
    CATEGORIES: 'categories',
    BUILDINGS: 'buildings',
    PRODUCTS: 'products',
    MOVEMENTS: 'movements',
    PRODUCT_DETAILS: 'product_details'
});

// Application Constants
const AppConfig = Object.freeze({
    MIN_PASSWORD_LENGTH: 6,
    DEFAULT_REORDER_LEVEL: 10,
    SESSION_KEY: 'inventory_session',
    DATE_FORMAT: { year: 'numeric', month: 'long', day: 'numeric' },
    MOVEMENT_TYPES: { IN: 'IN', OUT: 'OUT' },
    STATUS: { OK: 'OK', LOW: 'LOW' }
});

// Supabase Client Management
let supabaseClient = null;

function initializeSupabase() {
    if (!window.supabase) {
        console.error('Supabase library not loaded');
        return null;
    }
    try {
        supabaseClient = window.supabase.createClient(
            SUPABASE_CONFIG.URL,
            SUPABASE_CONFIG.ANON_KEY,
            {
                auth: {
                    autoRefreshToken: true,
                    persistSession: true,
                    detectSessionInUrl: false
                }
            }
        );
        return supabaseClient;
    } catch (error) {
        console.error('Supabase init failed:', error);
        return null;
    }
}

// Public API
window.AppConfig = AppConfig;
window.TABLES = TABLES;
window.getSupabaseClient = () => supabaseClient;
window.initializeSupabase = initializeSupabase;

// Auto-initialize
document.addEventListener('DOMContentLoaded', initializeSupabase);