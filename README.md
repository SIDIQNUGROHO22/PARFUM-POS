# PARFUM POS

Aplikasi Point of Sale (POS) & manajemen inventaris toko parfum berbasis **HTML, CSS, Vanilla JavaScript (ES Modules), Bootstrap 5** dan **Supabase** (Authentication, PostgreSQL Database, RLS, & Storage — **100% gratis tanpa server lokal/Node.js/Java**), mirip dengan arsitektur **INSTA-LITE**.

* **Website Live (GitHub Pages)**: https://sidiqnugroho22.github.io/PARFUM-POS/
* **Repository GitHub**: https://github.com/SIDIQNUGROHO22/PARFUM-POS
* **Alternatif Codespaces (Node.js)**: https://codespaces.new/SIDIQNUGROHO22/PARFUM-POS

---

## Fitur Utama PARFUM POS

* **Dashboard Real-time**: Total penjualan hari ini, jumlah transaksi, estimasi keuntungan hari ini & bulan ini, total produk aktif, peringatan stok minimum, grafik penjualan harian/bulanan, dan produk terlaris.
* **Kasir (POS)**: Pencarian nama/merek/SKU, scan barcode kamera (`html5-qrcode`) & scanner USB, keranjang belanja, diskon nota, pembayaran **Tunai / Transfer / QRIS**, hitung kembalian otomatis, riwayat transaksi + void, dan **cetak struk thermal 58mm & 80mm**.
* **Manajemen Produk Parfum**: SKU, barcode, merek, kategori, jenis (`EDP`, `EDT`, `Extrait`, `EDC`, `Body Mist`), tipe (`ORIGINAL` / `REFILL`), variasi ukuran (`10 ml`, `15 ml`, `30 ml`, `50 ml`, `100 ml`, atau custom), harga modal & jual, stok, upload foto ke Supabase Storage, dan status aktif/nonaktif.
* **Stok & Pembelian Supplier**: Pencatatan pembelian supplier (otomatis menambah stok), riwayat keluar-masuk stok (`item_ledgers`), serta penyesuaian stok (opname/rusak).
* **Laporan & Ekspor**: Laporan penjualan & laba, produk terlaris, persediaan stok, pembelian, ekspor **Excel (`.xlsx`)** dan **PDF**.
* **Multi-Cabang & RBAC**: Role `SUPER_ADMIN`, `OWNER`, `ADMIN`, dan `KASIR` yang diamankan dengan PostgreSQL **Row Level Security (RLS)** dan fungsi transaksi atomik (mencegah stok negatif).

---

## Cara Membuka & Menjalankan (Sangat Mudah — Tanpa Install Apa Pun!)

### 1. Aktifkan Supabase (Gratis, ~2 Menit)
1. Buat project gratis di **https://supabase.com**.
2. Buka menu **SQL Editor** → salin seluruh isi file [backend/supabase_schema.sql](backend/supabase_schema.sql) → klik **Run**.
3. Buka **Project Settings → API**, salin **Project URL** dan **anon / publishable key**.
4. *(Opsional agar langsung bisa login tanpa verifikasi email)*: di **Authentication → Providers → Email**, matikan **Confirm email**.

### 2. Aktifkan GitHub Pages (Sekali Saja)
1. Buka **https://github.com/SIDIQNUGROHO22/PARFUM-POS/settings/pages**.
2. Pada bagian **Build and deployment → Source**, pilih **Deploy from a branch**.
3. Pilih branch **`main`** dan folder **`/ (root)`**, lalu klik **Save**.
4. Tunggu ±1 menit, lalu buka di Chrome:
   **https://sidiqnugroho22.github.io/PARFUM-POS/**

### 3. Hubungkan Supabase & Daftar Akun Pertama
* Anda dapat menempelkan URL & Anon Key langsung di [backend/supabaseClient.js](backend/supabaseClient.js) lalu push ke GitHub, **atau** langsung memasukkannya melalui tombol **Pengaturan Koneksi Supabase** di halaman login.
* Klik tab **Daftar Akun** untuk membuat akun pertama (**akun pertama otomatis menjadi `SUPER_ADMIN`**).

---

## Menjalankan di Laptop Lokal (Opsional)
* Menggunakan ekstensi **Live Server** di VS Code: buka `index.html` lalu klik **Go Live** (jangan dibuka langsung via `file://` karena memakai ES Modules).

---

## Folder Proyek Lainnya (Referensi / Backup)
* `SimplyPoS-main/` — Proyek sumber SimplyPoS versi Java Spring Boot.
* `parfum-pos-node/` — Versi Express.js + Prisma untuk dijalankan di Node.js / GitHub Codespaces.
