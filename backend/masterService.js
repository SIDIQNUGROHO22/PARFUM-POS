import { supabase, getResolvedConfig } from "./supabaseClient.js";

function client() {
  if (!supabase) throw new Error("Konfigurasi Supabase belum diisi.");
  return supabase;
}

// ==================== STORES ====================
export async function listStores() {
  const { data, error } = await client()
    .from("stores")
    .select("*")
    .order("code", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function saveStore(payload) {
  if (payload.id) {
    const { id, ...fields } = payload;
    const { data, error } = await client()
      .from("stores")
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await client().from("stores").insert(payload).select().single();
  if (error) throw error;
  return data;
}

// ==================== ITEMS (PARFUM) ====================
export async function listItems(storeId = null) {
  let q = client()
    .from("items")
    .select("*, store:stores(id, code, name)")
    .order("name", { ascending: true });
  if (storeId) q = q.eq("store_id", Number(storeId));
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function uploadProductPhoto(file) {
  if (!file) return null;
  const maxBytes = 3 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error("Ukuran foto maksimal 3 MB.");
  }
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  if (!["jpg", "jpeg", "png", "webp"].includes(ext)) {
    throw new Error("Format foto harus JPG, PNG, atau WebP.");
  }
  const bucket = getResolvedConfig().storageBucket;
  const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await client().storage.from(bucket).upload(path, file, {
    contentType: file.type,
    upsert: false
  });
  if (error) throw error;
  const { data } = client().storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

export async function saveItem(payload) {
  const clean = {
    store_id: Number(payload.store_id),
    sku: String(payload.sku || "").trim().toUpperCase(),
    barcode: payload.barcode ? String(payload.barcode).trim() : null,
    name: String(payload.name || "").trim(),
    brand: payload.brand ? String(payload.brand).trim() : null,
    category: payload.category ? String(payload.category).trim() : null,
    perfume_type: payload.perfume_type || "EDP",
    product_kind: payload.product_kind || "ORIGINAL",
    size_ml: Number(payload.size_ml || 30),
    buy_price: Number(payload.buy_price || 0),
    sell_price: Number(payload.sell_price || 0),
    min_stock: Number(payload.min_stock ?? 5),
    image_url: payload.image_url || null,
    description: payload.description ? String(payload.description).trim() : null,
    is_active: payload.is_active !== false
  };

  if (payload.id) {
    const { data, error } = await client()
      .from("items")
      .update({ ...clean, updated_at: new Date().toISOString() })
      .eq("id", Number(payload.id))
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  clean.stock_qty = Math.max(Number(payload.stock_qty || 0), 0);
  const { data, error } = await client().from("items").insert(clean).select().single();
  if (error) throw error;
  return data;
}

// ==================== VENDORS (SUPPLIER) ====================
export async function listVendors(storeId = null) {
  let q = client()
    .from("vendors")
    .select("*, store:stores(id, code, name)")
    .order("name", { ascending: true });
  if (storeId) q = q.eq("store_id", Number(storeId));
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function saveVendor(payload) {
  const clean = {
    store_id: Number(payload.store_id),
    name: String(payload.name || "").trim(),
    phone: payload.phone ? String(payload.phone).trim() : null,
    address: payload.address ? String(payload.address).trim() : null,
    is_active: payload.is_active !== false
  };
  if (payload.id) {
    const { data, error } = await client()
      .from("vendors")
      .update({ ...clean, updated_at: new Date().toISOString() })
      .eq("id", Number(payload.id))
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await client().from("vendors").insert(clean).select().single();
  if (error) throw error;
  return data;
}

// ==================== CUSTOMERS (PELANGGAN) ====================
export async function listCustomers(storeId = null) {
  let q = client()
    .from("customers")
    .select("*, store:stores(id, code, name)")
    .order("name", { ascending: true });
  if (storeId) q = q.eq("store_id", Number(storeId));
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function saveCustomer(payload) {
  const clean = {
    store_id: Number(payload.store_id),
    name: String(payload.name || "").trim(),
    phone: payload.phone ? String(payload.phone).trim() : null,
    address: payload.address ? String(payload.address).trim() : null,
    is_active: payload.is_active !== false
  };
  if (payload.id) {
    const { data, error } = await client()
      .from("customers")
      .update({ ...clean, updated_at: new Date().toISOString() })
      .eq("id", Number(payload.id))
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await client().from("customers").insert(clean).select().single();
  if (error) throw error;
  return data;
}
