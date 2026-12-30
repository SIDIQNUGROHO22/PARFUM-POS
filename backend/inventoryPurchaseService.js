import { supabase } from "./supabaseClient.js";

function client() {
  if (!supabase) throw new Error("Konfigurasi Supabase belum diisi.");
  return supabase;
}

export async function createPurchase({ storeId, vendorId, purchaseDate, notes, items }) {
  const { data, error } = await client().rpc("create_purchase", {
    p_store_id: Number(storeId),
    p_vendor_id: Number(vendorId),
    p_purchase_date: purchaseDate || new Date().toISOString().slice(0, 10),
    p_notes: notes || null,
    p_items: items.map((i) => ({
      item_id: Number(i.item_id),
      qty: Number(i.qty),
      unit_cost: Number(i.unit_cost)
    }))
  });
  if (error) throw error;
  return data;
}

export async function listPurchases(storeId = null, limit = 100) {
  let q = client()
    .from("purchases")
    .select("*, store:stores(id, name), vendor:vendors(id, name), items:purchase_items(*, item:items(name, sku))")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (storeId) q = q.eq("store_id", Number(storeId));
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function adjustItemStock({ itemId, qtyChange, notes }) {
  const { data, error } = await client().rpc("adjust_item_stock", {
    p_item_id: Number(itemId),
    p_qty_change: Number(qtyChange),
    p_notes: notes || "Penyesuaian stok"
  });
  if (error) throw error;
  return data;
}

export async function listItemLedgers(storeId = null, limit = 150) {
  let q = client()
    .from("item_ledgers")
    .select("*, item:items(id, sku, name, size_ml), store:stores(id, name)")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (storeId) q = q.eq("store_id", Number(storeId));
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}
