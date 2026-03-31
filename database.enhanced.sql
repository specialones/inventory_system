-- ============================================================================
-- INVENTORY PRO DATABASE SCHEMA - SECURITY ENHANCEMENTS
-- Added: Salt column for password hashing, RLS policies, and indexes
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- DROP EXISTING TABLES (in correct order due to foreign keys)
-- ============================================================================
DROP TABLE IF EXISTS movements CASCADE;
DROP TABLE IF EXISTS reservations CASCADE;
DROP TABLE IF EXISTS inventory_items CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS categories CASCADE;
DROP TABLE IF EXISTS suppliers CASCADE;
DROP TABLE IF EXISTS buildings CASCADE;
DROP TABLE IF EXISTS system_config CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Drop functions
DROP FUNCTION IF EXISTS validate_movement_type() CASCADE;
DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;

-- ============================================================================
-- USERS TABLE (with salt for secure password hashing)
-- ============================================================================
CREATE TABLE users (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    salt VARCHAR(64),  -- NEW: Salt for password hashing
    role VARCHAR(50) DEFAULT 'user' NOT NULL,
    permissions JSONB DEFAULT '[]'::JSONB,
    is_active BOOLEAN DEFAULT true,
    last_login TIMESTAMP,
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP,
    created_by UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_by UUID,
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,

    CONSTRAINT valid_role CHECK (role IN ('admin', 'user')),
    CONSTRAINT valid_email CHECK (
        email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
    )
);

-- Add self-references after table creation
ALTER TABLE users 
    ADD CONSTRAINT fk_users_created_by 
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE users 
    ADD CONSTRAINT fk_users_updated_by 
    FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL;

