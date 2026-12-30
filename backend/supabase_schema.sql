-- ============================================================================
-- PARFUM POS — Supabase PostgreSQL Schema, RLS, & Atomic RPC Functions
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. STORES (CABANG)
CREATE TABLE IF NOT EXISTS public.stores (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    address TEXT,
    phone VARCHAR(30),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. POS_PROFILES (TERHUBUNG KE auth.users SUPABASE — aman meski digabung dgn project Supabase lain)
CREATE TABLE IF NOT EXISTS public.pos_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(190) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    role VARCHAR(30) NOT NULL DEFAULT 'KASIR' CHECK (role IN ('SUPER_ADMIN', 'OWNER', 'ADMIN', 'KASIR')),
    store_id BIGINT REFERENCES public.stores(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ITEMS (PRODUK PARFUM PER CABANG / GLOBAL)
CREATE TABLE IF NOT EXISTS public.items (
    id BIGSERIAL PRIMARY KEY,
    store_id BIGINT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    sku VARCHAR(40) NOT NULL,
    barcode VARCHAR(100),
    name VARCHAR(150) NOT NULL,
    brand VARCHAR(100),
    category VARCHAR(80),
    perfume_type VARCHAR(30) NOT NULL DEFAULT 'EDP' CHECK (perfume_type IN ('EDP', 'EDT', 'Extrait', 'EDC', 'Body Mist', 'Lainnya')),
    product_kind VARCHAR(20) NOT NULL DEFAULT 'ORIGINAL' CHECK (product_kind IN ('ORIGINAL', 'REFILL')),
    size_ml NUMERIC(10, 2) NOT NULL DEFAULT 30 CHECK (size_ml > 0),
    buy_price NUMERIC(15, 2) NOT NULL DEFAULT 0 CHECK (buy_price >= 0),
    sell_price NUMERIC(15, 2) NOT NULL DEFAULT 0 CHECK (sell_price >= 0),
    stock_qty NUMERIC(15, 3) NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
    min_stock NUMERIC(15, 3) NOT NULL DEFAULT 5 CHECK (min_stock >= 0),
    image_url TEXT,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (store_id, sku)
);
CREATE INDEX IF NOT EXISTS idx_items_store ON public.items(store_id);
CREATE INDEX IF NOT EXISTS idx_items_barcode ON public.items(barcode);

-- 4. VENDORS (SUPPLIER)
CREATE TABLE IF NOT EXISTS public.vendors (
    id BIGSERIAL PRIMARY KEY,
    store_id BIGINT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(30),
    address TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. CUSTOMERS (PELANGGAN)
CREATE TABLE IF NOT EXISTS public.customers (
    id BIGSERIAL PRIMARY KEY,
    store_id BIGINT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(30),
    address TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. PURCHASES (PEMBELIAN DARI SUPPLIER)
CREATE TABLE IF NOT EXISTS public.purchases (
    id BIGSERIAL PRIMARY KEY,
    store_id BIGINT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    vendor_id BIGINT NOT NULL REFERENCES public.vendors(id),
    purchase_no VARCHAR(50) NOT NULL UNIQUE,
    purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
    total_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    notes TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.purchase_items (
    id BIGSERIAL PRIMARY KEY,
    purchase_id BIGINT NOT NULL REFERENCES public.purchases(id) ON DELETE CASCADE,
    item_id BIGINT NOT NULL REFERENCES public.items(id),
    qty NUMERIC(15, 3) NOT NULL CHECK (qty > 0),
    unit_cost NUMERIC(15, 2) NOT NULL CHECK (unit_cost >= 0),
    total_cost NUMERIC(15, 2) NOT NULL CHECK (total_cost >= 0)
);

-- 7. SALES ORDERS (TRANSAKSI KASIR POS)
CREATE TABLE IF NOT EXISTS public.sales_orders (
    id BIGSERIAL PRIMARY KEY,
    store_id BIGINT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_id BIGINT REFERENCES public.customers(id),
    order_no VARCHAR(50) NOT NULL UNIQUE,
    order_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    payment_method VARCHAR(30) NOT NULL DEFAULT 'CASH' CHECK (payment_method IN ('CASH', 'TRANSFER', 'QRIS')),
    status VARCHAR(20) NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('COMPLETED', 'VOID')),
    subtotal NUMERIC(15, 2) NOT NULL DEFAULT 0,
    discount_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    total_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    paid_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    change_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    notes TEXT,
    cashier_name VARCHAR(150),
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_so_store_date ON public.sales_orders(store_id, order_date);

CREATE TABLE IF NOT EXISTS public.sales_order_items (
    id BIGSERIAL PRIMARY KEY,
    sales_order_id BIGINT NOT NULL REFERENCES public.sales_orders(id) ON DELETE CASCADE,
    item_id BIGINT NOT NULL REFERENCES public.items(id),
    item_name VARCHAR(150) NOT NULL,
    qty NUMERIC(15, 3) NOT NULL CHECK (qty > 0),
    unit_price NUMERIC(15, 2) NOT NULL,
    unit_cost NUMERIC(15, 2) NOT NULL DEFAULT 0,
    discount_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    total_price NUMERIC(15, 2) NOT NULL,
    total_cost NUMERIC(15, 2) NOT NULL DEFAULT 0
);

-- 8. ITEM LEDGERS (RIWAYAT KELUAR MASUK STOK)
CREATE TABLE IF NOT EXISTS public.item_ledgers (
    id BIGSERIAL PRIMARY KEY,
    store_id BIGINT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    item_id BIGINT NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
    movement_type VARCHAR(30) NOT NULL CHECK (movement_type IN ('PURCHASE', 'SALE', 'SALE_VOID', 'ADJUSTMENT')),
    document_no VARCHAR(50) NOT NULL,
    qty_change NUMERIC(15, 3) NOT NULL,
    balance_after NUMERIC(15, 3) NOT NULL,
    notes TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_il_store_item ON public.item_ledgers(store_id, item_id);

-- ============================================================================
-- SEED CABANG DEFAULT
-- ============================================================================
INSERT INTO public.stores (code, name, address, phone)
VALUES ('CAB01', 'PARFUM POS — Cabang Pusat', 'Jl. Kemang Raya No. 1, Jakarta', '0812-0000-0001')
ON CONFLICT (code) DO NOTHING;

-- ============================================================================
-- HELPER FUNCTIONS & TRIGGER PROFIL OTOMATIS SAAT DAFTAR
-- ============================================================================
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.pos_profiles WHERE id = auth.uid() AND status = 'ACTIVE';
$$;

CREATE OR REPLACE FUNCTION public.current_user_store_id()
RETURNS BIGINT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT store_id FROM public.pos_profiles WHERE id = auth.uid() AND status = 'ACTIVE';
$$;

CREATE OR REPLACE FUNCTION public.is_privileged_user()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT role IN ('SUPER_ADMIN', 'OWNER') FROM public.pos_profiles WHERE id = auth.uid() AND status = 'ACTIVE'), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.can_access_store(target_store_id BIGINT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_privileged_user() OR (public.current_user_store_id() IS NOT NULL AND public.current_user_store_id() = target_store_id);
$$;

-- Helper untuk memastikan user yang login punya baris di pos_profiles (termasuk akun yang dibuat sebelum SQL dijalankan)
CREATE OR REPLACE FUNCTION public.ensure_pos_profile()
RETURNS public.pos_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_meta JSONB;
  v_is_first BOOLEAN;
  v_default_store BIGINT;
  v_username TEXT;
  v_profile public.pos_profiles%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_profile FROM public.pos_profiles WHERE id = v_uid;
  IF FOUND THEN
    RETURN v_profile;
  END IF;

  SELECT email, raw_user_meta_data INTO v_email, v_meta FROM auth.users WHERE id = v_uid;
  SELECT NOT EXISTS (SELECT 1 FROM public.pos_profiles) INTO v_is_first;
  SELECT id INTO v_default_store FROM public.stores ORDER BY id ASC LIMIT 1;
  v_username := COALESCE(NULLIF(TRIM(v_meta->>'username'), ''), split_part(COALESCE(v_email, 'user'), '@', 1));

  INSERT INTO public.pos_profiles (id, email, username, full_name, role, store_id, status)
  VALUES (
    v_uid,
    COALESCE(v_email, ''),
    v_username || '_' || substr(v_uid::text, 1, 4),
    COALESCE(NULLIF(TRIM(v_meta->>'full_name'), ''), v_username),
    CASE WHEN v_is_first THEN 'SUPER_ADMIN' ELSE 'KASIR' END,
    CASE WHEN v_is_first THEN NULL ELSE v_default_store END,
    'ACTIVE'
  )
  ON CONFLICT (id) DO NOTHING;

  SELECT * INTO v_profile FROM public.pos_profiles WHERE id = v_uid;
  RETURN v_profile;
END;
$$;
GRANT EXECUTE ON FUNCTION public.ensure_pos_profile() TO authenticated;

-- Trigger otomatis membuat profil saat user daftar via Supabase Auth.
-- User pertama otomatis menjadi SUPER_ADMIN agar pemilik pertama langsung punya akses penuh;
-- pendaftar berikutnya otomatis menjadi KASIR terikat cabang pertama sampai diubah oleh Admin/Owner.
CREATE OR REPLACE FUNCTION public.handle_new_pos_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_is_first BOOLEAN;
  v_default_store BIGINT;
  v_username TEXT;
BEGIN
  SELECT NOT EXISTS (SELECT 1 FROM public.pos_profiles) INTO v_is_first;
  SELECT id INTO v_default_store FROM public.stores ORDER BY id ASC LIMIT 1;
  v_username := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'username'), ''), split_part(COALESCE(NEW.email, 'user'), '@', 1));

  INSERT INTO public.pos_profiles (id, email, username, full_name, role, store_id, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    v_username || '_' || substr(NEW.id::text, 1, 4),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), v_username),
    CASE WHEN v_is_first THEN 'SUPER_ADMIN' ELSE 'KASIR' END,
    CASE WHEN v_is_first THEN NULL ELSE v_default_store END,
    'ACTIVE'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_pos ON auth.users;
CREATE TRIGGER on_auth_user_created_pos
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_pos_user();

-- ============================================================================
-- ATOMIC POS SALE RPC (TRANSAKSI + CEK STOK NEGATIF + HPP + LEDGER)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_pos_sale(
  p_store_id BIGINT,
  p_customer_id BIGINT,
  p_payment_method TEXT,
  p_discount_amount NUMERIC,
  p_paid_amount NUMERIC,
  p_notes TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.pos_profiles%ROWTYPE;
  v_order_no TEXT;
  v_order_id BIGINT;
  v_subtotal NUMERIC(15,2) := 0;
  v_discount NUMERIC(15,2) := GREATEST(COALESCE(p_discount_amount, 0), 0);
  v_total NUMERIC(15,2) := 0;
  v_change NUMERIC(15,2) := 0;
  v_line JSONB;
  v_item public.items%ROWTYPE;
  v_qty NUMERIC(15,3);
  v_line_disc NUMERIC(15,2);
  v_line_total NUMERIC(15,2);
  v_new_stock NUMERIC(15,3);
BEGIN
  SELECT * INTO v_profile FROM public.pos_profiles WHERE id = auth.uid() AND status = 'ACTIVE';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unauthorized: profil pengguna tidak aktif';
  END IF;

  IF NOT public.can_access_store(p_store_id) THEN
    RAISE EXCEPTION 'Akses ditolak: Anda tidak berhak bertransaksi pada cabang ini';
  END IF;

  IF jsonb_array_length(COALESCE(p_items, '[]'::jsonb)) = 0 THEN
    RAISE EXCEPTION 'Keranjang belanja masih kosong';
  END IF;

  IF p_payment_method NOT IN ('CASH', 'TRANSFER', 'QRIS') THEN
    RAISE EXCEPTION 'Metode pembayaran tidak valid';
  END IF;

  v_order_no := 'SO-' || to_char(NOW(), 'YYYYMMDD-HH24MISS') || '-' || lpad((floor(random() * 900 + 100))::int::text, 3, '0');

  INSERT INTO public.sales_orders (
    store_id, customer_id, order_no, payment_method, status,
    subtotal, discount_amount, total_amount, paid_amount, change_amount,
    notes, cashier_name, created_by
  ) VALUES (
    p_store_id, p_customer_id, v_order_no, p_payment_method, 'COMPLETED',
    0, v_discount, 0, COALESCE(p_paid_amount, 0), 0,
    p_notes, v_profile.full_name, auth.uid()
  ) RETURNING id INTO v_order_id;

  FOR v_line IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_line->>'qty')::NUMERIC(15,3);
    v_line_disc := GREATEST(COALESCE((v_line->>'discount_amount')::NUMERIC(15,2), 0), 0);
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Kuantitas produk harus lebih dari 0';
    END IF;

    SELECT * INTO v_item FROM public.items
    WHERE id = (v_line->>'item_id')::BIGINT AND store_id = p_store_id AND is_active = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produk tidak ditemukan atau nonaktif pada cabang ini';
    END IF;

    IF v_item.stock_qty < v_qty THEN
      RAISE EXCEPTION 'Stok "%" tidak mencukupi (tersedia: %, diminta: %)', v_item.name, v_item.stock_qty, v_qty;
    END IF;

    v_new_stock := v_item.stock_qty - v_qty;
    UPDATE public.items SET stock_qty = v_new_stock, updated_at = NOW() WHERE id = v_item.id;

    v_line_total := GREATEST((v_item.sell_price * v_qty) - v_line_disc, 0);
    v_subtotal := v_subtotal + v_line_total;

    INSERT INTO public.sales_order_items (
      sales_order_id, item_id, item_name, qty, unit_price, unit_cost, discount_amount, total_price, total_cost
    ) VALUES (
      v_order_id, v_item.id, v_item.name, v_qty, v_item.sell_price, v_item.buy_price,
      v_line_disc, v_line_total, v_item.buy_price * v_qty
    );

    INSERT INTO public.item_ledgers (
      store_id, item_id, movement_type, document_no, qty_change, balance_after, notes, created_by
    ) VALUES (
      p_store_id, v_item.id, 'SALE', v_order_no, -v_qty, v_new_stock, 'Penjualan POS', auth.uid()
    );
  END LOOP;

  v_total := GREATEST(v_subtotal - v_discount, 0);
  IF COALESCE(p_paid_amount, 0) < v_total THEN
    RAISE EXCEPTION 'Uang diterima kurang dari total pembayaran (Total: %, Dibayar: %)', v_total, COALESCE(p_paid_amount, 0);
  END IF;
  v_change := COALESCE(p_paid_amount, 0) - v_total;

  UPDATE public.sales_orders
  SET subtotal = v_subtotal, total_amount = v_total, paid_amount = COALESCE(p_paid_amount, 0), change_amount = v_change
  WHERE id = v_order_id;

  RETURN jsonb_build_object(
    'id', v_order_id,
    'order_no', v_order_no,
    'subtotal', v_subtotal,
    'discount_amount', v_discount,
    'total_amount', v_total,
    'paid_amount', COALESCE(p_paid_amount, 0),
    'change_amount', v_change
  );
END;
$$;

-- ============================================================================
-- ATOMIC VOID SALE RPC
-- ============================================================================
CREATE OR REPLACE FUNCTION public.void_pos_sale(p_order_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.sales_orders%ROWTYPE;
  v_soi RECORD;
  v_new_stock NUMERIC(15,3);
BEGIN
  IF public.current_user_role() NOT IN ('SUPER_ADMIN', 'OWNER', 'ADMIN') THEN
    RAISE EXCEPTION 'Hanya SUPER_ADMIN, OWNER, atau ADMIN yang dapat membatalkan transaksi';
  END IF;

  SELECT * INTO v_order FROM public.sales_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.status <> 'COMPLETED' THEN
    RAISE EXCEPTION 'Transaksi tidak ditemukan atau sudah dibatalkan';
  END IF;

  IF NOT public.can_access_store(v_order.store_id) THEN
    RAISE EXCEPTION 'Akses ditolak untuk cabang ini';
  END IF;

  FOR v_soi IN SELECT * FROM public.sales_order_items WHERE sales_order_id = p_order_id
  LOOP
    UPDATE public.items
    SET stock_qty = stock_qty + v_soi.qty, updated_at = NOW()
    WHERE id = v_soi.item_id
    RETURNING stock_qty INTO v_new_stock;

    INSERT INTO public.item_ledgers (
      store_id, item_id, movement_type, document_no, qty_change, balance_after, notes, created_by
    ) VALUES (
      v_order.store_id, v_soi.item_id, 'SALE_VOID', v_order.order_no, v_soi.qty, v_new_stock, 'Pembatalan transaksi POS', auth.uid()
    );
  END LOOP;

  UPDATE public.sales_orders SET status = 'VOID' WHERE id = p_order_id;
END;
$$;

-- ============================================================================
-- ATOMIC PURCHASE RPC (PEMBELIAN SUPPLIER -> TAMBAH STOK + LEDGER)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_purchase(
  p_store_id BIGINT,
  p_vendor_id BIGINT,
  p_purchase_date DATE,
  p_notes TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_po_no TEXT;
  v_purchase_id BIGINT;
  v_total NUMERIC(15,2) := 0;
  v_line JSONB;
  v_qty NUMERIC(15,3);
  v_cost NUMERIC(15,2);
  v_line_total NUMERIC(15,2);
  v_new_stock NUMERIC(15,3);
BEGIN
  IF public.current_user_role() NOT IN ('SUPER_ADMIN', 'OWNER', 'ADMIN') THEN
    RAISE EXCEPTION 'Hanya SUPER_ADMIN, OWNER, atau ADMIN yang dapat mencatat pembelian';
  END IF;

  IF NOT public.can_access_store(p_store_id) THEN
    RAISE EXCEPTION 'Akses ditolak untuk cabang ini';
  END IF;

  IF jsonb_array_length(COALESCE(p_items, '[]'::jsonb)) = 0 THEN
    RAISE EXCEPTION 'Daftar barang pembelian masih kosong';
  END IF;

  v_po_no := 'PO-' || to_char(NOW(), 'YYYYMMDD-HH24MISS') || '-' || lpad((floor(random() * 900 + 100))::int::text, 3, '0');

  INSERT INTO public.purchases (store_id, vendor_id, purchase_no, purchase_date, total_amount, notes, created_by)
  VALUES (p_store_id, p_vendor_id, v_po_no, COALESCE(p_purchase_date, CURRENT_DATE), 0, p_notes, auth.uid())
  RETURNING id INTO v_purchase_id;

  FOR v_line IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_line->>'qty')::NUMERIC(15,3);
    v_cost := (v_line->>'unit_cost')::NUMERIC(15,2);
    IF v_qty <= 0 OR v_cost < 0 THEN
      RAISE EXCEPTION 'Kuantitas dan harga modal tidak valid';
    END IF;

    UPDATE public.items
    SET stock_qty = stock_qty + v_qty,
        buy_price = CASE WHEN v_cost > 0 THEN v_cost ELSE buy_price END,
        updated_at = NOW()
    WHERE id = (v_line->>'item_id')::BIGINT AND store_id = p_store_id
    RETURNING stock_qty INTO v_new_stock;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produk tidak ditemukan di cabang ini';
    END IF;

    v_line_total := v_qty * v_cost;
    v_total := v_total + v_line_total;

    INSERT INTO public.purchase_items (purchase_id, item_id, qty, unit_cost, total_cost)
    VALUES (v_purchase_id, (v_line->>'item_id')::BIGINT, v_qty, v_cost, v_line_total);

    INSERT INTO public.item_ledgers (
      store_id, item_id, movement_type, document_no, qty_change, balance_after, notes, created_by
    ) VALUES (
      p_store_id, (v_line->>'item_id')::BIGINT, 'PURCHASE', v_po_no, v_qty, v_new_stock, 'Pembelian dari supplier', auth.uid()
    );
  END LOOP;

  UPDATE public.purchases SET total_amount = v_total WHERE id = v_purchase_id;
  RETURN jsonb_build_object('id', v_purchase_id, 'purchase_no', v_po_no, 'total_amount', v_total);
END;
$$;

-- ============================================================================
-- ATOMIC STOCK ADJUSTMENT RPC (OPNAME / PENYESUAIAN STOK)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.adjust_item_stock(
  p_item_id BIGINT,
  p_qty_change NUMERIC,
  p_notes TEXT
)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item public.items%ROWTYPE;
  v_new_stock NUMERIC(15,3);
  v_doc_no TEXT;
BEGIN
  IF public.current_user_role() NOT IN ('SUPER_ADMIN', 'OWNER', 'ADMIN') THEN
    RAISE EXCEPTION 'Hanya SUPER_ADMIN, OWNER, atau ADMIN yang dapat menyesuaikan stok';
  END IF;

  SELECT * INTO v_item FROM public.items WHERE id = p_item_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produk tidak ditemukan';
  END IF;

  IF NOT public.can_access_store(v_item.store_id) THEN
    RAISE EXCEPTION 'Akses ditolak untuk cabang ini';
  END IF;

  v_new_stock := v_item.stock_qty + p_qty_change;
  IF v_new_stock < 0 THEN
    RAISE EXCEPTION 'Stok akhir tidak boleh negatif (tersedia: %, perubahan: %)', v_item.stock_qty, p_qty_change;
  END IF;

  UPDATE public.items SET stock_qty = v_new_stock, updated_at = NOW() WHERE id = p_item_id;
  v_doc_no := 'ADJ-' || to_char(NOW(), 'YYYYMMDD-HH24MISS');

  INSERT INTO public.item_ledgers (
    store_id, item_id, movement_type, document_no, qty_change, balance_after, notes, created_by
  ) VALUES (
    v_item.store_id, p_item_id, 'ADJUSTMENT', v_doc_no, p_qty_change, v_new_stock, COALESCE(p_notes, 'Penyesuaian stok'), auth.uid()
  );

  RETURN v_new_stock;
END;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) UNTUK ISOLASI CABANG & RBAC
-- ============================================================================
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_ledgers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stores_select ON public.stores;
CREATE POLICY stores_select ON public.stores FOR SELECT TO authenticated USING (TRUE);
DROP POLICY IF EXISTS stores_manage ON public.stores;
CREATE POLICY stores_manage ON public.stores FOR ALL TO authenticated
  USING (public.is_privileged_user()) WITH CHECK (public.is_privileged_user());

DROP POLICY IF EXISTS pos_profiles_select ON public.pos_profiles;
CREATE POLICY pos_profiles_select ON public.pos_profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_privileged_user() OR (public.current_user_role() = 'ADMIN' AND store_id = public.current_user_store_id()));
DROP POLICY IF EXISTS pos_profiles_update ON public.pos_profiles;
CREATE POLICY pos_profiles_update ON public.pos_profiles FOR UPDATE TO authenticated
  USING (public.is_privileged_user()) WITH CHECK (public.is_privileged_user());

DROP POLICY IF EXISTS items_select ON public.items;
CREATE POLICY items_select ON public.items FOR SELECT TO authenticated USING (public.can_access_store(store_id));
DROP POLICY IF EXISTS items_manage ON public.items;
CREATE POLICY items_manage ON public.items FOR ALL TO authenticated
  USING (public.current_user_role() IN ('SUPER_ADMIN', 'OWNER', 'ADMIN') AND public.can_access_store(store_id))
  WITH CHECK (public.current_user_role() IN ('SUPER_ADMIN', 'OWNER', 'ADMIN') AND public.can_access_store(store_id));

DROP POLICY IF EXISTS vendors_select ON public.vendors;
CREATE POLICY vendors_select ON public.vendors FOR SELECT TO authenticated USING (public.can_access_store(store_id));
DROP POLICY IF EXISTS vendors_manage ON public.vendors;
CREATE POLICY vendors_manage ON public.vendors FOR ALL TO authenticated
  USING (public.current_user_role() IN ('SUPER_ADMIN', 'OWNER', 'ADMIN') AND public.can_access_store(store_id))
  WITH CHECK (public.current_user_role() IN ('SUPER_ADMIN', 'OWNER', 'ADMIN') AND public.can_access_store(store_id));

DROP POLICY IF EXISTS customers_select ON public.customers;
CREATE POLICY customers_select ON public.customers FOR SELECT TO authenticated USING (public.can_access_store(store_id));
DROP POLICY IF EXISTS customers_manage ON public.customers;
CREATE POLICY customers_manage ON public.customers FOR ALL TO authenticated
  USING (public.can_access_store(store_id)) WITH CHECK (public.can_access_store(store_id));

DROP POLICY IF EXISTS purchases_select ON public.purchases;
CREATE POLICY purchases_select ON public.purchases FOR SELECT TO authenticated USING (public.can_access_store(store_id));
DROP POLICY IF EXISTS purchase_items_select ON public.purchase_items;
CREATE POLICY purchase_items_select ON public.purchase_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.purchases p WHERE p.id = purchase_id AND public.can_access_store(p.store_id)));

DROP POLICY IF EXISTS sales_select ON public.sales_orders;
CREATE POLICY sales_select ON public.sales_orders FOR SELECT TO authenticated USING (public.can_access_store(store_id));
DROP POLICY IF EXISTS sales_items_select ON public.sales_order_items;
CREATE POLICY sales_items_select ON public.sales_order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.sales_orders s WHERE s.id = sales_order_id AND public.can_access_store(s.store_id)));

DROP POLICY IF EXISTS ledgers_select ON public.item_ledgers;
CREATE POLICY ledgers_select ON public.item_ledgers FOR SELECT TO authenticated USING (public.can_access_store(store_id));

-- ============================================================================
-- STORAGE BUCKET FOTO PRODUK PARFUM
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('parfum-media', 'parfum-media', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS parfum_media_public_read ON storage.objects;
CREATE POLICY parfum_media_public_read ON storage.objects FOR SELECT USING (bucket_id = 'parfum-media');

DROP POLICY IF EXISTS parfum_media_auth_upload ON storage.objects;
CREATE POLICY parfum_media_auth_upload ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'parfum-media');

DROP POLICY IF EXISTS parfum_media_auth_delete ON storage.objects;
CREATE POLICY parfum_media_auth_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'parfum-media');
