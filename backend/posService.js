import { supabase } from "./supabaseClient.js";

function client() {
  if (!supabase) throw new Error("Konfigurasi Supabase belum diisi.");
  return supabase;
}

export async function checkoutPosSale({
  storeId,
  customerId,
  paymentMethod,
  discountAmount,
  paidAmount,
  notes,
  items
}) {
  const { data, error } = await client().rpc("create_pos_sale", {
    p_store_id: Number(storeId),
    p_customer_id: customerId ? Number(customerId) : null,
    p_payment_method: paymentMethod,
    p_discount_amount: Number(discountAmount || 0),
    p_paid_amount: Number(paidAmount || 0),
    p_notes: notes || null,
    p_items: items.map((i) => ({
      item_id: Number(i.item_id),
      qty: Number(i.qty),
      discount_amount: Number(i.discount_amount || 0)
    }))
  });
  if (error) throw error;
  return data;
}

export async function listSalesOrders(storeId = null, limit = 100) {
  let q = client()
    .from("sales_orders")
    .select("*, store:stores(id, code, name, address, phone), customer:customers(id, name), items:sales_order_items(*)")
    .order("order_date", { ascending: false })
    .limit(limit);
  if (storeId) q = q.eq("store_id", Number(storeId));
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function getSalesOrderById(id) {
  const { data, error } = await client()
    .from("sales_orders")
    .select("*, store:stores(id, code, name, address, phone), customer:customers(id, name), items:sales_order_items(*)")
    .eq("id", Number(id))
    .single();
  if (error) throw error;
  return data;
}

export async function voidSalesOrder(orderId) {
  const { error } = await client().rpc("void_pos_sale", {
    p_order_id: Number(orderId)
  });
  if (error) throw error;
}
