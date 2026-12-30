import {
  hasSupabaseConfig,
  saveLocalSupabaseConfig,
  getResolvedConfig
} from "../backend/supabaseClient.js";
import * as authService from "../backend/authService.js";
import * as masterService from "../backend/masterService.js";
import * as posService from "../backend/posService.js";
import * as invService from "../backend/inventoryPurchaseService.js";
import * as reportService from "../backend/reportService.js";
import {
  fmtRp,
  fmtDateTime,
  esc,
  showToast,
  buildThermalReceiptHtml,
  printThermalReceipt,
  exportRowsToExcel
} from "./ui.js";

const state = {
  profile: null,
  stores: [],
  selectedStoreId: null,
  items: [],
  vendors: [],
  customers: [],
  cart: [],
  payMethod: "CASH",
  poLines: [],
  lastReceiptOrder: null,
  reportData: null,
  activeReportTab: "sales",
  chartMode: "daily",
  salesChart: null,
  topChart: null,
  scanner: null
};

const el = (id) => document.getElementById(id);

function isPrivileged() {
  return state.profile && ["SUPER_ADMIN", "OWNER"].includes(state.profile.role);
}

function isAdminUp() {
  return state.profile && ["SUPER_ADMIN", "OWNER", "ADMIN"].includes(state.profile.role);
}

function activeStoreIdForWrite() {
  if (state.selectedStoreId) return Number(state.selectedStoreId);
  if (state.profile?.store_id) return Number(state.profile.store_id);
  if (state.stores.length > 0) return Number(state.stores[0].id);
  throw new Error("Belum ada cabang aktif. Tambahkan cabang terlebih dahulu.");
}

// ==================== INIT & AUTH ====================
async function init() {
  bindEvents();

  if (!hasSupabaseConfig()) {
    el("supabaseSetupBox").hidden = false;
    return;
  }

  try {
    const profile = await authService.getCurrentSessionProfile();
    if (profile) {
      await enterApp(profile);
    } else {
      showAuth();
    }
  } catch (err) {
    showToast(err.message || "Gagal memuat sesi", "error");
    showAuth();
  }
}

function showAuth() {
  el("authSection").hidden = false;
  el("appShell").hidden = true;
}

async function enterApp(profile) {
  state.profile = profile;
  el("authSection").hidden = true;
  el("appShell").hidden = false;

  el("topUserName").textContent = profile.full_name;
  el("topUserRole").textContent = `${profile.username} (${profile.role})`;

  // RBAC menu visibility
  document.querySelectorAll("[data-role='ADMIN_UP']").forEach((node) => {
    node.hidden = !isAdminUp();
  });
  document.querySelectorAll("[data-role='OWNER_UP']").forEach((node) => {
    node.hidden = !isPrivileged();
  });

  state.stores = await masterService.listStores();
  if (isPrivileged()) {
    const sel = el("globalStoreFilter");
    sel.hidden = false;
    sel.innerHTML =
      `<option value="">Semua Cabang</option>` +
      state.stores.map((s) => `<option value="${s.id}">${esc(s.code)} - ${esc(s.name)}</option>`).join("");
    state.selectedStoreId = "";
    el("activeStoreLabel").textContent = "Semua Cabang";
  } else {
    el("globalStoreFilter").hidden = true;
    state.selectedStoreId = profile.store_id ? String(profile.store_id) : "";
    el("activeStoreLabel").textContent = profile.store?.name || "Cabang";
  }

  await switchView("dashboard");
}

async function switchView(viewName) {
  document.querySelectorAll(".app-view").forEach((v) => (v.hidden = true));
  const target = el(`view-${viewName}`);
  if (target) target.hidden = false;

  document.querySelectorAll(".sidebar-link").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewName);
  });

  el("appSidebar").classList.remove("open");
  el("sidebarOverlay").classList.remove("open");

  if (viewName === "dashboard") await loadDashboard();
  if (viewName === "pos") await loadPosView();
  if (viewName === "history") await loadHistory();
  if (viewName === "products") await loadProducts();
  if (viewName === "inventory") await loadInventory();
  if (viewName === "purchases") await loadPurchasesAndVendors();
  if (viewName === "customers") await loadCustomers();
  if (viewName === "reports") await loadReports();
  if (viewName === "users") await loadUsersAndStores();
}

// ==================== DASHBOARD ====================
async function loadDashboard() {
  const data = await reportService.getDashboardAndReports({
    storeId: state.selectedStoreId || null
  });
  state.reportData = data;

  el("kpiTodaySales").textContent = fmtRp(data.kpi.todaySales);
  el("kpiTodayCount").textContent = data.kpi.todayCount;
  el("kpiTodayProfit").textContent = fmtRp(data.kpi.todayProfit);
  el("kpiMonthProfit").textContent = fmtRp(data.kpi.monthProfit);
  el("kpiTotalProducts").textContent = data.kpi.totalProducts;
  el("kpiLowStock").textContent = data.kpi.lowStockCount;
  el("kpiInventoryValue").textContent = fmtRp(data.kpi.totalInventoryValue);

  const lowBody = el("dashLowStockBody");
  if (data.lowStockItems.length === 0) {
    lowBody.innerHTML = `<tr><td colspan="5" class="text-center text-muted py-3">Semua stok parfum aman.</td></tr>`;
  } else {
    lowBody.innerHTML = data.lowStockItems
      .map(
        (it) => `<tr>
          <td>${esc(it.sku)}</td>
          <td class="fw-semibold">${esc(it.name)}</td>
          <td>${esc(it.perfume_type)} • ${Number(it.size_ml)} ml</td>
          <td class="text-end text-danger fw-bold">${Number(it.stock_qty)}</td>
          <td class="text-end">${Number(it.min_stock)}</td>
        </tr>`
      )
      .join("");
  }

  renderDashboardCharts(data);
}

