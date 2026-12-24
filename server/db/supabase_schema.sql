-- ====================================================================
-- Tech Station Official PostgreSQL Migration & RLS Schema for Supabase
-- Project Reference: texgscrozgbeyoftzdiw
-- Execute this script in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/texgscrozgbeyoftzdiw/sql/new
--
-- Safe & idempotent: uses IF NOT EXISTS / ADD COLUMN IF NOT EXISTS /
-- ON CONFLICT DO NOTHING. Does not drop any existing tables or data.
-- ====================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Store Settings Table
CREATE TABLE IF NOT EXISTS public.settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_name VARCHAR(120) DEFAULT 'Tech Station',
    tagline VARCHAR(255) DEFAULT 'Powering Your Digital World.',
    support_phone VARCHAR(50) DEFAULT '+880 1700-123456',
    support_email VARCHAR(120) DEFAULT 'support@techstation.com',
    store_address TEXT DEFAULT 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh',
    admin_whatsapp VARCHAR(50) DEFAULT '+8801700123456',
    inside_dhaka_shipping_fee NUMERIC(10, 2) DEFAULT 60,
    outside_dhaka_shipping_fee NUMERIC(10, 2) DEFAULT 120,
    free_shipping_threshold NUMERIC(10, 2) DEFAULT 5000,
    google_sheet_webhook_url TEXT DEFAULT '',
    google_sheet_sync_enabled BOOLEAN DEFAULT true,
    last_memo_sequence INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS last_memo_sequence INT NOT NULL DEFAULT 0;

-- Insert default settings row if table is empty
INSERT INTO public.settings (store_name, tagline, support_phone, support_email, store_address, admin_whatsapp)
SELECT 'Tech Station', 'Powering Your Digital World.', '+880 1700-123456', 'support@techstation.com', 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh', '+8801700123456'
WHERE NOT EXISTS (SELECT 1 FROM public.settings);

-- 3. Users Table (Authentication & RBAC)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    email VARCHAR(180) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(30) DEFAULT '',
    address TEXT DEFAULT '',
    role VARCHAR(30) DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS address TEXT DEFAULT '';

-- 4. Categories Table
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(120) NOT NULL UNIQUE,
    name_bn VARCHAR(120) DEFAULT '',
    slug VARCHAR(140) UNIQUE,
    description TEXT DEFAULT '',
    image TEXT DEFAULT '',
    active BOOLEAN DEFAULT true,
    display_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Products Table
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    name_bn VARCHAR(255) DEFAULT '',
    slug VARCHAR(280) UNIQUE,
    brand VARCHAR(120) DEFAULT '',
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    category_name VARCHAR(120) DEFAULT 'General',
    description TEXT DEFAULT '',
    description_bn TEXT DEFAULT '',
    price NUMERIC(12, 2) NOT NULL DEFAULT 0,
    discount_price NUMERIC(12, 2) DEFAULT NULL,
    stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
    sku VARCHAR(80) UNIQUE,
    images TEXT[] DEFAULT ARRAY[]::TEXT[],
    specifications JSONB DEFAULT '[]'::jsonb,
    featured BOOLEAN DEFAULT false,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_sku ON public.products(sku);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_name);
CREATE INDEX IF NOT EXISTS idx_products_active ON public.products(active);

-- 6. Customers Table
CREATE TABLE IF NOT EXISTS public.customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NOT NULL UNIQUE,
    whatsapp_phone VARCHAR(20) DEFAULT '',
    imo_phone VARCHAR(20) DEFAULT '',
    email VARCHAR(180) DEFAULT '',
    division VARCHAR(60) DEFAULT 'Dhaka',
    district VARCHAR(60) DEFAULT 'Dhaka',
    area VARCHAR(100) DEFAULT '',
    street VARCHAR(180) DEFAULT '',
    house VARCHAR(100) DEFAULT '',
    shipping_address TEXT NOT NULL,
    latitude DOUBLE PRECISION DEFAULT NULL,
    longitude DOUBLE PRECISION DEFAULT NULL,
    is_primary_same_as_whatsapp BOOLEAN DEFAULT true,
    whatsapp_consent BOOLEAN DEFAULT true,
    orders_count INT DEFAULT 1,
    total_spent NUMERIC(12, 2) DEFAULT 0,
    first_order_at TIMESTAMPTZ DEFAULT NOW(),
    last_order_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers(phone);

