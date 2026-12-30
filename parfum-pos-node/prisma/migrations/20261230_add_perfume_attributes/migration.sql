-- ============================================================================
-- FASE 5: Migrasi Aditif untuk Produk Parfum, Merek, dan Kategori
-- Aman untuk database existing (tidak ada DROP TABLE atau hapus data)
-- ============================================================================

CREATE TABLE IF NOT EXISTS brands (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE items ADD COLUMN IF NOT EXISTS brand_id BIGINT REFERENCES brands(id) ON DELETE SET NULL;
ALTER TABLE items ADD COLUMN IF NOT EXISTS category_id BIGINT REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE items ADD COLUMN IF NOT EXISTS perfume_type VARCHAR(30) NOT NULL DEFAULT 'EDP';
ALTER TABLE items ADD COLUMN IF NOT EXISTS product_kind VARCHAR(20) NOT NULL DEFAULT 'ORIGINAL';
ALTER TABLE items ADD COLUMN IF NOT EXISTS size_ml NUMERIC(10, 2) NOT NULL DEFAULT 30;
ALTER TABLE items ADD COLUMN IF NOT EXISTS image_path VARCHAR(255);

CREATE INDEX IF NOT EXISTS idx_items_brand ON items(brand_id);
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category_id);
CREATE INDEX IF NOT EXISTS idx_items_barcode ON items(barcode);

INSERT INTO categories (name, description) VALUES
('Parfum Pria', 'Koleksi parfum maskulin'),
('Parfum Wanita', 'Koleksi parfum feminin'),
('Unisex', 'Parfum cocok untuk pria & wanita'),
('Bibit & Refill', 'Parfum isi ulang berbasis mililiter')
ON CONFLICT (name) DO NOTHING;
