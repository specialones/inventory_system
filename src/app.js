/**
 * Inventory Pro - Main Application Entry Point
 * Initializes all modules and sets up event listeners
 */
'use strict';

// Application initialization
const App = {
    /**
     * Initialize the application
     */
    async init() {
        try {
            console.log('Initializing Inventory Pro...');
            
            // Initialize UI components
            UIManager.initNotificationStyles();
            UIManager.setupKeyboardNavigation();
            
            // Start clock
            this.startClock();
            
            // Check authentication
            const isAuthenticated = await AuthService.checkAuth();
            
            if (isAuthenticated) {
                await this.loadInitialData();
                this.setupEventListeners();
            }
            
            console.log('Inventory Pro initialized successfully');
        } catch (error) {
            console.error('Application initialization failed:', error);
            UIManager.showError('app-error', 'Failed to initialize application');
        }
    },

    /**
     * Start real-time clock
     */
    startClock() {
        UIManager.updateDateTime();
        AppState.clockInterval = setInterval(() => {
            UIManager.updateDateTime();
        }, 1000);
    },

    /**
     * Load initial data for authenticated users
     */
    async loadInitialData() {
        try {
            // Load categories and buildings for dropdowns
            const [categories, buildings] = await Promise.all([
                DataService.fetchCategories(),
                DataService.fetchBuildings()
            ]);
            
            AppState.categories = categories;
            AppState.buildings = buildings;
            
            // Populate dropdowns
            this.populateDropdowns();
        } catch (error) {
            console.error('Failed to load initial data:', error);
        }
    },

    /**
     * Populate dropdown menus
     */
    populateDropdowns() {
        // Categories dropdown
        const categorySelects = document.querySelectorAll('.category-select');
        categorySelects.forEach(select => {
            select.innerHTML = '<option value="">Select Category</option>' +
                AppState.categories.map(c => 
                    `<option value="${c.id}">${Utils.escapeHtml(c.name)}</option>`
                ).join('');
        });
        
        // Buildings dropdown
        const buildingSelects = document.querySelectorAll('.building-select');
        buildingSelects.forEach(select => {
            select.innerHTML = '<option value="">Select Building</option>' +
                AppState.buildings.map(b => 
                    `<option value="${b.id}">${Utils.escapeHtml(b.name)}</option>`
                ).join('');
        });
    },

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        // Login form
        const loginForm = document.getElementById('login-form');
        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                await this.handleLogin();
            });
        }
        
        // Register form
        const registerForm = document.getElementById('register-form');
        if (registerForm) {
            registerForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                await this.handleRegister();
            });
        }
        
        // Logout button
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => AuthService.logout());
        }
        
        // Navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const view = item.dataset.view;
                if (view) {
                    this.navigateTo(view);
                }
            });
        });
        
        // Search with debounce
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            const debouncedSearch = Utils.debounce((value) => {
                AppState.setFilters({ search: value });
                this.loadProducts();
            }, 300);
            
            searchInput.addEventListener('input', (e) => {
                debouncedSearch(e.target.value);
            });
        }
        
        // Modal close buttons
        document.querySelectorAll('[data-dismiss="modal"]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal');
                if (modal) {
                    UIManager.closeModal(modal.id);
                }
            });
        });
        
        // Close modals on outside click
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    UIManager.closeModal(modal.id);
                }
            });
        });
    },

    /**
     * Handle login submission
     */
    async handleLogin() {
        try {
            const email = document.getElementById('login-email')?.value;
            const password = document.getElementById('login-password')?.value;
            
            if (!email || !password) {
                throw new Error('Email and password required');
            }
            
            await AuthService.login(email, password);
            await this.loadInitialData();
            this.setupEventListeners();
            
            UIManager.showView('dashboard-view');
        } catch (error) {
            console.error('Login failed:', error);
            UIManager.showError('login-error', error.message);
        }
    },

    /**
     * Handle registration submission
     */
    async handleRegister() {
        try {
            const fullName = document.getElementById('register-name')?.value;
            const email = document.getElementById('register-email')?.value;
            const password = document.getElementById('register-password')?.value;
            const confirmPassword = document.getElementById('register-confirm')?.value;
            
            await AuthService.register(fullName, email, password, confirmPassword);
            
            // Switch to login view after successful registration
            UIManager.showView('login-view');
            UIManager.clearForm('register-form');
        } catch (error) {
            console.error('Registration failed:', error);
            UIManager.showError('register-error', error.message);
        }
    },

    /**
     * Navigate to a specific view
     * @param {string} viewName - View name to navigate to
     */
    navigateTo(viewName) {
        UIManager.showView(`${viewName}-view`);
        UIManager.updateNavigation(viewName);
        
        // Load view-specific data
        switch(viewName) {
            case 'dashboard':
                DataService.loadDashboard();
                break;
            case 'products':
                this.loadProducts();
                break;
            case 'movements':
                this.loadMovements();
                break;
            case 'reports':
                this.loadReports();
                break;
        }
    },

    /**
     * Load products with pagination
     */
    async loadProducts() {
        try {
            AppState.setLoading(true);
            
            const result = await DataService.fetchProducts(
                AppState.currentPage,
                AppState.pageSize,
                AppState.filters
            );
            
            AppState.products = result.data;
            AppState.setPagination(result.pagination);
            
            this.renderProductsTable();
            this.renderPagination();
        } catch (error) {
            console.error('Failed to load products:', error);
            UIManager.showError('products-error', 'Failed to load products');
        } finally {
            AppState.setLoading(false);
        }
    },

    /**
     * Render products table
     */
    renderProductsTable() {
        const tbody = document.querySelector('#products-table tbody');
        if (!tbody) return;
        
        if (AppState.products.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align:center;padding:40px;color:var(--text-secondary)">
                        No products found
                    </td>
                </tr>
            `;
            return;
        }
        
        tbody.innerHTML = AppState.products.map(product => `
            <tr role="row">
                <td>${Utils.escapeHtml(product.name)}</td>
                <td>${Utils.escapeHtml(product.sku || 'N/A')}</td>
                <td>${this.getCategoryName(product.category_id)}</td>
                <td>${this.getBuildingName(product.building_id)}</td>
                <td>
                    <span class="badge ${product.stock_quantity <= product.reorder_level ? 'badge-danger' : 'badge-success'}">
                        ${product.stock_quantity}
                    </span>
                </td>
                <td>${product.reorder_level}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-icon" onclick="App.editProduct('${product.id}')" aria-label="Edit ${Utils.escapeHtml(product.name)}">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-icon btn-danger" onclick="App.deleteProduct('${product.id}')" aria-label="Delete ${Utils.escapeHtml(product.name)}">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    },

    /**
     * Render pagination controls
     */
    renderPagination() {
        const container = document.getElementById('pagination');
        if (!container) return;
        
        const { currentPage, totalPages } = AppState;
        
        if (totalPages <= 1) {
            container.innerHTML = '';
            return;
        }
        
        let html = '<nav aria-label="Product pagination"><ul class="pagination">';
        
        // Previous button
        html += `<li class="page-item ${currentPage === 1 ? 'disabled' : ''}">
            <button class="page-link" onclick="App.goToPage(${currentPage - 1})" aria-label="Previous page">Previous</button>
        </li>`;
        
        // Page numbers
        for (let i = Math.max(1, currentPage - 2); i <= Math.min(totalPages, currentPage + 2); i++) {
            html += `<li class="page-item ${i === currentPage ? 'active' : ''}">
                <button class="page-link" onclick="App.goToPage(${i})" aria-label="Page ${i}" aria-current="${i === currentPage ? 'page' : 'false'}">${i}</button>
            </li>`;
        }
        
        // Next button
        html += `<li class="page-item ${currentPage === totalPages ? 'disabled' : ''}">
            <button class="page-link" onclick="App.goToPage(${currentPage + 1})" aria-label="Next page">Next</button>
        </li>`;
        
        html += '</ul></nav>';
        container.innerHTML = html;
    },

    /**
     * Go to specific page
     * @param {number} page - Page number
     */
    goToPage(page) {
        if (page < 1 || page > AppState.totalPages) return;
        AppState.currentPage = page;
        this.loadProducts();
    },

    /**
     * Get category name by ID
     * @param {string} categoryId - Category ID
     * @returns {string} Category name
     */
    getCategoryName(categoryId) {
        const category = AppState.categories.find(c => c.id === categoryId);
        return category ? Utils.escapeHtml(category.name) : 'Unknown';
    },

    /**
     * Get building name by ID
     * @param {string} buildingId - Building ID
     * @returns {string} Building name
     */
    getBuildingName(buildingId) {
        const building = AppState.buildings.find(b => b.id === buildingId);
        return building ? Utils.escapeHtml(building.name) : 'Unknown';
    },

    /**
     * Edit product
     * @param {string} productId - Product ID
     */
    editProduct(productId) {
        console.log('Edit product:', productId);
        // Implementation for editing product
    },

    /**
     * Delete product
     * @param {string} productId - Product ID
     */
    async deleteProduct(productId) {
        const confirmed = await UIManager.showConfirm('Are you sure you want to delete this product?');
        if (!confirmed) return;
        
        try {
            await DataService.deleteProduct(productId);
            this.loadProducts();
        } catch (error) {
            console.error('Delete failed:', error);
            UIManager.showError('products-error', 'Failed to delete product');
        }
    },

    /**
     * Load movements
     */
    async loadMovements() {
        console.log('Loading movements...');
        // Implementation for loading movements
    },

    /**
     * Load reports
     */
    async loadReports() {
        console.log('Loading reports...');
        // Implementation for loading reports
    }
};

// Export for browser globals
window.App = App;

// Initialize on DOM ready
if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => App.init());
}
