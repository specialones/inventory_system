-- ============================================================================
-- INVENTORY PRO DATABASE SCHEMA (UPDATED - Expanded Movement Types)
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- FIRST: DROP ALL TABLES IN CORRECT ORDER (CASCADE to handle dependencies)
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
DROP FUNCTION IF EXISTS validate_reservation_status() CASCADE;
DROP FUNCTION IF EXISTS record_stock_movement(BIGINT, INTEGER, VARCHAR, TEXT, VARCHAR, UUID, INTEGER, VARCHAR, VARCHAR, VARCHAR) CASCADE;
DROP FUNCTION IF EXISTS record_stock_movement(BIGINT, INTEGER, VARCHAR, TEXT, VARCHAR, UUID, INTEGER, VARCHAR, VARCHAR) CASCADE;
DROP FUNCTION IF EXISTS record_stock_movement(BIGINT, INTEGER, VARCHAR, TEXT, VARCHAR, UUID) CASCADE;
DROP FUNCTION IF EXISTS transfer_stock(BIGINT, BIGINT, INTEGER, TEXT, VARCHAR, UUID) CASCADE;
DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;

-- Drop views
DROP VIEW IF EXISTS stock_alerts CASCADE;
DROP VIEW IF EXISTS inventory_summary_by_building CASCADE;
DROP VIEW IF EXISTS movement_type_debug CASCADE;