function renderDashboardCharts(data) {
  if (!window.Chart) return;
  const salesCtx = el("salesChartCanvas").getContext("2d");
  const topCtx = el("topProductsCanvas").getContext("2d");

  const series = state.chartMode === "monthly" ? data.monthlySales : data.dailySales;
  const labels = series.map((s) => (state.chartMode === "monthly" ? s.month : s.date));
  const values = series.map((s) => s.total);

  if (state.salesChart) state.salesChart.destroy();
  state.salesChart = new window.Chart(salesCtx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Penjualan (Rp)",
          data: values,
          borderColor: "#c5a059",
          backgroundColor: "rgba(197, 160, 89, 0.16)",
          fill: true,
          tension: 0.3
        }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false }
  });

  const top5 = data.topProducts.slice(0, 5);
  if (state.topChart) state.topChart.destroy();
  state.topChart = new window.Chart(topCtx, {
    type: "bar",
    data: {
      labels: top5.map((p) => p.item_name),
      datasets: [
        {
          label: "Omzet (Rp)",
          data: top5.map((p) => p.revenue),
          backgroundColor: "#141414"
        }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, indexAxis: "y" }
  });
}

// ==================== POS KASIR ====================
async function loadPosView() {
  const storeFilter = state.selectedStoreId || null;
  const [items, customers] = await Promise.all([
    masterService.listItems(storeFilter),
    masterService.listCustomers(storeFilter)
  ]);
  state.items = items.filter((i) => i.is_active);
  state.customers = customers.filter((c) => c.is_active);

  el("posCustomerSelect").innerHTML =
    `<option value="">Pelanggan Umum (Walk-in)</option>` +
    state.customers.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");

  renderPosGrid();
  renderCart();
}

