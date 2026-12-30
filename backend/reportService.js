import { supabase } from "./supabaseClient.js";

function client() {
  if (!supabase) throw new Error("Konfigurasi Supabase belum diisi.");
  return supabase;
}

function localDateStr(d) {
  const dt = new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export async function getDashboardAndReports({ storeId = null, fromDate = null, toDate = null } = {}) {
  const now = new Date();
  const todayStr = localDateStr(now);
  const monthPrefix = todayStr.slice(0, 7);

  let itemsQ = client().from("items").select("*").eq("is_active", true);
  let salesQ = client()
    .from("sales_orders")
    .select("*, store:stores(name), customer:customers(name), items:sales_order_items(*)")
    .order("order_date", { ascending: false })
    .limit(500);
  let purchQ = client()
    .from("purchases")
    .select("*, vendor:vendors(id, name)")
    .order("purchase_date", { ascending: false })
    .limit(500);

  if (storeId) {
    itemsQ = itemsQ.eq("store_id", Number(storeId));
    salesQ = salesQ.eq("store_id", Number(storeId));
    purchQ = purchQ.eq("store_id", Number(storeId));
  }

  const [{ data: items, error: e1 }, { data: sales, error: e2 }, { data: purchases, error: e3 }] =
    await Promise.all([itemsQ, salesQ, purchQ]);

  if (e1) throw e1;
  if (e2) throw e2;
  if (e3) throw e3;

  const activeItems = items || [];
  const allSales = sales || [];
  const completedSales = allSales.filter((s) => s.status === "COMPLETED");

  let todaySales = 0;
  let todayCount = 0;
  let todayCost = 0;
  let monthSales = 0;
  let monthCost = 0;

  const dailyMap = {};
  const monthlyMap = {};
  const productMap = {};

  for (const so of completedSales) {
    const dStr = localDateStr(so.order_date);
    const mStr = dStr.slice(0, 7);
    const orderTotal = Number(so.total_amount || 0);
    const orderCost = (so.items || []).reduce((acc, it) => acc + Number(it.total_cost || 0), 0);

    if (dStr === todayStr) {
      todaySales += orderTotal;
      todayCost += orderCost;
      todayCount += 1;
    }
    if (mStr === monthPrefix) {
      monthSales += orderTotal;
      monthCost += orderCost;
    }

    // Filter range untuk laporan terperinci
    const inRange = (!fromDate || dStr >= fromDate) && (!toDate || dStr <= toDate);
    if (inRange) {
      if (!dailyMap[dStr]) dailyMap[dStr] = { date: dStr, total: 0, cost: 0, count: 0 };
      dailyMap[dStr].total += orderTotal;
      dailyMap[dStr].cost += orderCost;
      dailyMap[dStr].count += 1;

      if (!monthlyMap[mStr]) monthlyMap[mStr] = { month: mStr, total: 0, cost: 0, count: 0 };
      monthlyMap[mStr].total += orderTotal;
      monthlyMap[mStr].cost += orderCost;
      monthlyMap[mStr].count += 1;

      for (const line of so.items || []) {
        const key = String(line.item_id);
        if (!productMap[key]) {
          productMap[key] = {
            item_id: line.item_id,
            item_name: line.item_name,
            qty: 0,
            revenue: 0,
            cost: 0
          };
        }
        productMap[key].qty += Number(line.qty || 0);
        productMap[key].revenue += Number(line.total_price || 0);
        productMap[key].cost += Number(line.total_cost || 0);
      }
    }
  }

  const lowStockItems = activeItems.filter((it) => Number(it.stock_qty) <= Number(it.min_stock));
  const totalInventoryValue = activeItems.reduce(
    (sum, it) => sum + Number(it.stock_qty || 0) * Number(it.buy_price || 0),
    0
  );

  const dailySales = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));
  const monthlySales = Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month));
  const topProducts = Object.values(productMap)
    .map((p) => ({ ...p, profit: p.revenue - p.cost }))
    .sort((a, b) => b.revenue - a.revenue);

  const filteredPurchases = (purchases || []).filter((p) => {
    const dStr = String(p.purchase_date).slice(0, 10);
    return (!fromDate || dStr >= fromDate) && (!toDate || dStr <= toDate);
  });

  const filteredSales = completedSales.filter((s) => {
    const dStr = localDateStr(s.order_date);
    return (!fromDate || dStr >= fromDate) && (!toDate || dStr <= toDate);
  });

  return {
    kpi: {
      todaySales,
      todayCount,
      todayProfit: todaySales - todayCost,
      monthSales,
      monthProfit: monthSales - monthCost,
      totalProducts: activeItems.length,
      lowStockCount: lowStockItems.length,
      totalInventoryValue
    },
    lowStockItems,
    dailySales,
    monthlySales,
    topProducts,
    items: activeItems,
    filteredSales,
    filteredPurchases
  };
}