-- ============================================================================
-- USERS TABLE (MUST BE CREATED FIRST)
-- ============================================================================
CREATE TABLE users (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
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

    CONSTRAINT valid_role CHECK (role IN ('admin')),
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

CREATE INDEX idx_users_email_active ON users(email, is_active) WHERE is_active = true;
CREATE INDEX idx_users_role ON users(role) WHERE is_active = true;
CREATE INDEX idx_users_created_at ON users(created_at);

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

CREATE INDEX idx_system_config_updated_at ON system_config(updated_at);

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

    CONSTRAINT valid_slug CHECK (slug ~ '^[a-z0-9-]+$'),
    CONSTRAINT valid_name_length CHECK (char_length(name) >= 2),
    CONSTRAINT fk_categories_parent 
        FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE CASCADE,
    CONSTRAINT fk_categories_created_by 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_categories_updated_by 
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_categories_parent_id ON categories(parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX idx_categories_is_active ON categories(is_active) WHERE is_active = true;
CREATE INDEX idx_categories_display_order ON categories(display_order);

-- ============================================================================
-- BUILDINGS
-- ============================================================================
CREATE TABLE buildings (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    address JSONB,
    location_address TEXT,
    is_active BOOLEAN DEFAULT true,
    created_by UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_by UUID,
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,

    CONSTRAINT valid_code CHECK (code ~ '^[A-Z0-9_-]+$'),
    CONSTRAINT fk_buildings_created_by 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_buildings_updated_by 
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_buildings_code ON buildings(code) WHERE is_active = true;
CREATE INDEX idx_buildings_is_active ON buildings(is_active) WHERE is_active = true;

-- ============================================================================
-- SUPPLIERS
-- ============================================================================
CREATE TABLE suppliers (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    contact_person VARCHAR(200),
    email VARCHAR(255),
    phone VARCHAR(50),
    address TEXT,
    tax_id VARCHAR(100),
    payment_terms VARCHAR(100),
    rating DECIMAL(3,2) CHECK (rating >= 0 AND rating <= 5),
    is_active BOOLEAN DEFAULT true,
    created_by UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_by UUID,
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,

    CONSTRAINT valid_email CHECK (
        email IS NULL OR email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
    ),
    CONSTRAINT fk_suppliers_created_by 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_suppliers_updated_by 
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_suppliers_code ON suppliers(code) WHERE is_active = true;
CREATE INDEX idx_suppliers_is_active ON suppliers(is_active) WHERE is_active = true;

-- ============================================================================
-- PRODUCTS
-- ============================================================================
CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    sku VARCHAR(50) UNIQUE NOT NULL,
    barcode VARCHAR(100) UNIQUE,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    stock_quantity INTEGER DEFAULT 0 CHECK (stock_quantity >= 0),
    min_stock_level INTEGER DEFAULT 0 CHECK (min_stock_level >= 0),
    max_stock_level INTEGER DEFAULT 0 CHECK (max_stock_level >= 0),
    unit_of_measure VARCHAR(20) DEFAULT 'unit',
    weight DECIMAL(10,3),
    dimensions JSONB,
    category_id INTEGER,
    supplier_id INTEGER,
    building_id INTEGER,
    reorder_level INTEGER DEFAULT 10 CHECK (reorder_level >= 0),
    reorder_quantity INTEGER DEFAULT 0 CHECK (reorder_quantity >= 0),
    is_active BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_by UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_by UUID,
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,

    CONSTRAINT valid_sku CHECK (sku ~ '^[A-Z0-9_-]+$'),
    CONSTRAINT fk_products_category 
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_supplier 
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_building 
        FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_created_by 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_updated_by 
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_products_sku ON products(sku) WHERE is_active = true;
CREATE INDEX idx_products_barcode ON products(barcode) WHERE barcode IS NOT NULL;
CREATE INDEX idx_products_category_id ON products(category_id);
CREATE INDEX idx_products_supplier_id ON products(supplier_id);
CREATE INDEX idx_products_building_id ON products(building_id);
CREATE INDEX idx_products_is_active ON products(is_active) WHERE is_active = true;
CREATE INDEX idx_products_reorder_level ON products(reorder_level, stock_quantity) WHERE is_active = true;

-- ============================================================================
-- INVENTORY ITEMS
-- ============================================================================
CREATE TABLE inventory_items (
    id BIGSERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL,
    building_id INTEGER NOT NULL,
    stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    reserved_quantity INTEGER DEFAULT 0 CHECK (reserved_quantity >= 0),
    available_quantity INTEGER GENERATED ALWAYS AS 
        (stock_quantity - reserved_quantity) STORED,
    bin_location VARCHAR(50),
    batch_number VARCHAR(100),
    expiry_date DATE,
    created_by UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_by UUID,
    updated_at TIMESTAMP DEFAULT NOW(),
    
    CONSTRAINT fk_inventory_items_product 
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    CONSTRAINT fk_inventory_items_building 
        FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE,
    CONSTRAINT fk_inventory_items_created_by 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_inventory_items_updated_by 
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL,
    
    UNIQUE(product_id, building_id, batch_number)
);

CREATE INDEX idx_inventory_items_product_id ON inventory_items(product_id);
CREATE INDEX idx_inventory_items_building_id ON inventory_items(building_id);
CREATE INDEX idx_inventory_items_reorder ON inventory_items(product_id, stock_quantity);
CREATE INDEX idx_inventory_items_expiry ON inventory_items(expiry_date) WHERE expiry_date IS NOT NULL;
CREATE INDEX idx_inventory_items_bin_location ON inventory_items(bin_location) WHERE bin_location IS NOT NULL;

-- ============================================================================
-- MOVEMENTS (EXPANDED MOVEMENT TYPES)
-- ============================================================================
CREATE TABLE movements (
    id BIGSERIAL PRIMARY KEY,
    product_id INTEGER,
    inventory_item_id BIGINT,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    movement_type VARCHAR(20) NOT NULL,
    reference_type VARCHAR(50),
    reference_id VARCHAR(100),
    reference_number VARCHAR(100),
    reference VARCHAR(100),
    notes TEXT,
    old_quantity INTEGER,
    new_quantity INTEGER,
    user_id UUID,
    performed_by UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    
    CONSTRAINT fk_movements_product 
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
    CONSTRAINT fk_movements_inventory_item 
        FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id) ON DELETE SET NULL,
    CONSTRAINT fk_movements_user 
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_movements_performed_by 
        FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_movements_product_id ON movements(product_id);
CREATE INDEX idx_movements_inventory_item_id ON movements(inventory_item_id);
CREATE INDEX idx_movements_created_at ON movements(created_at);
CREATE INDEX idx_movements_movement_type ON movements(movement_type);
CREATE INDEX idx_movements_reference_number ON movements(reference_number);
CREATE INDEX idx_movements_reference ON movements(reference);
CREATE INDEX idx_movements_reference_id ON movements(reference_id);
CREATE INDEX idx_movements_user_id ON movements(user_id);
CREATE INDEX idx_movements_performed_by ON movements(performed_by);

-- ============================================================================
-- TRIGGER FUNCTION TO VALIDATE AND NORMALIZE MOVEMENT TYPES (EXPANDED)
-- ============================================================================
CREATE OR REPLACE FUNCTION validate_movement_type()
RETURNS TRIGGER AS $$
BEGIN
    -- Convert to uppercase and trim whitespace
    NEW.movement_type := UPPER(TRIM(NEW.movement_type));
    
    -- Map common aliases to standard types
    IF NEW.movement_type IN ('IN', 'RECEIVED', 'PURCHASE', 'PURCHASE_ORDER', 'PO') THEN
        NEW.movement_type := 'RECEIPT';
    ELSIF NEW.movement_type IN ('OUT', 'ISSUED', 'SALE', 'SALES_ORDER', 'SO', 'CONSUMPTION') THEN
        NEW.movement_type := 'ISSUE';
    ELSIF NEW.movement_type IN ('MOVE', 'RELOCATE', 'LOCATION_CHANGE') THEN
        NEW.movement_type := 'TRANSFER';
    ELSIF NEW.movement_type IN ('ADJ', 'CORRECTION', 'COUNT', 'INVENTORY_COUNT') THEN
        NEW.movement_type := 'ADJUSTMENT';
    ELSIF NEW.movement_type IN ('RTN', 'CUSTOMER_RETURN', 'RETURN_FROM_CUSTOMER') THEN
        NEW.movement_type := 'RETURN';
    ELSIF NEW.movement_type IN ('WO', 'SCRAP', 'DAMAGED', 'EXPIRED') THEN
        NEW.movement_type := 'WRITE_OFF';
    END IF;
    
    -- Validate against allowed types
    IF NEW.movement_type NOT IN ('RECEIPT', 'ISSUE', 'TRANSFER', 'ADJUSTMENT', 'RETURN', 'WRITE_OFF') THEN
        RAISE EXCEPTION 'Invalid movement_type: "%". Allowed values: RECEIPT, ISSUE, TRANSFER, ADJUSTMENT, RETURN, WRITE_OFF (or aliases: IN, OUT, MOVE, etc.)', 
            NEW.movement_type;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for movement type validation
CREATE TRIGGER validate_movement_type_trigger
    BEFORE INSERT OR UPDATE ON movements
    FOR EACH ROW
    EXECUTE FUNCTION validate_movement_type();

-- ============================================================================
-- RESERVATIONS
-- ============================================================================
CREATE TABLE reservations (
    id BIGSERIAL PRIMARY KEY,
    inventory_item_id BIGINT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    reference_type VARCHAR(50) NOT NULL,
    reference_id VARCHAR(100) NOT NULL,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    expires_at TIMESTAMP,
    created_by UUID,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),

    CONSTRAINT valid_expiry CHECK (expires_at > created_at),
    CONSTRAINT fk_reservations_inventory_item 
        FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id) ON DELETE CASCADE,
    CONSTRAINT fk_reservations_created_by 
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Trigger for reservation status validation
CREATE OR REPLACE FUNCTION validate_reservation_status()
RETURNS TRIGGER AS $$
BEGIN
    NEW.status := UPPER(TRIM(NEW.status));
    IF NEW.status NOT IN ('ACTIVE', 'FULFILLED', 'CANCELLED', 'EXPIRED') THEN
        RAISE EXCEPTION 'Invalid status: "%". Allowed values: ACTIVE, FULFILLED, CANCELLED, EXPIRED', NEW.status;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER validate_reservation_status_trigger
    BEFORE INSERT OR UPDATE ON reservations
    FOR EACH ROW
    EXECUTE FUNCTION validate_reservation_status();

CREATE INDEX idx_reservations_inventory_item_id ON reservations(inventory_item_id);
CREATE INDEX idx_reservations_reference ON reservations(reference_type, reference_id);
CREATE INDEX idx_reservations_status ON reservations(status) WHERE status = 'ACTIVE';
CREATE INDEX idx_reservations_expires_at ON reservations(expires_at) WHERE expires_at IS NOT NULL;

-- ============================================================================
-- FUNCTION: Update timestamp trigger function
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- FUNCTION: Record Stock Movement (UPDATED)
-- ============================================================================
CREATE OR REPLACE FUNCTION record_stock_movement(
    p_inventory_item_id BIGINT,
    p_quantity INTEGER,
    p_movement_type VARCHAR,
    p_notes TEXT DEFAULT NULL,
    p_reference_number VARCHAR DEFAULT NULL,
    p_user_id UUID DEFAULT NULL,
    p_product_id INTEGER DEFAULT NULL,
    p_reference VARCHAR DEFAULT NULL,
    p_reference_type VARCHAR DEFAULT NULL,
    p_reference_id VARCHAR DEFAULT NULL
)
RETURNS BIGINT AS $$
DECLARE
    v_stock INTEGER;
    v_reserved INTEGER;
    v_product_id INTEGER;
    v_old_quantity INTEGER;
    v_new_quantity INTEGER;
    v_movement_id BIGINT;
    v_normalized_type VARCHAR;
BEGIN
    -- Normalize movement type using the same mapping as trigger
    v_normalized_type := UPPER(TRIM(p_movement_type));
    
    -- Map common aliases
    IF v_normalized_type IN ('IN', 'RECEIVED', 'PURCHASE', 'PURCHASE_ORDER', 'PO') THEN
        v_normalized_type := 'RECEIPT';
    ELSIF v_normalized_type IN ('OUT', 'ISSUED', 'SALE', 'SALES_ORDER', 'SO', 'CONSUMPTION') THEN
        v_normalized_type := 'ISSUE';
    ELSIF v_normalized_type IN ('MOVE', 'RELOCATE', 'LOCATION_CHANGE') THEN
        v_normalized_type := 'TRANSFER';
    ELSIF v_normalized_type IN ('ADJ', 'CORRECTION', 'COUNT', 'INVENTORY_COUNT') THEN
        v_normalized_type := 'ADJUSTMENT';
    ELSIF v_normalized_type IN ('RTN', 'CUSTOMER_RETURN', 'RETURN_FROM_CUSTOMER') THEN
        v_normalized_type := 'RETURN';
    ELSIF v_normalized_type IN ('WO', 'SCRAP', 'DAMAGED', 'EXPIRED') THEN
        v_normalized_type := 'WRITE_OFF';
    END IF;
    
    -- Validate movement type
    IF v_normalized_type NOT IN ('RECEIPT', 'ISSUE', 'TRANSFER', 'ADJUSTMENT', 'RETURN', 'WRITE_OFF') THEN
        RAISE EXCEPTION 'Invalid movement_type: "%". Allowed values: RECEIPT, ISSUE, TRANSFER, ADJUSTMENT, RETURN, WRITE_OFF (or aliases: IN, OUT, MOVE, etc.)', 
            p_movement_type;
    END IF;
    
    -- Get inventory item details with lock
    SELECT product_id, stock_quantity, reserved_quantity 
    INTO v_product_id, v_stock, v_reserved
    FROM inventory_items
    WHERE id = p_inventory_item_id
    FOR UPDATE;

    -- Use provided product_id or the one from inventory
    v_product_id := COALESCE(p_product_id, v_product_id);
    
    -- Store old quantity for audit
    v_old_quantity := v_stock;
    
    -- Validate movement type and quantity
    IF v_normalized_type IN ('ISSUE', 'WRITE_OFF') THEN
        -- Check available quantity (stock - reserved)
        IF (v_stock - v_reserved) < p_quantity THEN
            RAISE EXCEPTION 'Not enough available stock. Available: %, Requested: %', 
                (v_stock - v_reserved), p_quantity;
        END IF;
        
        -- Calculate new quantity
        v_new_quantity := v_stock - p_quantity;
        
        -- Update inventory
        UPDATE inventory_items
        SET stock_quantity = v_new_quantity,
            updated_at = NOW()
        WHERE id = p_inventory_item_id;
        
    ELSIF v_normalized_type IN ('RECEIPT', 'RETURN') THEN
        v_new_quantity := v_stock + p_quantity;
        
        UPDATE inventory_items
        SET stock_quantity = v_new_quantity,
            updated_at = NOW()
        WHERE id = p_inventory_item_id;
        
    ELSIF v_normalized_type = 'TRANSFER' THEN
        v_new_quantity := v_stock - p_quantity;
        
        UPDATE inventory_items
        SET stock_quantity = v_new_quantity,
            updated_at = NOW()
        WHERE id = p_inventory_item_id;
        
    ELSIF v_normalized_type = 'ADJUSTMENT' THEN
        -- Adjustment can increase or decrease stock
        v_new_quantity := p_quantity; -- p_quantity is the new quantity for adjustments
        v_old_quantity := v_stock;
        
        UPDATE inventory_items
        SET stock_quantity = v_new_quantity,
            updated_at = NOW()
        WHERE id = p_inventory_item_id;
        
    ELSE
        RAISE EXCEPTION 'Invalid movement type: %', v_normalized_type;
    END IF;
    
    -- Update total stock in products table
    IF v_normalized_type != 'ADJUSTMENT' THEN
        UPDATE products
        SET stock_quantity = stock_quantity + 
            CASE 
                WHEN v_normalized_type IN ('ISSUE', 'WRITE_OFF', 'TRANSFER') THEN -p_quantity
                WHEN v_normalized_type IN ('RECEIPT', 'RETURN') THEN p_quantity
                ELSE 0
            END,
            updated_at = NOW()
        WHERE id = v_product_id;
    ELSE
        -- For adjustments, recalculate total from inventory_items
        UPDATE products
        SET stock_quantity = COALESCE(
            (SELECT SUM(stock_quantity) 
             FROM inventory_items 
             WHERE product_id = v_product_id), 0),
            updated_at = NOW()
        WHERE id = v_product_id;
    END IF;
    
    -- Record the movement (trigger will normalize and validate)
    INSERT INTO movements (
        product_id, 
        inventory_item_id, 
        quantity, 
        movement_type, 
        notes, 
        reference_number, 
        reference,
        reference_type,
        reference_id,
        old_quantity,
        new_quantity,
        user_id,
        performed_by
    ) VALUES (
        v_product_id, 
        p_inventory_item_id, 
        p_quantity, 
        v_normalized_type,
        p_notes, 
        p_reference_number, 
        p_reference,
        p_reference_type,
        p_reference_id,
        v_old_quantity,
        v_new_quantity,
        p_user_id,
        p_user_id
    ) RETURNING id INTO v_movement_id;
    
    RETURN v_movement_id;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error recording stock movement: %', SQLERRM;
        RAISE;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- FUNCTION: Transfer Stock Between Locations
-- ============================================================================
CREATE OR REPLACE FUNCTION transfer_stock(
    p_source_inventory_id BIGINT,
    p_destination_inventory_id BIGINT,
    p_quantity INTEGER,
    p_notes TEXT DEFAULT NULL,
    p_reference_number VARCHAR DEFAULT NULL,
    p_user_id UUID DEFAULT NULL
)
RETURNS BIGINT AS $$
DECLARE
    v_source_product_id INTEGER;
    v_dest_product_id INTEGER;
BEGIN
    -- Get product IDs
    SELECT product_id INTO v_source_product_id
    FROM inventory_items WHERE id = p_source_inventory_id;
    
    SELECT product_id INTO v_dest_product_id
    FROM inventory_items WHERE id = p_destination_inventory_id;
    
    -- Validate same product
    IF v_source_product_id != v_dest_product_id THEN
        RAISE EXCEPTION 'Cannot transfer between different products';
    END IF;
    
    -- Record source movement (issue)
    PERFORM record_stock_movement(
        p_source_inventory_id,
        p_quantity,
        'TRANSFER',
        COALESCE(p_notes, '') || ' - Transfer out',
        p_reference_number,
        p_user_id,
        v_source_product_id,
        NULL,
        'TRANSFER_OUT',
        p_reference_number
    );
    
    -- Record destination movement (receipt)
    PERFORM record_stock_movement(
        p_destination_inventory_id,
        p_quantity,
        'RECEIPT',
        COALESCE(p_notes, '') || ' - Transfer in',
        p_reference_number,
        p_user_id,
        v_dest_product_id,
        NULL,
        'TRANSFER_IN',
        p_reference_number
    );
    
    RETURN 1; -- Success
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error transferring stock: %', SQLERRM;
        RAISE;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- VIEW: Stock Levels with Alerts
-- ============================================================================
CREATE VIEW stock_alerts AS
SELECT 
    p.id AS product_id,
    p.sku,
    p.name,
    p.reorder_level,
    p.min_stock_level,
    p.max_stock_level,
    COALESCE(SUM(ii.stock_quantity), 0) AS total_stock,
    CASE 
        WHEN COALESCE(SUM(ii.stock_quantity), 0) <= p.reorder_level THEN 'LOW_STOCK'
        WHEN COALESCE(SUM(ii.stock_quantity), 0) >= p.max_stock_level THEN 'OVER_STOCK'
        WHEN COALESCE(SUM(ii.stock_quantity), 0) <= p.min_stock_level THEN 'CRITICAL'
        ELSE 'OK'
    END AS stock_status,
    p.is_active
FROM products p
LEFT JOIN inventory_items ii ON p.id = ii.product_id
WHERE p.is_active = true AND p.deleted_at IS NULL
GROUP BY p.id, p.sku, p.name, p.reorder_level, p.min_stock_level, p.max_stock_level, p.is_active;

-- ============================================================================
-- VIEW: Inventory Summary by Building
-- ============================================================================
CREATE VIEW inventory_summary_by_building AS
SELECT 
    b.id AS building_id,
    b.code AS building_code,
    b.name AS building_name,
    COUNT(DISTINCT ii.product_id) AS unique_products,
    SUM(ii.stock_quantity) AS total_stock_quantity,
    SUM(ii.reserved_quantity) AS total_reserved_quantity,
    SUM(ii.available_quantity) AS total_available_quantity,
    COUNT(DISTINCT CASE WHEN ii.stock_quantity <= p.reorder_level THEN ii.product_id END) AS products_below_reorder
FROM buildings b
LEFT JOIN inventory_items ii ON b.id = ii.building_id
LEFT JOIN products p ON ii.product_id = p.id
WHERE b.is_active = true AND b.deleted_at IS NULL
GROUP BY b.id, b.code, b.name;

-- ============================================================================
-- DEBUG VIEW: Show movement types (for troubleshooting)
-- ============================================================================
CREATE VIEW movement_type_debug AS
SELECT 
    movement_type,
    COUNT(*) as count,
    MIN(created_at) as first_occurrence,
    MAX(created_at) as last_occurrence
FROM movements
GROUP BY movement_type
ORDER BY movement_type;

-- ============================================================================
-- Apply update_updated_at trigger to all tables with updated_at column
-- ============================================================================
DO $$
DECLARE
    table_name TEXT;
BEGIN
    FOR table_name IN 
        SELECT tablename 
        FROM pg_tables 
        WHERE schemaname = 'public' 
        AND tablename IN ('users', 'categories', 'buildings', 'suppliers', 'products', 'inventory_items', 'reservations')
    LOOP
        EXECUTE format('
            DROP TRIGGER IF EXISTS update_%I_updated_at ON %I;
            CREATE TRIGGER update_%I_updated_at
                BEFORE UPDATE ON %I
                FOR EACH ROW
                EXECUTE FUNCTION update_updated_at_column();
        ', table_name, table_name, table_name, table_name);
    END LOOP;
END;
$$;

-- ============================================================================
-- INITIAL DATA: System Configuration
-- ============================================================================
INSERT INTO system_config (key, value, description) VALUES
    ('company_info', '{"name": "Inventory Pro", "tax_id": "", "address": ""}', 'Company information settings'),
    ('stock_settings', '{"low_stock_threshold": 10, "critical_stock_threshold": 5, "enable_reservations": true}', 'Global stock management settings'),
    ('notification_settings', '{"email_alerts": true, "low_stock_alert": true, "daily_summary": false}', 'Notification configuration')
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- INITIAL USER: Create default admin
-- ============================================================================
INSERT INTO users (id, email, full_name, password_hash, role, permissions) VALUES
    (gen_random_uuid(), 'admin@inventorypro.com', 'System Administrator', 
     crypt('ChangeMe123!', gen_salt('bf')), 
     'admin', 
     '["*"]'::JSONB)
ON CONFLICT (email) DO NOTHING;

-- ============================================================================
-- FINAL VERIFICATION
-- ============================================================================
DO $$
DECLARE
    v_user_count INTEGER;
    v_movement_types TEXT;
BEGIN
    SELECT COUNT(*) INTO v_user_count FROM users;
    
    RAISE NOTICE '============================================';
    RAISE NOTICE 'Database schema created successfully!';
    RAISE NOTICE '============================================';
    RAISE NOTICE 'Users created: %', v_user_count;
    RAISE NOTICE 'Default admin user: admin@inventorypro.com';
    RAISE NOTICE 'Default password: ChangeMe123!';
    RAISE NOTICE '';
    RAISE NOTICE 'MOVEMENT TYPE MAPPING:';
    RAISE NOTICE '- "IN" -> RECEIPT';
    RAISE NOTICE '- "OUT" -> ISSUE';  
    RAISE NOTICE '- "MOVE" -> TRANSFER';
    RAISE NOTICE '- "ADJ" -> ADJUSTMENT';
    RAISE NOTICE '- "RTN" -> RETURN';
    RAISE NOTICE '- "WO" -> WRITE_OFF';
    RAISE NOTICE '';
    RAISE NOTICE 'All movement types are now case-insensitive and support common aliases!';
    RAISE NOTICE '';
    RAISE NOTICE 'PLEASE CHANGE THE DEFAULT PASSWORD IMMEDIATELY AFTER FIRST LOGIN!';
    RAISE NOTICE '============================================';
END;
$$;