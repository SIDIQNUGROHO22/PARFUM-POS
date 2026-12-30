# PARFUM POS

Sistem Point of Sale (POS) & Inventaris untuk bisnis toko parfum — migrasi dari **SimplyPoS (Java Spring Boot)** ke **Node.js + Express.js + Prisma + PostgreSQL**.

## Link Cepat (GitHub & Codespaces)

* **Repository GitHub**: https://github.com/SIDIQNUGROHO22/PARFUM-POS
* **Buka Langsung di GitHub Codespaces**: https://codespaces.new/SIDIQNUGROHO22/PARFUM-POS

---

## Struktur Proyek

* `parfum-pos-node/` — Aplikasi **PARFUM POS** versi baru (Node.js, Express.js, Prisma, EJS, Bootstrap 5).
* `SimplyPoS-main/` — Proyek referensi **SimplyPoS** versi awal (Java Spring Boot).
* `.devcontainer/` — Konfigurasi otomatis **GitHub Codespaces** (Node.js 20 + PostgreSQL Dev `parfum_pos_dev`).

---

## Cara Membuka & Menjalankan di Browser (via GitHub Codespaces)

1. Klik link **[Buka Langsung di GitHub Codespaces](https://codespaces.new/SIDIQNUGROHO22/PARFUM-POS)** (atau buka repo → tombol **`<> Code`** → tab **Codespaces** → **`Create codespace on main`**).
2. Tunggu sampai terminal VS Code di browser siap (`npm install` & `prisma generate` berjalan otomatis).
3. Jalankan perintah berikut di terminal Codespaces:
   ```bash
   cd parfum-pos-node
   cp .env.example .env
   ```
   Buka file `.env` dan isi `SESSION_SECRET` dengan minimal 32 karakter acak.
4. Isi skema tabel awal ke database development `parfum_pos_dev`:
   ```bash
   for f in ../SimplyPoS-main/src/main/resources/db/migration/V*.sql; do
     PGPASSWORD=parfum_dev_only psql -h db -U parfum_dev -d parfum_pos_dev -f "$f"
   done
   ```
5. Cek koneksi database & jalankan server:
   ```bash
   npm run db:check
   npm run dev
   ```
6. Buka tab **Ports** di panel bawah terminal → pada port **`3000`** klik ikon **bola dunia (Open in Browser)** untuk membuka aplikasi di Chrome (`/login` & `/dashboard`).

Lihat detail lengkap di [parfum-pos-node/README.md](parfum-pos-node/README.md).
