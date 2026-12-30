export function fmtRp(value) {
  const num = Number(value || 0);
  return "Rp " + num.toLocaleString("id-ID");
}

export function fmtDateTime(iso) {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const el = document.createElement("div");
  const bg = type === "error" ? "text-bg-danger" : type === "warning" ? "text-bg-warning" : "text-bg-dark";
  el.className = `toast align-items-center ${bg} border-0 show mb-2`;
  el.setAttribute("role", "alert");
  el.innerHTML = `
    <div class="d-flex">
      <div class="toast-body">${esc(message)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" aria-label="Tutup"></button>
    </div>
  `;
  el.querySelector(".btn-close").addEventListener("click", () => el.remove());
  container.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

export function buildThermalReceiptHtml(order) {
  const storeName = order.store?.name || "PARFUM POS";
  const storeAddr = order.store?.address || "";
  const storePhone = order.store?.phone || "";
  const lines = (order.items || [])
    .map(
      (it) => `
      <div style="margin-bottom:4px;">
        <div style="font-weight:bold;">${esc(it.item_name)}</div>
        <div style="display:flex;justify-content:space-between;">
          <span>${Number(it.qty)} x ${fmtRp(it.unit_price)}</span>
          <span>${fmtRp(it.total_price)}</span>
        </div>
      </div>`
    )
    .join("");

  return `
    <div style="text-align:center;margin-bottom:8px;">
      <div style="font-weight:bold;font-size:1.15em;">${esc(storeName)}</div>
      ${storeAddr ? `<div>${esc(storeAddr)}</div>` : ""}
      ${storePhone ? `<div>Telp: ${esc(storePhone)}</div>` : ""}
      <div style="border-top:1px dashed #000;margin:6px 0;"></div>
    </div>
    <div style="margin-bottom:6px;">
      <div>No: ${esc(order.order_no)}</div>
      <div>Tgl: ${fmtDateTime(order.order_date)}</div>
      <div>Kasir: ${esc(order.cashier_name || "-")}</div>
      <div>Bayar: ${esc(order.payment_method)}</div>
    </div>
    <div style="border-top:1px dashed #000;margin:6px 0;"></div>
    ${lines}
    <div style="border-top:1px dashed #000;margin:6px 0;"></div>
    <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span>${fmtRp(order.subtotal)}</span></div>
    <div style="display:flex;justify-content:space-between;"><span>Diskon</span><span>-${fmtRp(order.discount_amount)}</span></div>
    <div style="display:flex;justify-content:space-between;font-weight:bold;font-size:1.1em;margin-top:2px;">
      <span>TOTAL</span><span>${fmtRp(order.total_amount)}</span>
    </div>
    <div style="display:flex;justify-content:space-between;"><span>Dibayar</span><span>${fmtRp(order.paid_amount)}</span></div>
    <div style="display:flex;justify-content:space-between;"><span>Kembali</span><span>${fmtRp(order.change_amount)}</span></div>
    <div style="border-top:1px dashed #000;margin:8px 0;"></div>
    <div style="text-align:center;">Terima kasih atas kunjungan Anda!<br>PARFUM POS</div>
  `;
}

export function printThermalReceipt(order, paperSize = "58mm") {
  const area = document.getElementById("thermalPrintArea");
  if (!area) return;
  area.className = paperSize === "80mm" ? "paper-80mm" : "paper-58mm";
  area.innerHTML = buildThermalReceiptHtml(order);
  window.print();
}

export function exportRowsToExcel(filename, sheetName, rows) {
  if (!window.XLSX) {
    showToast("Library Excel sedang dimuat, coba sesaat lagi.", "warning");
    return;
  }
  const ws = window.XLSX.utils.json_to_sheet(rows);
  const wb = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  window.XLSX.writeFile(wb, `${filename}.xlsx`);
}