function renderPosGrid() {
  const kw = (el("posSearchInput").value || "").toLowerCase().trim();
  const typeF = el("posTypeFilter").value;
  const kindF = el("posKindFilter").value;

  const filtered = state.items.filter((i) => {
    const matchKw =
      !kw ||
      i.name.toLowerCase().includes(kw) ||
      (i.brand || "").toLowerCase().includes(kw) ||
      i.sku.toLowerCase().includes(kw) ||
      (i.barcode || "").toLowerCase() === kw;
    const matchType = !typeF || i.perfume_type === typeF;
    const matchKind = !kindF || i.product_kind === kindF;
    return matchKw && matchType && matchKind;
  });

  const grid = el("posProductGrid");
  if (filtered.length === 0) {
    grid.innerHTML = `<div class="text-muted p-4 text-center w-100">Produk parfum tidak ditemukan.</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (it) => `
      <div class="pos-item-card" data-add-id="${it.id}">
        <div class="pos-item-thumb">
          ${it.image_url ? `<img src="${esc(it.image_url)}" alt="${esc(it.name)}">` : `<i class="bi bi-droplet-half fs-1" style="color:var(--pp-gold);"></i>`}
        </div>
        <div class="p-2 d-flex flex-column flex-grow-1">
          <div class="small text-muted">${esc(it.brand || it.product_kind)} • ${esc(it.perfume_type)}</div>
          <div class="fw-semibold text-truncate" title="${esc(it.name)}">${esc(it.name)}</div>
          <div class="small text-muted mb-2">${Number(it.size_ml)} ml • Stok: ${Number(it.stock_qty)}</div>
          <div class="mt-auto fw-bold" style="color:var(--pp-gold);">${fmtRp(it.sell_price)}</div>
        </div>
      </div>`
    )
    .join("");
}

function addToCartById(itemId) {
  const item = state.items.find((i) => String(i.id) === String(itemId));
  if (!item) return;
  if (Number(item.stock_qty) <= 0) {
    showToast(`Stok "${item.name}" habis`, "warning");
    return;
  }
  const existing = state.cart.find((c) => String(c.item_id) === String(item.id));
  if (existing) {
    if (existing.qty + 1 > Number(item.stock_qty)) {
      showToast(`Stok "${item.name}" hanya tersedia ${item.stock_qty}`, "warning");
      return;
    }
    existing.qty += 1;
  } else {
    state.cart.push({
      item_id: item.id,
      name: item.name,
      price: Number(item.sell_price),
      maxStock: Number(item.stock_qty),
      qty: 1
    });
  }
  renderCart();
}

function renderCart() {
  const box = el("posCartItems");
  if (state.cart.length === 0) {
    box.innerHTML = `<div class="text-center text-muted small py-3">Belum ada produk dipilih</div>`;
  } else {
    box.innerHTML = state.cart
      .map(
        (c, idx) => `
        <div class="d-flex justify-content-between align-items-center py-1 border-bottom">
          <div class="me-2" style="min-width:0;">
            <div class="small fw-semibold text-truncate">${esc(c.name)}</div>
            <div class="text-muted" style="font-size:11px;">${fmtRp(c.price)}</div>
          </div>
          <div class="d-flex align-items-center gap-1">
            <input type="number" min="1" max="${c.maxStock}" value="${c.qty}" data-cart-qty="${idx}" class="form-control form-control-sm text-center" style="width:62px;">
            <button type="button" class="btn btn-sm btn-outline-danger py-0 px-1" data-cart-del="${idx}"><i class="bi bi-trash"></i></button>
          </div>
        </div>`
      )
      .join("");
  }
  recalcPosTotals();
}

function recalcPosTotals() {
  const subtotal = state.cart.reduce((s, c) => s + c.price * c.qty, 0);
  const disc = Math.max(Number(el("posDiscountInput").value || 0), 0);
  const total = Math.max(subtotal - disc, 0);
  const paid = Math.max(Number(el("posPaidInput").value || 0), 0);
  const change = Math.max(paid - total, 0);

  el("posSubtotal").textContent = fmtRp(subtotal);
  el("posGrandTotal").textContent = fmtRp(total);
  el("posChangeAmount").textContent = fmtRp(change);
  return { subtotal, disc, total, paid, change };
}

async function handleCheckout() {
  if (state.cart.length === 0) {
    showToast("Keranjang masih kosong", "warning");
    return;
  }
  const { total, disc, paid } = recalcPosTotals();
  if (paid < total) {
    showToast("Uang diterima kurang dari total pembayaran", "warning");
    return;
  }

  try {
    const storeId = activeStoreIdForWrite();
    const res = await posService.checkoutPosSale({
      storeId,
      customerId: el("posCustomerSelect").value || null,
      paymentMethod: state.payMethod,
      discountAmount: disc,
      paidAmount: paid,
      notes: null,
      items: state.cart.map((c) => ({ item_id: c.item_id, qty: c.qty, discount_amount: 0 }))
    });

    showToast(`Transaksi ${res.order_no} berhasil! Kembalian ${fmtRp(res.change_amount)}`);
    state.cart = [];
    el("posDiscountInput").value = 0;
    el("posPaidInput").value = 0;
    await loadPosView();

    const fullOrder = await posService.getSalesOrderById(res.id);
    openReceiptModal(fullOrder);
  } catch (err) {
    showToast(err.message || "Checkout gagal", "error");
  }
}

function openReceiptModal(order) {
  state.lastReceiptOrder = order;
  el("receiptPreviewContent").innerHTML = buildThermalReceiptHtml(order);
  window.bootstrap.Modal.getOrCreateInstance(el("receiptModal")).show();
}

// ==================== RIWAYAT TRANSAKSI ====================
async function loadHistory() {
  const orders = await posService.listSalesOrders(state.selectedStoreId || null, 100);
  const body = el("historyTableBody");
  if (orders.length === 0) {
    body.innerHTML = `<tr><td colspan="8" class="text-center text-muted py-3">Belum ada transaksi.</td></tr>`;
    return;
  }
  body.innerHTML = orders
    .map(
      (o) => `<tr>
        <td class="fw-semibold">${esc(o.order_no)}</td>
        <td>${fmtDateTime(o.order_date)}</td>
        <td>${esc(o.cashier_name || "-")}</td>
        <td>${esc(o.customer?.name || "Umum")}</td>
        <td><span class="badge text-bg-dark">${esc(o.payment_method)}</span></td>
        <td><span class="badge ${o.status === "COMPLETED" ? "text-bg-success" : "text-bg-secondary"}">${esc(o.status)}</span></td>
        <td class="text-end fw-semibold">${fmtRp(o.total_amount)}</td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-dark py-0" data-view-receipt="${o.id}"><i class="bi bi-printer"></i></button>
          ${isAdminUp() && o.status === "COMPLETED" ? `<button class="btn btn-sm btn-outline-danger py-0" data-void-order="${o.id}">Void</button>` : ""}
        </td>
      </tr>`
    )
    .join("");
}

// ==================== PRODUK PARFUM ====================
async function loadProducts() {
  state.items = await masterService.listItems(state.selectedStoreId || null);
  renderProductsTable();
}

function renderProductsTable() {
  const kw = (el("productSearchInput").value || "").toLowerCase().trim();
  const rows = state.items.filter(
    (i) =>
      !kw ||
      i.name.toLowerCase().includes(kw) ||
      i.sku.toLowerCase().includes(kw) ||
      (i.brand || "").toLowerCase().includes(kw) ||
      (i.barcode || "").toLowerCase().includes(kw)
  );
  const body = el("productsTableBody");
  if (rows.length === 0) {
    body.innerHTML = `<tr><td colspan="10" class="text-center text-muted py-3">Belum ada produk parfum.</td></tr>`;
    return;
  }
  body.innerHTML = rows
    .map(
      (i) => `<tr>
        <td>${i.image_url ? `<img src="${esc(i.image_url)}" style="width:36px;height:36px;object-fit:cover;border-radius:6px;">` : `<i class="bi bi-droplet text-warning fs-5"></i>`}</td>
        <td><div class="fw-semibold">${esc(i.sku)}</div><small class="text-muted">${esc(i.barcode || "-")}</small></td>
        <td><div class="fw-semibold">${esc(i.name)}</div><small class="text-muted">${esc(i.brand || "-")} • ${esc(i.category || "-")}</small></td>
        <td><span class="badge text-bg-dark">${esc(i.product_kind)}</span> <span class="badge text-bg-light border">${esc(i.perfume_type)}</span></td>
        <td>${Number(i.size_ml)} ml</td>
        <td class="text-end">${fmtRp(i.buy_price)}</td>
        <td class="text-end fw-semibold">${fmtRp(i.sell_price)}</td>
        <td class="text-end fw-bold ${Number(i.stock_qty) <= Number(i.min_stock) ? "text-danger" : ""}">${Number(i.stock_qty)}</td>
        <td><span class="badge ${i.is_active ? "text-bg-success" : "text-bg-secondary"}">${i.is_active ? "Aktif" : "Nonaktif"}</span></td>
        <td class="text-end">
          ${isAdminUp() ? `<button class="btn btn-sm btn-outline-primary py-0" data-edit-item="${i.id}"><i class="bi bi-pencil"></i></button>` : ""}
        </td>
      </tr>`
    )
    .join("");
}

function openProductModal(item = null) {
  el("prodId").value = item?.id || "";
  el("prodExistingImg").value = item?.image_url || "";
  el("prodSku").value = item?.sku || "";
  el("prodBarcode").value = item?.barcode || "";
  el("prodKind").value = item?.product_kind || "ORIGINAL";
  el("prodName").value = item?.name || "";
  el("prodBrand").value = item?.brand || "";
  el("prodCategory").value = item?.category || "";
  el("prodType").value = item?.perfume_type || "EDP";
  el("prodSizeMl").value = item?.size_ml || 30;
  el("prodSizePreset").value = ["10", "15", "30", "50", "100"].includes(String(Number(item?.size_ml || 30)))
    ? String(Number(item?.size_ml || 30))
    : "custom";
  el("prodBuyPrice").value = item?.buy_price || 0;
  el("prodSellPrice").value = item?.sell_price || 0;
  el("prodStock").value = item?.stock_qty || 0;
  el("prodStock").disabled = Boolean(item);
  el("prodMinStock").value = item?.min_stock ?? 5;
  el("prodActive").checked = item ? item.is_active : true;
  el("prodDesc").value = item?.description || "";
  el("prodPhotoFile").value = "";
  window.bootstrap.Modal.getOrCreateInstance(el("productModal")).show();
}

// ==================== INVENTARIS & PEMBELIAN ====================
async function loadInventory() {
  const [ledgers, items] = await Promise.all([
    invService.listItemLedgers(state.selectedStoreId || null, 150),
    masterService.listItems(state.selectedStoreId || null)
  ]);
  state.items = items;
  const body = el("ledgerTableBody");
  if (ledgers.length === 0) {
    body.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-3">Belum ada mutasi stok.</td></tr>`;
    return;
  }
  body.innerHTML = ledgers
    .map(
      (l) => `<tr>
        <td>${fmtDateTime(l.created_at)}</td>
        <td class="fw-semibold">${esc(l.document_no)}</td>
        <td><span class="badge text-bg-light border">${esc(l.movement_type)}</span></td>
        <td>${esc(l.item?.name || "-")}</td>
        <td class="text-end fw-bold ${Number(l.qty_change) >= 0 ? "text-success" : "text-danger"}">${Number(l.qty_change) > 0 ? "+" : ""}${Number(l.qty_change)}</td>
        <td class="text-end">${Number(l.balance_after)}</td>
        <td>${esc(l.notes || "-")}</td>
      </tr>`
    )
    .join("");
}