-- Indexes for users
CREATE INDEX idx_users_email_active ON users(email, is_active) WHERE is_active = true;
CREATE INDEX idx_users_role ON users(role) WHERE is_active = true;
CREATE INDEX idx_users_created_at ON users(created_at);
CREATE INDEX idx_users_deleted_at ON users(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- CATEGORIES
-- ============================================================================
CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    parent_id INTEGER,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    metadata JSONB DEFAULT '{}'::JSONB,
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_by UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_by UUID,
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,

    CONSTRAINT fk_categories_parent 
        FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE CASCADE,
    CONSTRAINT fk_categories_created_by 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_categories_updated_by 
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_categories_slug ON categories(slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_categories_parent ON categories(parent_id);
CREATE INDEX idx_categories_name ON categories(name);

-- ============================================================================
-- BUILDINGS
-- ============================================================================
CREATE TABLE buildings (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    address TEXT,
    metadata JSONB DEFAULT '{}'::JSONB,
    is_active BOOLEAN DEFAULT true,
    created_by UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_by UUID,
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,

    CONSTRAINT fk_buildings_created_by 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_buildings_updated_by 
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_buildings_code ON buildings(code) WHERE deleted_at IS NULL;
CREATE INDEX idx_buildings_name ON buildings(name);

-- ============================================================================
-- PRODUCTS (with soft delete support)
-- ============================================================================
CREATE TABLE products (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    sku VARCHAR(100) UNIQUE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category_id INTEGER,
    building_id INTEGER NOT NULL,
    stock_quantity INTEGER DEFAULT 0 NOT NULL,
    reorder_level INTEGER DEFAULT 10 NOT NULL,
    unit_price DECIMAL(10,2),
    unit VARCHAR(50) DEFAULT 'unit',
    barcode VARCHAR(100),
    location VARCHAR(200),
    min_stock INTEGER DEFAULT 0,
    max_stock INTEGER,
    metadata JSONB DEFAULT '{}'::JSONB,
    is_active BOOLEAN DEFAULT true,
    created_by UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_by UUID,
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,
    deleted_by UUID,

    CONSTRAINT fk_products_category 
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_building 
        FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE RESTRICT,
    CONSTRAINT fk_products_created_by 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_updated_by 
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_deleted_by 
        FOREIGN KEY (deleted_by) REFERENCES users(id) ON DELETE SET NULL,
    
    CONSTRAINT positive_stock CHECK (stock_quantity >= 0),
    CONSTRAINT positive_reorder CHECK (reorder_level >= 0)
);

-- Critical indexes for performance
CREATE INDEX idx_products_sku ON products(sku) WHERE deleted_at IS NULL;
CREATE INDEX idx_products_name ON products(name) WHERE deleted_at IS NULL;
CREATE INDEX idx_products_category ON products(category_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_products_building ON products(building_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_products_low_stock ON products(stock_quantity, reorder_level) 
    WHERE deleted_at IS NULL AND stock_quantity <= reorder_level;
CREATE INDEX idx_products_deleted ON products(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- MOVEMENTS (with soft delete support)
-- ============================================================================
CREATE TABLE movements (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    product_id UUID NOT NULL,
    quantity INTEGER NOT NULL,
    movement_type VARCHAR(10) NOT NULL,
    reference_type VARCHAR(50),
    reference_id UUID,
    notes TEXT,
    metadata JSONB DEFAULT '{}'::JSONB,
    performed_by UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,
    deleted_by UUID,

    CONSTRAINT fk_movements_product 
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    CONSTRAINT fk_movements_performed_by 
        FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_movements_deleted_by 
        FOREIGN KEY (deleted_by) REFERENCES users(id) ON DELETE SET NULL,
    
    CONSTRAINT valid_movement_type CHECK (movement_type IN ('IN', 'OUT', 'TRANSFER', 'ADJUSTMENT', 'RETURN')),
    CONSTRAINT positive_quantity CHECK (quantity > 0)
);

-- Indexes for movements
CREATE INDEX idx_movements_product ON movements(product_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_movements_type ON movements(movement_type) WHERE deleted_at IS NULL;
CREATE INDEX idx_movements_created_at ON movements(created_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_movements_deleted ON movements(deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX idx_movements_product_date ON movements(product_id, created_at) WHERE deleted_at IS NULL;

-- ============================================================================
-- SYSTEM CONFIG
-- ============================================================================
CREATE TABLE system_config (
    key VARCHAR(100) PRIMARY KEY,
    value JSONB NOT NULL,
    description TEXT,
    updated_by UUID,
    updated_at TIMESTAMP DEFAULT NOW(),
    
    CONSTRAINT fk_system_config_updated_by 
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Validate movement type
CREATE OR REPLACE FUNCTION validate_movement_type()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.movement_type NOT IN ('IN', 'OUT', 'TRANSFER', 'ADJUSTMENT', 'RETURN') THEN
        RAISE EXCEPTION 'Invalid movement type: %', NEW.movement_type;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Update timestamps
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_buildings_updated_at BEFORE UPDATE ON buildings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_system_config_updated_at BEFORE UPDATE ON system_config
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Validate movement type on insert/update
CREATE TRIGGER validate_movement_type_trigger
    BEFORE INSERT OR UPDATE ON movements
    FOR EACH ROW EXECUTE FUNCTION validate_movement_type();

-- ============================================================================
-- VIEWS
-- ============================================================================

-- Stock alerts view (only non-deleted products)
CREATE OR REPLACE VIEW stock_alerts AS
SELECT 
    p.id,
    p.sku,
    p.name,
    p.stock_quantity,
    p.reorder_level,
    p.min_stock,
    CASE 
        WHEN p.stock_quantity = 0 THEN 'OUT_OF_STOCK'
        WHEN p.stock_quantity <= p.min_stock THEN 'CRITICAL'
        WHEN p.stock_quantity <= p.reorder_level THEN 'LOW'
        ELSE 'OK'
    END as alert_level,
    c.name as category_name,
    b.name as building_name
FROM products p
LEFT JOIN categories c ON p.category_id = c.id
LEFT JOIN buildings b ON p.building_id = b.id
WHERE p.deleted_at IS NULL
  AND p.is_active = true;

-- Inventory summary by building (only non-deleted)
CREATE OR REPLACE VIEW inventory_summary_by_building AS
SELECT 
    b.id as building_id,
    b.code as building_code,
    b.name as building_name,
    COUNT(DISTINCT p.id) as total_products,
    COALESCE(SUM(p.stock_quantity), 0) as total_items,
    COUNT(CASE WHEN p.stock_quantity <= p.reorder_level THEN 1 END) as low_stock_count
FROM buildings b
LEFT JOIN products p ON b.id = p.building_id AND p.deleted_at IS NULL
WHERE b.deleted_at IS NULL
GROUP BY b.id, b.code, b.name;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Enable RLS for all tables
-- ============================================================================

-- Users table RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Allow users to read their own data
CREATE POLICY users_select_own ON users
    FOR SELECT
    USING (auth.uid() = id OR EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ));

-- Allow admins to manage all users
CREATE POLICY users_admin_all ON users
    FOR ALL
    USING (EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ))
    WITH CHECK (EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ));

-- Categories RLS
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY categories_select_active ON categories
    FOR SELECT
    USING (deleted_at IS NULL);

CREATE POLICY categories_admin_all ON categories
    FOR ALL
    USING (EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ))
    WITH CHECK (EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ));

-- Buildings RLS
ALTER TABLE buildings ENABLE ROW LEVEL SECURITY;

CREATE POLICY buildings_select_active ON buildings
    FOR SELECT
    USING (deleted_at IS NULL);

CREATE POLICY buildings_admin_all ON buildings
    FOR ALL
    USING (EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ))
    WITH CHECK (EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ));

-- Products RLS
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

CREATE POLICY products_select_active ON products
    FOR SELECT
    USING (deleted_at IS NULL);

CREATE POLICY products_admin_all ON products
    FOR ALL
    USING (EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ))
    WITH CHECK (EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ));

-- Movements RLS
ALTER TABLE movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY movements_select_active ON movements
    FOR SELECT
    USING (deleted_at IS NULL);

CREATE POLICY movements_admin_all ON movements
    FOR ALL
    USING (EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ))
    WITH CHECK (EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ));

-- System config RLS
ALTER TABLE system_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY system_config_select ON system_config
    FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY system_config_admin_all ON system_config
    FOR ALL
    USING (EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ))
    WITH CHECK (EXISTS (
        SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'
    ));

-- ============================================================================
-- INITIAL DATA
-- ============================================================================

-- Default admin user (password: admin123 - CHANGE IMMEDIATELY!)
-- The password hash is for 'admin123' with a sample salt
INSERT INTO users (email, full_name, password_hash, salt, role, is_active) VALUES
('admin@inventory.pro', 'System Administrator', 
 '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918', 
 'default_salt_change_in_production',
 'admin', true);

-- System configuration
INSERT INTO system_config (key, value, description) VALUES
('app_version', '{"major": 2, "minor": 0, "patch": 0}', 'Application version'),
('security', '{"min_password_length": 6, "max_login_attempts": 5, "lockout_duration_minutes": 30}', 'Security settings'),
('pagination', '{"default_page_size": 20, "max_page_size": 100}', 'Pagination settings');

-- ============================================================================
-- NOTES FOR MIGRATION
-- ============================================================================
-- 1. Existing users with plain text passwords will need to reset passwords
-- 2. Run this script in a transaction for production deployments
-- 3. Update the admin password immediately after deployment
-- 4. Consider using Supabase Auth instead of custom authentication
-- ============================================================================
