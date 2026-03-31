/**
 * Inventory Pro - State Management
 * Centralized state with proper reset and cleanup
 */
'use strict';

const AppState = {
    currentUser: null,
    products: [],
    categories: [],
    buildings: [],
    movements: [],
    selectedProductId: null,
    isLoading: false,
    clockInterval: null,
    
    // Pagination state
    currentPage: 1,
    pageSize: AppConfig.PAGE_SIZE,
    totalItems: 0,
    totalPages: 0,
    
    // Filters
    filters: {
        categoryId: null,
        buildingId: null,
        search: '',
        lowStock: false
    },

    /**
     * Reset all state to initial values
     */
    reset() {
        this.currentUser = null;
        this.products = [];
        this.categories = [];
        this.buildings = [];
        this.movements = [];
        this.selectedProductId = null;
        this.isLoading = false;
        this.currentPage = 1;
        this.totalItems = 0;
        this.totalPages = 0;
        this.filters = {
            categoryId: null,
            buildingId: null,
            search: '',
            lowStock: false
        };
        
        if (this.clockInterval) {
            clearInterval(this.clockInterval);
            this.clockInterval = null;
        }
    },

    /**
     * Set loading state
     * @param {boolean} isLoading - Loading status
     */
    setLoading(isLoading) {
        this.isLoading = isLoading;
        if (isLoading) {
            UIManager.showLoading();
        } else {
            UIManager.hideLoading();
        }
    },

    /**
     * Update pagination state
     * @param {Object} pagination - Pagination info
     */
    setPagination(pagination) {
        this.currentPage = pagination.page;
        this.pageSize = pagination.pageSize;
        this.totalItems = pagination.totalItems;
        this.totalPages = pagination.totalPages;
    },

    /**
     * Update filters
     * @param {Object} newFilters - New filter values
     */
    setFilters(newFilters) {
        this.filters = { ...this.filters, ...newFilters };
        this.currentPage = 1; // Reset to first page on filter change
    },

    /**
     * Clear filters
     */
    clearFilters() {
        this.filters = {
            categoryId: null,
            buildingId: null,
            search: '',
            lowStock: false
        };
        this.currentPage = 1;
    }
};

// Freeze the object structure (but allow property changes)
Object.freeze(AppState);

// Export for module systems and browser globals
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AppState;
} else {
    window.AppState = AppState;
}
