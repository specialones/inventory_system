/**
 * Inventory Pro - Data Service
 * Handles all database operations with pagination, caching, and proper error handling
 */
'use strict';

const DataService = {
    // Cache for storing frequently accessed data
    _cache: new Map(),
    _cacheExpiry: new Map(),
    CACHE_TTL: 300000, // 5 minutes

    /**
     * Check if cache is valid
     * @param {string} key - Cache key
     * @returns {boolean} Is cache valid
     */
    _isCacheValid(key) {
        const expiry = this._cacheExpiry.get(key);
        return expiry && Date.now() < expiry;
    },

    /**
     * Get from cache
     * @param {string} key - Cache key
     * @returns {*} Cached data or null
     */
    _getFromCache(key) {
        if (this._isCacheValid(key)) {
            return this._cache.get(key);
        }
        this._cache.delete(key);
        this._cacheExpiry.delete(key);
        return null;
    },

    /**
     * Set cache
     * @param {string} key - Cache key
     * @param {*} value - Value to cache
     * @param {number} ttl - Time to live in ms
     */
    _setCache(key, value, ttl = this.CACHE_TTL) {
        this._cache.set(key, value);
        this._cacheExpiry.set(key, Date.now() + ttl);
    },

    /**
     * Clear cache
     * @param {string} [key] - Optional specific key to clear
     */
    clearCache(key = null) {
        if (key) {
            this._cache.delete(key);
            this._cacheExpiry.delete(key);
        } else {
            this._cache.clear();
            this._cacheExpiry.clear();
        }
    },

    /**
     * Load dashboard data
     */
    async loadDashboard() {
        try {
            UIManager.showLoading();
            const stats = await this.getDashboardStats();
            await this.renderDashboardStats(stats);
            await Promise.all([
                this.loadRecentMovements(),
                this.loadTopProducts()
            ]);
        } catch (error) {
            console.error('Dashboard load failed:', error);
            UIManager.showError('dashboard-error', 'Failed to load dashboard');
        } finally {
            UIManager.hideLoading();
        }
    },

    /**
     * Get dashboard statistics efficiently using aggregates
     * @returns {Promise<Object>} Dashboard stats
     */
    async getDashboardStats() {
        const supabase = getSupabaseClient();
        if (!supabase) throw new Error('Database unavailable');
        
        // Try cache first
        const cacheKey = 'dashboard_stats';
        const cached = this._getFromCache(cacheKey);
        if (cached) return cached;
        
        // Use count aggregate instead of fetching all records
        const { count: totalProducts, error: countError } = await supabase
            .from(AppConfig.TABLES.PRODUCTS)
            .select('*', { count: 'exact', head: true })
            .eq('deleted', false);
            
        if (countError) throw countError;
        
        // Get products with low stock
        const { data: lowStockProducts, error: lowStockError } = await supabase
            .from(AppConfig.TABLES.PRODUCTS)
            .select('stock_quantity, reorder_level')
            .eq('deleted', false)
            .lte('stock_quantity', supabase.raw('reorder_level'));
            
        if (lowStockError) throw lowStockError;
        
        // Get total items sum
        const { data: sumData, error: sumError } = await supabase
            .from(AppConfig.TABLES.PRODUCTS)
            .select('stock_quantity')
            .eq('deleted', false);
            
        if (sumError) throw sumError;
        
        const totalItems = sumData?.reduce((sum, p) => sum + (p.stock_quantity || 0), 0) || 0;
        const lowStockCount = lowStockProducts?.length || 0;
        
        const stats = {
            total_products: totalProducts || 0,
            total_items: totalItems,
            low_stock_count: lowStockCount
        };
        
        // Cache the result
        this._setCache(cacheKey, stats);
        
        return stats;
    },

    /**
     * Render dashboard statistics
     * @param {Object} stats - Statistics data
     */
    async renderDashboardStats(stats) {
        const container = document.getElementById('stats-container');
        if (!container) return;
        
        const statsData = [
            { title: 'Total Products', value: stats.total_products, icon: 'fa-boxes', color: '#2b5ec9' },
            { title: 'Items in Stock', value: stats.total_items, icon: 'fa-chart-bar', color: '#28a745' }, 
            { title: 'Low Stock Items', value: stats.low_stock_count, icon: 'fa-exclamation-triangle', color: '#dc3545' }
        ];
        
        container.innerHTML = statsData.map(stat => `
            <div class="stat-card" role="article" aria-label="${Utils.escapeHtml(stat.title)}">
                <i class="fas ${stat.icon} stat-icon" style="color:${stat.color};opacity:0.3" aria-hidden="true"></i>
                <div class="stat-value" style="color:${stat.color}">${Utils.escapeHtml(String(stat.value))}</div>
                <div class="stat-title">${Utils.escapeHtml(stat.title)}</div>
            </div>
        `).join('');
    },

    /**
     * Load recent movements with limit
     */
    async loadRecentMovements() {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        
        const { data, error } = await supabase
            .from(AppConfig.TABLES.MOVEMENTS)
            .select(`
                id,
                product_id,
                quantity,
                movement_type,
                created_at,
                products:product_id(name)
            `)
            .eq('deleted', false)
            .order('created_at', { ascending: false })
            .limit(5);
            
        if (error) {
            console.error('Movements load failed:', error);
            return;
        }
        
        const container = document.getElementById('recent-movements');
        if (!container) return;
        
        container.innerHTML = data?.length > 0 
            ? data.map(m => `
                <div class="movement-item" role="listitem">
                    <div class="movement-product">${Utils.escapeHtml(m.products?.name || 'Unknown')}</div>
                    <div class="movement-details">
                        <span class="movement-date">${Utils.formatDate(m.created_at)}</span>
                        <span class="movement-type ${m.movement_type === 'IN' ? 'in' : 'out'}" aria-label="${m.movement_type} ${m.quantity} units">
                            ${m.movement_type} ${m.quantity}
                        </span>
                    </div>
                </div>
            `).join('')
            : '<p style="color:var(--text-secondary);text-align:center;padding:20px" role="status">No recent movements</p>';
    },

    /**
     * Load top products by movement count
     */
    async loadTopProducts() {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        
        const { data, error } = await supabase
            .from(AppConfig.TABLES.PRODUCTS)
            .select('id, name, stock_quantity')
            .eq('deleted', false)
            .order('stock_quantity', { ascending: false })
            .limit(5);
            
        if (error) {
            console.error('Top products load failed:', error);
            return;
        }
        
        const container = document.getElementById('top-products');
        if (!container) return;
        
        container.innerHTML = data?.length > 0
            ? data.map((p, index) => `
                <div class="top-product-item" role="listitem">
                    <span class="rank" aria-label="Rank ${index + 1}">${index + 1}</span>
                    <span class="name">${Utils.escapeHtml(p.name)}</span>
                    <span class="quantity">${p.stock_quantity} units</span>
                </div>
            `).join('')
            : '<p style="color:var(--text-secondary);text-align:center;padding:20px" role="status">No products available</p>';
    },

    /**
     * Fetch products with pagination
     * @param {number} page - Page number
     * @param {number} pageSize - Items per page
     * @param {Object} filters - Filter options
     * @returns {Promise<Object>} Products and pagination info
     */
    async fetchProducts(page = 1, pageSize = AppConfig.PAGE_SIZE, filters = {}) {
        const supabase = getSupabaseClient();
        if (!supabase) throw new Error('Database unavailable');
        
        let query = supabase
            .from(AppConfig.TABLES.PRODUCTS)
            .select('*', { count: 'exact' })
            .eq('deleted', false);
        
        // Apply filters
        if (filters.categoryId) {
            query = query.eq('category_id', filters.categoryId);
        }
        if (filters.buildingId) {
            query = query.eq('building_id', filters.buildingId);
        }
        if (filters.search) {
            query = query.ilike('name', `%${filters.search}%`);
        }
        if (filters.lowStock) {
            query = query.lte('stock_quantity', supabase.raw('reorder_level'));
        }
        
        // Pagination
        const from = (page - 1) * pageSize;
        const to = from + pageSize - 1;
        query = query.range(from, to);
        
        const { data, error, count } = await query;
        
        if (error) throw error;
        
        return {
            data: data || [],
            pagination: {
                page,
                pageSize,
                totalItems: count || 0,
                totalPages: Math.ceil((count || 0) / pageSize)
            }
        };
    },

    /**
     * Create a new product
     * @param {Object} productData - Product data
     * @returns {Promise<Object>} Created product
     */
    async createProduct(productData) {
        const supabase = getSupabaseClient();
        if (!supabase) throw new Error('Database unavailable');
        
        // Validate required fields
        const requiredFields = ['name', 'category_id', 'building_id'];
        for (const field of requiredFields) {
            if (!productData[field]) {
                throw new Error(`${field} is required`);
            }
        }
        
        const { data, error } = await supabase
            .from(AppConfig.TABLES.PRODUCTS)
            .insert([{
                ...productData,
                deleted: false,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            }])
            .select()
            .single();
            
        if (error) throw error;
        
        // Invalidate cache
        this.clearCache('dashboard_stats');
        
        Utils.showNotification('Product created successfully', 'success');
        return data;
    },

    /**
     * Update existing product
     * @param {string} id - Product ID
     * @param {Object} productData - Updated product data
     * @returns {Promise<Object>} Updated product
     */
    async updateProduct(id, productData) {
        const supabase = getSupabaseClient();
        if (!supabase) throw new Error('Database unavailable');
        
        const { data, error } = await supabase
            .from(AppConfig.TABLES.PRODUCTS)
            .update({
                ...productData,
                updated_at: new Date().toISOString()
            })
            .eq('id', id)
            .eq('deleted', false)
            .select()
            .single();
            
        if (error) throw error;
        
        // Invalidate cache
        this.clearCache('dashboard_stats');
        
        Utils.showNotification('Product updated successfully', 'success');
        return data;
    },

    /**
     * Soft delete product
     * @param {string} id - Product ID
     * @returns {Promise<boolean>} Success status
     */
    async deleteProduct(id) {
        const supabase = getSupabaseClient();
        if (!supabase) throw new Error('Database unavailable');
        
        const { error } = await supabase
            .from(AppConfig.TABLES.PRODUCTS)
            .update({
                deleted: true,
                deleted_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', id);
            
        if (error) throw error;
        
        // Invalidate cache
        this.clearCache('dashboard_stats');
        
        Utils.showNotification('Product deleted successfully', 'success');
        return true;
    },

    /**
     * Record product movement
     * @param {Object} movementData - Movement data
     * @returns {Promise<Object>} Created movement
     */
    async recordMovement(movementData) {
        const supabase = getSupabaseClient();
        if (!supabase) throw new Error('Database unavailable');
        
        const { data, error } = await supabase
            .from(AppConfig.TABLES.MOVEMENTS)
            .insert([{
                ...movementData,
                deleted: false,
                created_at: new Date().toISOString()
            }])
            .select()
            .single();
            
        if (error) throw error;
        
        // Update product stock
        const productUpdate = movementData.movement_type === 'IN'
            ? { stock_quantity: supabase.raw('stock_quantity + ' + movementData.quantity) }
            : { stock_quantity: supabase.raw('stock_quantity - ' + movementData.quantity) };
            
        await supabase
            .from(AppConfig.TABLES.PRODUCTS)
            .update({
                ...productUpdate,
                updated_at: new Date().toISOString()
            })
            .eq('id', movementData.product_id);
        
        // Invalidate cache
        this.clearCache('dashboard_stats');
        
        Utils.showNotification('Movement recorded successfully', 'success');
        return data;
    },

    /**
     * Fetch categories
     * @returns {Promise<Array>} Categories list
     */
    async fetchCategories() {
        const supabase = getSupabaseClient();
        if (!supabase) throw new Error('Database unavailable');
        
        const cacheKey = 'categories';
        const cached = this._getFromCache(cacheKey);
        if (cached) return cached;
        
        const { data, error } = await supabase
            .from(AppConfig.TABLES.CATEGORIES)
            .select('*')
            .eq('deleted', false)
            .order('name');
            
        if (error) throw error;
        
        this._setCache(cacheKey, data, 600000); // 10 minutes
        return data;
    },

    /**
     * Fetch buildings
     * @returns {Promise<Array>} Buildings list
     */
    async fetchBuildings() {
        const supabase = getSupabaseClient();
        if (!supabase) throw new Error('Database unavailable');
        
        const cacheKey = 'buildings';
        const cached = this._getFromCache(cacheKey);
        if (cached) return cached;
        
        const { data, error } = await supabase
            .from(AppConfig.TABLES.BUILDINGS)
            .select('*')
            .eq('deleted', false)
            .order('name');
            
        if (error) throw error;
        
        this._setCache(cacheKey, data, 600000); // 10 minutes
        return data;
    }
};

// Export for module systems and browser globals
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DataService;
} else {
    window.DataService = DataService;
}