-- 7. Customer Contact History (Audit Trail)
CREATE TABLE IF NOT EXISTS public.customer_contact_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID REFERENCES public.customers(id) ON DELETE CASCADE,
    previous_phone VARCHAR(30),
    new_phone VARCHAR(30),
    previous_whatsapp VARCHAR(30),
    new_whatsapp VARCHAR(30),
    previous_imo VARCHAR(30),
    new_imo VARCHAR(30),
    changed_by VARCHAR(50) DEFAULT 'customer',
    changed_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Orders Table
CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id VARCHAR(50) UNIQUE NOT NULL,
    memo_serial VARCHAR(60) UNIQUE NOT NULL,
    memo_access_token VARCHAR(64) DEFAULT '',
    customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    customer_name VARCHAR(150) NOT NULL,
    customer_email VARCHAR(180) DEFAULT '',
    customer_phone VARCHAR(20) NOT NULL,
    whatsapp_phone VARCHAR(20) DEFAULT '',
    imo_phone VARCHAR(20) DEFAULT '',
    is_primary_same_as_whatsapp BOOLEAN DEFAULT true,
    whatsapp_consent BOOLEAN DEFAULT true,
    whatsapp_consent_at TIMESTAMPTZ DEFAULT NOW(),
    division VARCHAR(60) DEFAULT 'Dhaka',
    district VARCHAR(60) DEFAULT 'Dhaka',
    area VARCHAR(100) DEFAULT '',
    street VARCHAR(180) DEFAULT '',
    house VARCHAR(100) DEFAULT '',
    shipping_address TEXT NOT NULL,
    latitude DOUBLE PRECISION DEFAULT NULL,
    longitude DOUBLE PRECISION DEFAULT NULL,
    address_verification_status VARCHAR(40) DEFAULT 'manual_fallback',
    delivery_instructions TEXT DEFAULT '',
    preferred_contact_method VARCHAR(50) DEFAULT 'WhatsApp',
    subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
    shipping_fee NUMERIC(10, 2) NOT NULL DEFAULT 60,
    discount NUMERIC(10, 2) NOT NULL DEFAULT 0,
    total NUMERIC(12, 2) NOT NULL DEFAULT 0,
    payment_method VARCHAR(60) DEFAULT 'Cash on Delivery (COD)',
    payment_status VARCHAR(40) DEFAULT 'Unpaid',
    status VARCHAR(40) DEFAULT 'Pending',
    memo_pdf_url TEXT DEFAULT '',
    memo_pdf_path TEXT DEFAULT '',
    memo_pdf_generated_at TIMESTAMPTZ DEFAULT NULL,
    whatsapp_status VARCHAR(40) DEFAULT 'pending',
    whatsapp_message_id VARCHAR(120) DEFAULT '',
    whatsapp_error TEXT DEFAULT '',
    whatsapp_sent_at TIMESTAMPTZ DEFAULT NULL,
    whatsapp_attempts INT DEFAULT 0,
    google_sheet_sync_status VARCHAR(40) DEFAULT 'pending',
    google_sheet_row_index INT DEFAULT NULL,
    google_sheet_synced_at TIMESTAMPTZ DEFAULT NULL,
    google_sheet_error TEXT DEFAULT '',
    google_sheet_attempts INT DEFAULT 0,
    admin_notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS whatsapp_sent_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS whatsapp_attempts INT DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS google_sheet_synced_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS google_sheet_error TEXT DEFAULT '';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS google_sheet_attempts INT DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_orders_order_id ON public.orders(order_id);
CREATE INDEX IF NOT EXISTS idx_orders_memo_serial ON public.orders(memo_serial);
CREATE INDEX IF NOT EXISTS idx_orders_customer_phone ON public.orders(customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);