async function loadPurchasesAndVendors() {
  const storeFilter = state.selectedStoreId || null;
  const [vendors, purchases, items] = await Promise.all([
    masterService.listVendors(storeFilter),
    invService.listPurchases(storeFilter, 100),
    masterService.listItems(storeFilter)
  ]);
  state.vendors = vendors;
  state.items = items;

  const totalByVendor = {};
  for (const p of purchases) {
    const vid = String(p.vendor_id);
    totalByVendor[vid] = (totalByVendor[vid] || 0) + Number(p.total_amount || 0);
  }

  el("vendorsTableBody").innerHTML = vendors.length
    ? vendors
        .map(
          (v) => `<tr>
            <td><div class="fw-semibold">${esc(v.name)}</div><small class="text-muted">${esc(v.address || "-")}</small></td>
            <td>${esc(v.phone || "-")}</td>
            <td class="text-end fw-semibold">${fmtRp(totalByVendor[String(v.id)] || 0)}</td>
            <td class="text-end"><button class="btn btn-sm btn-outline-primary py-0" data-edit-vendor="${v.id}"><i class="bi bi-pencil"></i></button></td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="4" class="text-center text-muted py-3">Belum ada supplier.</td></tr>`;

  el("purchasesTableBody").innerHTML = purchases.length
    ? purchases
        .map(
          (p) => `<tr>
            <td class="fw-semibold">${esc(p.purchase_no)}</td>
            <td>${esc(p.purchase_date)}</td>
            <td>${esc(p.vendor?.name || "-")}</td>
            <td class="text-end fw-semibold">${fmtRp(p.total_amount)}</td>
            <td>${esc(p.notes || "-")}</td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="5" class="text-center text-muted py-3">Belum ada pembelian.</td></tr>`;
}

// ==================== PELANGGAN ====================
async function loadCustomers() {
  state.customers = await masterService.listCustomers(state.selectedStoreId || null);
  const body = el("customersTableBody");
  body.innerHTML = state.customers.length
    ? state.customers
        .map(
          (c) => `<tr>
            <td class="fw-semibold">${esc(c.name)}</td>
            <td>${esc(c.phone || "-")}</td>
            <td>${esc(c.address || "-")}</td>
            <td><span class="badge ${c.is_active ? "text-bg-success" : "text-bg-secondary"}">${c.is_active ? "Aktif" : "Nonaktif"}</span></td>
            <td class="text-end"><button class="btn btn-sm btn-outline-primary py-0" data-edit-cust="${c.id}"><i class="bi bi-pencil"></i></button></td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="5" class="text-center text-muted py-3">Belum ada pelanggan.</td></tr>`;
}

// ==================== LAPORAN & EKSPOR ====================
async function loadReports() {
  const from = el("repFromDate").value || null;
  const to = el("repToDate").value || null;
  state.reportData = await reportService.getDashboardAndReports({
    storeId: state.selectedStoreId || null,
    fromDate: from,
    toDate: to
  });
  renderActiveReport();
}

function renderActiveReport() {
  const d = state.reportData;
  if (!d) return;
  const head = el("reportTableHead");
  const body = el("reportTableBody");
  const sum = el("reportSummaryBar");

  if (state.activeReportTab === "sales") {
    const totRev = d.filteredSales.reduce((s, o) => s + Number(o.total_amount), 0);
    const totCost = d.filteredSales.reduce(
      (s, o) => s + (o.items || []).reduce((a, i) => a + Number(i.total_cost), 0),
      0
    );
    sum.textContent = `Total Penjualan: ${fmtRp(totRev)} | Total Modal (HPP): ${fmtRp(totCost)} | Estimasi Keuntungan: ${fmtRp(totRev - totCost)}`;
    head.innerHTML = `<tr><th>No. Struk</th><th>Tanggal</th><th>Metode</th><th class="text-end">Total</th><th class="text-end">Modal</th><th class="text-end">Keuntungan</th></tr>`;
    body.innerHTML = d.filteredSales
      .map((o) => {
        const c = (o.items || []).reduce((a, i) => a + Number(i.total_cost), 0);
        return `<tr><td>${esc(o.order_no)}</td><td>${fmtDateTime(o.order_date)}</td><td>${esc(o.payment_method)}</td><td class="text-end">${fmtRp(o.total_amount)}</td><td class="text-end">${fmtRp(c)}</td><td class="text-end fw-semibold text-success">${fmtRp(Number(o.total_amount) - c)}</td></tr>`;
      })
      .join("");
  } else if (state.activeReportTab === "top") {
    sum.textContent = `Total Produk Terjual: ${d.topProducts.length} jenis produk`;
    head.innerHTML = `<tr><th>Nama Parfum</th><th class="text-end">Qty Terjual</th><th class="text-end">Omzet</th><th class="text-end">Keuntungan</th></tr>`;
    body.innerHTML = d.topProducts
      .map(
        (p) => `<tr><td>${esc(p.item_name)}</td><td class="text-end">${p.qty}</td><td class="text-end">${fmtRp(p.revenue)}</td><td class="text-end fw-semibold text-success">${fmtRp(p.profit)}</td></tr>`
      )
      .join("");
  } else if (state.activeReportTab === "stock") {
    sum.textContent = `Total Nilai Persediaan: ${fmtRp(d.kpi.totalInventoryValue)} (${d.items.length} produk aktif)`;
    head.innerHTML = `<tr><th>SKU</th><th>Nama Parfum</th><th>Tipe / Ukuran</th><th class="text-end">Stok</th><th class="text-end">Modal</th><th class="text-end">Nilai Stok</th></tr>`;
    body.innerHTML = d.items
      .map(
        (i) => `<tr><td>${esc(i.sku)}</td><td>${esc(i.name)}</td><td>${esc(i.product_kind)} • ${esc(i.perfume_type)} (${Number(i.size_ml)}ml)</td><td class="text-end">${Number(i.stock_qty)}</td><td class="text-end">${fmtRp(i.buy_price)}</td><td class="text-end fw-semibold">${fmtRp(Number(i.stock_qty) * Number(i.buy_price))}</td></tr>`
      )
      .join("");
  } else if (state.activeReportTab === "purchase") {
    const totPur = d.filteredPurchases.reduce((s, p) => s + Number(p.total_amount), 0);
    sum.textContent = `Total Pembelian: ${fmtRp(totPur)} (${d.filteredPurchases.length} transaksi)`;
    head.innerHTML = `<tr><th>No. PO</th><th>Tanggal</th><th>Supplier</th><th class="text-end">Total Pembelian</th></tr>`;
    body.innerHTML = d.filteredPurchases
      .map(
        (p) => `<tr><td>${esc(p.purchase_no)}</td><td>${esc(p.purchase_date)}</td><td>${esc(p.vendor?.name || "-")}</td><td class="text-end fw-semibold">${fmtRp(p.total_amount)}</td></tr>`
      )
      .join("");
  }
}

// ==================== PENGGUNA & CABANG ====================
async function loadUsersAndStores() {
  const [stores, profiles] = await Promise.all([masterService.listStores(), authService.listProfiles()]);
  state.stores = stores;

  el("storesTableBody").innerHTML = stores
    .map(
      (s) => `<tr>
        <td class="fw-semibold">${esc(s.code)}</td>
        <td>${esc(s.name)}</td>
        <td><span class="badge ${s.is_active ? "text-bg-success" : "text-bg-secondary"}">${s.is_active ? "Aktif" : "Nonaktif"}</span></td>
      </tr>`
    )
    .join("");

  el("usersTableBody").innerHTML = profiles
    .map(
      (u) => `<tr>
        <td><div class="fw-semibold">${esc(u.full_name)}</div><small class="text-muted">${esc(u.username)}</small></td>
        <td>${esc(u.email)}</td>
        <td>
          <select class="form-select form-select-sm" data-u-role="${u.id}">
            ${["SUPER_ADMIN", "OWNER", "ADMIN", "KASIR"].map((r) => `<option value="${r}" ${u.role === r ? "selected" : ""}>${r}</option>`).join("")}
          </select>
        </td>
        <td>
          <select class="form-select form-select-sm" data-u-store="${u.id}">
            <option value="">Semua Cabang</option>
            ${stores.map((s) => `<option value="${s.id}" ${String(u.store_id) === String(s.id) ? "selected" : ""}>${esc(s.code)}</option>`).join("")}
          </select>
        </td>
        <td>
          <select class="form-select form-select-sm" data-u-status="${u.id}">
            <option value="ACTIVE" ${u.status === "ACTIVE" ? "selected" : ""}>ACTIVE</option>
            <option value="INACTIVE" ${u.status === "INACTIVE" ? "selected" : ""}>INACTIVE</option>
          </select>
        </td>
        <td><button class="btn btn-sm btn-pp-dark py-0" data-save-user="${u.id}">Simpan</button></td>
      </tr>`
    )
    .join("");
}

// ==================== EVENT BINDINGS ====================
function bindEvents() {
  el("tabLoginBtn").addEventListener("click", () => {
    el("tabLoginBtn").classList.add("active");
    el("tabRegBtn").classList.remove("active");
    el("loginForm").hidden = false;
    el("registerForm").hidden = true;
  });

  el("tabRegBtn").addEventListener("click", () => {
    el("tabRegBtn").classList.add("active");
    el("tabLoginBtn").classList.remove("active");
    el("loginForm").hidden = true;
    el("registerForm").hidden = false;
  });

  el("btnToggleSetup").addEventListener("click", () => {
    const box = el("supabaseSetupBox");
    const cfg = getResolvedConfig();
    el("cfgUrlInput").value = cfg.url;
    el("cfgKeyInput").value = cfg.anonKey;
    box.hidden = !box.hidden;
  });

  el("btnSaveSupabaseCfg").addEventListener("click", () => {
    saveLocalSupabaseConfig(el("cfgUrlInput").value, el("cfgKeyInput").value);
    location.reload();
  });

  el("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await authService.signIn(el("loginEmail").value.trim(), el("loginPassword").value);
      const profile = await authService.getCurrentSessionProfile();
      await enterApp(profile);
      showToast("Berhasil masuk ke PARFUM POS");
    } catch (err) {
      showToast(err.message || "Gagal login", "error");
    }
  });

  el("registerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await authService.signUp({
        fullName: el("regFullName").value.trim(),
        username: el("regUsername").value.trim(),
        email: el("regEmail").value.trim(),
        password: el("regPassword").value
      });
      showToast("Pendaftaran berhasil! Silakan masuk (atau cek verifikasi email Supabase).");
      el("tabLoginBtn").click();
    } catch (err) {
      showToast(err.message || "Gagal mendaftar", "error");
    }
  });

  el("btnLogout").addEventListener("click", async () => {
    await authService.signOut();
    state.profile = null;
    showAuth();
  });

  el("btnMobileMenu").addEventListener("click", () => {
    el("appSidebar").classList.toggle("open");
    el("sidebarOverlay").classList.toggle("open");
  });
  el("sidebarOverlay").addEventListener("click", () => {
    el("appSidebar").classList.remove("open");
    el("sidebarOverlay").classList.remove("open");
  });

  el("btnThemeToggle").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", cur);
    localStorage.setItem("parfum-pos-theme", cur);
  });

  document.querySelectorAll(".sidebar-link[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  el("globalStoreFilter").addEventListener("change", (e) => {
    state.selectedStoreId = e.target.value;
    const active = document.querySelector(".sidebar-link.active")?.dataset.view || "dashboard";
    switchView(active);
  });

  el("btnQuickPos").addEventListener("click", () => switchView("pos"));
  el("btnRefreshDashboard").addEventListener("click", loadDashboard);
  el("btnChartDaily").addEventListener("click", () => {
    state.chartMode = "daily";
    el("btnChartDaily").classList.add("active");
    el("btnChartMonthly").classList.remove("active");
    if (state.reportData) renderDashboardCharts(state.reportData);
  });
  el("btnChartMonthly").addEventListener("click", () => {
    state.chartMode = "monthly";
    el("btnChartMonthly").classList.add("active");
    el("btnChartDaily").classList.remove("active");
    if (state.reportData) renderDashboardCharts(state.reportData);
  });

  // POS listeners
  el("posSearchInput").addEventListener("input", renderPosGrid);
  el("posSearchInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const kw = e.target.value.trim().toLowerCase();
      const exact = state.items.find((i) => (i.barcode || "").toLowerCase() === kw || i.sku.toLowerCase() === kw);
      if (exact) {
        addToCartById(exact.id);
        e.target.value = "";
        renderPosGrid();
      }
    }
  });
  el("posTypeFilter").addEventListener("change", renderPosGrid);
  el("posKindFilter").addEventListener("change", renderPosGrid);
  el("posProductGrid").addEventListener("click", (e) => {
    const card = e.target.closest("[data-add-id]");
    if (card) addToCartById(card.dataset.addId);
  });
  el("posCartItems").addEventListener("change", (e) => {
    const idx = e.target.dataset.cartQty;
    if (idx !== undefined) {
      const val = Math.max(1, Number(e.target.value || 1));
      state.cart[idx].qty = Math.min(val, state.cart[idx].maxStock);
      renderCart();
    }
  });
  el("posCartItems").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cart-del]");
    if (btn) {
      state.cart.splice(Number(btn.dataset.cartDel), 1);
      renderCart();
    }
  });
  el("btnClearCart").addEventListener("click", () => {
    state.cart = [];
    renderCart();
  });
  el("posDiscountInput").addEventListener("input", recalcPosTotals);
  el("posPaidInput").addEventListener("input", recalcPosTotals);
  document.querySelectorAll("#posPayMethodGroup [data-method]").forEach((b) => {
    b.addEventListener("click", () => {
      state.payMethod = b.dataset.method;
      document.querySelectorAll("#posPayMethodGroup [data-method]").forEach((x) => {
        x.classList.toggle("btn-dark", x === b);
        x.classList.toggle("active", x === b);
        x.classList.toggle("btn-outline-dark", x !== b);
      });
    });
  });
  document.querySelectorAll(".quick-cash").forEach((b) => {
    b.addEventListener("click", () => {
      const { total } = recalcPosTotals();
      if (b.dataset.exact) el("posPaidInput").value = total;
      else el("posPaidInput").value = Number(el("posPaidInput").value || 0) + Number(b.dataset.add);
      recalcPosTotals();
    });
  });
  el("btnCheckoutPos").addEventListener("click", handleCheckout);
  el("btnPrint58").addEventListener("click", () => state.lastReceiptOrder && printThermalReceipt(state.lastReceiptOrder, "58mm"));
  el("btnPrint80").addEventListener("click", () => state.lastReceiptOrder && printThermalReceipt(state.lastReceiptOrder, "80mm"));

  // Barcode camera scanner
  el("btnOpenScanner").addEventListener("click", () => {
    const modal = window.bootstrap.Modal.getOrCreateInstance(el("scannerModal"));
    modal.show();
    if (!window.Html5Qrcode) return;
    state.scanner = new window.Html5Qrcode("qrReaderBox");
    state.scanner
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: 220 },
        (decodedText) => {
          const found = state.items.find(
            (i) => (i.barcode || "").toLowerCase() === decodedText.toLowerCase() || i.sku.toLowerCase() === decodedText.toLowerCase()
          );
          if (found) {
            addToCartById(found.id);
            showToast(`Ditambahkan: ${found.name}`);
            modal.hide();
          } else {
            showToast(`Barcode ${decodedText} tidak terdaftar`, "warning");
          }
        }
      )
      .catch((err) => showToast("Kamera tidak tersedia: " + err, "warning"));
  });
  el("scannerModal").addEventListener("hidden.bs.modal", () => {
    if (state.scanner) {
      state.scanner.stop().catch(() => {});
      state.scanner = null;
    }
  });

  // History
  el("btnRefreshHistory").addEventListener("click", loadHistory);
  el("historyTableBody").addEventListener("click", async (e) => {
    const rBtn = e.target.closest("[data-view-receipt]");
    if (rBtn) {
      const order = await posService.getSalesOrderById(rBtn.dataset.viewReceipt);
      openReceiptModal(order);
    }
    const vBtn = e.target.closest("[data-void-order]");
    if (vBtn && confirm("Batalkan transaksi ini dan kembalikan stok?")) {
      try {
        await posService.voidSalesOrder(vBtn.dataset.voidOrder);
        showToast("Transaksi berhasil di-void");
        await loadHistory();
      } catch (err) {
        showToast(err.message, "error");
      }
    }
  });

  // Products
  el("productSearchInput").addEventListener("input", renderProductsTable);
  el("btnAddProduct").addEventListener("click", () => openProductModal(null));
  el("productsTableBody").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-edit-item]");
    if (btn) {
      const item = state.items.find((i) => String(i.id) === String(btn.dataset.editItem));
      if (item) openProductModal(item);
    }
  });
  el("prodSizePreset").addEventListener("change", (e) => {
    if (e.target.value !== "custom") el("prodSizeMl").value = e.target.value;
  });
  el("productForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      let imageUrl = el("prodExistingImg").value || null;
      const file = el("prodPhotoFile").files[0];
      if (file) imageUrl = await masterService.uploadProductPhoto(file);

      await masterService.saveItem({
        id: el("prodId").value || null,
        store_id: activeStoreIdForWrite(),
        sku: el("prodSku").value,
        barcode: el("prodBarcode").value,
        name: el("prodName").value,
        brand: el("prodBrand").value,
        category: el("prodCategory").value,
        perfume_type: el("prodType").value,
        product_kind: el("prodKind").value,
        size_ml: el("prodSizeMl").value,
        buy_price: el("prodBuyPrice").value,
        sell_price: el("prodSellPrice").value,
        stock_qty: el("prodStock").value,
        min_stock: el("prodMinStock").value,
        image_url: imageUrl,
        description: el("prodDesc").value,
        is_active: el("prodActive").checked
      });
      window.bootstrap.Modal.getInstance(el("productModal")).hide();
      showToast("Produk parfum tersimpan");
      await loadProducts();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // Stock adjustment
  el("btnOpenStockAdj").addEventListener("click", () => {
    el("adjItemSelect").innerHTML = state.items
      .map((i) => `<option value="${i.id}">${esc(i.sku)} - ${esc(i.name)} (Stok: ${Number(i.stock_qty)})</option>`)
      .join("");
    window.bootstrap.Modal.getOrCreateInstance(el("stockAdjModal")).show();
  });
  el("stockAdjForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await invService.adjustItemStock({
        itemId: el("adjItemSelect").value,
        qtyChange: el("adjQtyChange").value,
        notes: el("adjNotes").value
      });
      window.bootstrap.Modal.getInstance(el("stockAdjModal")).hide();
      showToast("Stok berhasil disesuaikan");
      await loadInventory();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // Vendors & Purchases
  el("btnAddVendor").addEventListener("click", () => {
    el("vendorId").value = "";
    el("vendorName").value = "";
    el("vendorPhone").value = "";
    el("vendorAddress").value = "";
    window.bootstrap.Modal.getOrCreateInstance(el("vendorModal")).show();
  });
  el("vendorsTableBody").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-edit-vendor]");
    if (btn) {
      const v = state.vendors.find((x) => String(x.id) === String(btn.dataset.editVendor));
      if (!v) return;
      el("vendorId").value = v.id;
      el("vendorName").value = v.name;
      el("vendorPhone").value = v.phone || "";
      el("vendorAddress").value = v.address || "";
      window.bootstrap.Modal.getOrCreateInstance(el("vendorModal")).show();
    }
  });
  el("vendorForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await masterService.saveVendor({
        id: el("vendorId").value || null,
        store_id: activeStoreIdForWrite(),
        name: el("vendorName").value,
        phone: el("vendorPhone").value,
        address: el("vendorAddress").value
      });
      window.bootstrap.Modal.getInstance(el("vendorModal")).hide();
      showToast("Supplier tersimpan");
      await loadPurchasesAndVendors();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  el("btnNewPurchase").addEventListener("click", () => {
    state.poLines = [];
    el("poDate").value = new Date().toISOString().slice(0, 10);
    el("poNotes").value = "";
    el("poVendorSelect").innerHTML = state.vendors.map((v) => `<option value="${v.id}">${esc(v.name)}</option>`).join("");
    el("poItemSelect").innerHTML = state.items.map((i) => `<option value="${i.id}" data-cost="${i.buy_price}">${esc(i.name)} (${Number(i.size_ml)}ml)</option>`).join("");
    renderPoLines();
    window.bootstrap.Modal.getOrCreateInstance(el("purchaseModal")).show();
  });
  el("btnAddPoLine").addEventListener("click", () => {
    const sel = el("poItemSelect");
    const item = state.items.find((i) => String(i.id) === String(sel.value));
    if (!item) return;
    const qty = Number(el("poItemQty").value || 0);
    const unit_cost = Number(el("poItemCost").value || item.buy_price || 0);
    if (qty <= 0) return;
    state.poLines.push({ item_id: item.id, name: item.name, qty, unit_cost });
    renderPoLines();
  });
  el("poLinesBody").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-del-po-line]");
    if (btn) {
      state.poLines.splice(Number(btn.dataset.delPoLine), 1);
      renderPoLines();
    }
  });
  el("purchaseForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (state.poLines.length === 0) {
      showToast("Tambahkan minimal 1 item pembelian", "warning");
      return;
    }
    try {
      await invService.createPurchase({
        storeId: activeStoreIdForWrite(),
        vendorId: el("poVendorSelect").value,
        purchaseDate: el("poDate").value,
        notes: el("poNotes").value,
        items: state.poLines
      });
      window.bootstrap.Modal.getInstance(el("purchaseModal")).hide();
      showToast("Pembelian tercatat & stok bertambah");
      await loadPurchasesAndVendors();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // Customers
  el("btnAddCustomer").addEventListener("click", () => {
    el("custId").value = "";
    el("custName").value = "";
    el("custPhone").value = "";
    el("custAddress").value = "";
    window.bootstrap.Modal.getOrCreateInstance(el("customerModal")).show();
  });
  el("customersTableBody").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-edit-cust]");
    if (btn) {
      const c = state.customers.find((x) => String(x.id) === String(btn.dataset.editCust));
      if (!c) return;
      el("custId").value = c.id;
      el("custName").value = c.name;
      el("custPhone").value = c.phone || "";
      el("custAddress").value = c.address || "";
      window.bootstrap.Modal.getOrCreateInstance(el("customerModal")).show();
    }
  });
  el("customerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await masterService.saveCustomer({
        id: el("custId").value || null,
        store_id: activeStoreIdForWrite(),
        name: el("custName").value,
        phone: el("custPhone").value,
        address: el("custAddress").value
      });
      window.bootstrap.Modal.getInstance(el("customerModal")).hide();
      showToast("Pelanggan tersimpan");
      await loadCustomers();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // Reports
  el("btnFilterReports").addEventListener("click", loadReports);
  document.querySelectorAll("#reportTabs [data-rep]").forEach((t) => {
    t.addEventListener("click", () => {
      state.activeReportTab = t.dataset.rep;
      document.querySelectorAll("#reportTabs [data-rep]").forEach((x) => x.classList.toggle("active", x === t));
      renderActiveReport();
    });
  });
  el("btnExportExcel").addEventListener("click", () => {
    const d = state.reportData;
    if (!d) return;
    if (state.activeReportTab === "sales") {
      exportRowsToExcel("laporan-penjualan", "Penjualan", d.filteredSales.map((o) => ({
        NoStruk: o.order_no, Tanggal: o.order_date, Metode: o.payment_method, Total: Number(o.total_amount)
      })));
    } else if (state.activeReportTab === "top") {
      exportRowsToExcel("produk-terlaris", "Terlaris", d.topProducts);
    } else if (state.activeReportTab === "stock") {
      exportRowsToExcel("laporan-stok", "Stok", d.items.map((i) => ({
        SKU: i.sku, Nama: i.name, Jenis: i.perfume_type, UkuranMl: Number(i.size_ml), Stok: Number(i.stock_qty), Modal: Number(i.buy_price), Jual: Number(i.sell_price)
      })));
    } else {
      exportRowsToExcel("laporan-pembelian", "Pembelian", d.filteredPurchases.map((p) => ({
        NoPO: p.purchase_no, Tanggal: p.purchase_date, Supplier: p.vendor?.name || "-", Total: Number(p.total_amount)
      })));
    }
  });
  el("btnExportPdf").addEventListener("click", () => window.print());

  // Users & Stores
  el("btnAddStore").addEventListener("click", () => window.bootstrap.Modal.getOrCreateInstance(el("storeModal")).show());
  el("storeForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await masterService.saveStore({
        code: el("storeCode").value.trim().toUpperCase(),
        name: el("storeName").value.trim(),
        phone: el("storePhone").value.trim(),
        address: el("storeAddress").value.trim()
      });
      window.bootstrap.Modal.getInstance(el("storeModal")).hide();
      showToast("Cabang berhasil ditambahkan");
      await loadUsersAndStores();
    } catch (err) {
      showToast(err.message, "error");
    }
  });
  el("usersTableBody").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-save-user]");
    if (!btn) return;
    const uid = btn.dataset.saveUser;
    try {
      await authService.updateProfileAccess(uid, {
        role: document.querySelector(`[data-u-role="${uid}"]`).value,
        store_id: document.querySelector(`[data-u-store="${uid}"]`).value || null,
        status: document.querySelector(`[data-u-status="${uid}"]`).value
      });
      showToast("Hak akses pengguna diperbarui");
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

function renderPoLines() {
  el("poLinesBody").innerHTML = state.poLines.length
    ? state.poLines
        .map(
          (l, idx) => `<tr>
            <td>${esc(l.name)}</td>
            <td class="text-end">${l.qty}</td>
            <td class="text-end">${fmtRp(l.unit_cost)}</td>
            <td class="text-end fw-semibold">${fmtRp(l.qty * l.unit_cost)}</td>
            <td class="text-end"><button type="button" class="btn btn-sm btn-outline-danger py-0" data-del-po-line="${idx}"><i class="bi bi-x"></i></button></td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="5" class="text-center text-muted small">Belum ada barang ditambahkan.</td></tr>`;
}

init();