-- 9. Order Items Table
CREATE TABLE IF NOT EXISTS public.order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    name_bn VARCHAR(255) DEFAULT '',
    brand VARCHAR(120) DEFAULT '',
    sku VARCHAR(80) DEFAULT '',
    price NUMERIC(12, 2) NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    image TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);

-- 10. Order Status History Table
CREATE TABLE IF NOT EXISTS public.order_status_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
    status VARCHAR(40) NOT NULL,
    note TEXT DEFAULT '',
    changed_at TIMESTAMPTZ DEFAULT NOW()
);

-- ====================================================================
-- Atomic Helper Functions (invoked by backend using service_role key)
-- ====================================================================

CREATE OR REPLACE FUNCTION public.next_memo_serial()
RETURNS INT
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
    next_val INT;
    target_id UUID;
BEGIN
    SELECT id INTO target_id FROM public.settings ORDER BY created_at ASC LIMIT 1;

    IF target_id IS NULL THEN
        INSERT INTO public.settings (store_name, tagline, last_memo_sequence)
        VALUES ('Tech Station', 'Powering Your Digital World.', 1)
        RETURNING last_memo_sequence INTO next_val;
    ELSE
        UPDATE public.settings
        SET last_memo_sequence = COALESCE(last_memo_sequence, 0) + 1,
            updated_at = NOW()
        WHERE id = target_id
        RETURNING last_memo_sequence INTO next_val;
    END IF;

    RETURN next_val;
END;
$$;

CREATE OR REPLACE FUNCTION public.decrement_product_stock(p_id UUID, p_qty INT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
    rows_updated INT;
BEGIN
    IF p_qty <= 0 THEN
        RETURN FALSE;
    END IF;

    UPDATE public.products
    SET stock = stock - p_qty,
        updated_at = NOW()
    WHERE id = p_id AND stock >= p_qty;

    GET DIAGNOSTICS rows_updated = ROW_COUNT;
    RETURN rows_updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_product_stock(p_id UUID, p_qty INT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
    rows_updated INT;
BEGIN
    IF p_qty <= 0 THEN
        RETURN FALSE;
    END IF;

    UPDATE public.products
    SET stock = stock + p_qty,
        updated_at = NOW()
    WHERE id = p_id;

    GET DIAGNOSTICS rows_updated = ROW_COUNT;
    RETURN rows_updated > 0;
END;
$$;

-- Restrict RPC execution strictly to service_role (never public/anon)
REVOKE ALL ON FUNCTION public.next_memo_serial() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.decrement_product_stock(UUID, INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.increment_product_stock(UUID, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_memo_serial() TO service_role;
GRANT EXECUTE ON FUNCTION public.decrement_product_stock(UUID, INT) TO service_role;
GRANT EXECUTE ON FUNCTION public.increment_product_stock(UUID, INT) TO service_role;

-- ====================================================================
-- Row Level Security (RLS) Policies
--
-- Security model:
--   • Public storefront (anon / authenticated) can ONLY READ active
--     products, active categories, and non-sensitive settings.
--   • ALL writes, user auth, customer PII, orders, order items, status
--     history, and admin operations go exclusively through the Express
--     backend API using SUPABASE_SERVICE_ROLE_KEY (which bypasses RLS
--     server-side only and is NEVER exposed to browsers).
-- ====================================================================

ALTER TABLE public.settings                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_contact_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history     ENABLE ROW LEVEL SECURITY;

-- Public read-only policies for catalog (safe for browser anon key)
DROP POLICY IF EXISTS "Public can read active categories" ON public.categories;
CREATE POLICY "Public can read active categories"
    ON public.categories
    FOR SELECT
    TO anon, authenticated
    USING (active = true);

DROP POLICY IF EXISTS "Public can read active products" ON public.products;
CREATE POLICY "Public can read active products"
    ON public.products
    FOR SELECT
    TO anon, authenticated
    USING (active = true);

-- Explicitly revoke direct browser access to private/PII tables
-- (Backend accesses these exclusively via service_role key)
REVOKE ALL ON TABLE public.users                    FROM anon, authenticated;
REVOKE ALL ON TABLE public.customers                FROM anon, authenticated;
REVOKE ALL ON TABLE public.customer_contact_history FROM anon, authenticated;
REVOKE ALL ON TABLE public.orders                   FROM anon, authenticated;
REVOKE ALL ON TABLE public.order_items              FROM anon, authenticated;
REVOKE ALL ON TABLE public.order_status_history     FROM anon, authenticated;
REVOKE ALL ON TABLE public.settings                 FROM anon, authenticated;

-- Grant read-only catalog access to browser roles
GRANT SELECT ON TABLE public.categories TO anon, authenticated;
GRANT SELECT ON TABLE public.products   TO anon, authenticated;

-- Note: For public store settings, expose only safe fields through the
-- backend GET /api/settings endpoint (never expose webhook URLs or
-- last_memo_sequence to the browser).

-- ====================================================================
-- Initial Seed Catalog Categories
-- ====================================================================
INSERT INTO public.categories (name, name_bn, slug, description, display_order)
VALUES
    ('Phones', 'স্মার্টফোন', 'phones', 'Latest smartphones and mobile devices', 1),
    ('Laptops', 'ল্যাপটপ', 'laptops', 'High-performance laptops and ultrabooks', 2),
    ('PC Components', 'পিসি উপাদান', 'pc-components', 'Processors, GPUs, motherboards, and memory', 3),
    ('Monitors', 'মনিটর', 'monitors', 'Gaming and productivity displays', 4),
    ('Keyboards', 'কিবোর্ড', 'keyboards', 'Mechanical and wireless keyboards', 5),
    ('Mice', 'মাউস', 'mice', 'Gaming and ergonomic mice', 6),
    ('Audio', 'অডিও', 'audio', 'Headphones, earbuds, and premium sound gear', 7),
    ('Storage', 'স্টোরেজ', 'storage', 'SSDs, NVMe drives, and external storage', 8),
    ('Smartwatches', 'স্মার্টওয়াচ', 'smartwatches', 'Wearable fitness trackers and luxury smartwatches', 9),
    ('Accessories', 'এক্সেসরিজ', 'accessories', 'Chargers, power banks, cases, and gadgets', 10)
ON CONFLICT (name) DO NOTHING;

-- Initial Seed Catalog Products
INSERT INTO public.products (name, name_bn, brand, category_name, price, discount_price, stock, sku, images, featured)
VALUES
    ('Soundcore by Anker Life Q30 Hybrid ANC Headphones', 'সাউন্ডকোর লাইফ কিউ৩০ নয়েজ ক্যানসেলিং হেডফোন', 'Anker', 'Audio', 7500, 6800, 15, 'TS-AUD-Q30BLK', ARRAY['/logo.png'], true),
    ('Baseus GaN5 Pro 65W Fast Wall Charger', 'বেসাস ৬৫ ওয়াট ফাস্ট চার্জার', 'Baseus', 'Accessories', 3200, 2750, 25, 'TS-ACC-GAN65', ARRAY['/logo.png'], true),
    ('Haylou Solar Plus RT3 AMOLED Smartwatch', 'হাইলু সোলার প্লাস আরটি৩ স্মার্টওয়াচ', 'Haylou', 'Smartwatches', 4500, 3990, 18, 'TS-SMT-RT3BLK', ARRAY['/logo.png'], true),
    ('Anker 323 Power Bank (PowerCore 10K)', 'অ্যাঙ্কার ১০,০০০ মিলিঅ্যাম্পিয়ার পাওয়ার ব্যাংক', 'Anker', 'Accessories', 2800, 2450, 30, 'TS-ACC-A1334', ARRAY['/logo.png'], true),
    ('OnePlus Nord Buds 2 True Wireless Earbuds', 'ওয়ানপ্লাস নর্ড বাডস ২', 'OnePlus', 'Audio', 3800, 3290, 20, 'TS-AUD-NORD2', ARRAY['/logo.png'], false),
    ('UGREEN Nexode 100W 4-Port GaN Fast Charger', 'ইউগ্রিন ১০০ ওয়াট ফোর-পোর্ট ফাস্ট চার্জার', 'UGREEN', 'Accessories', 6500, 5800, 12, 'TS-ACC-UG100W', ARRAY['/logo.png'], true)
ON CONFLICT (sku) DO NOTHING;
