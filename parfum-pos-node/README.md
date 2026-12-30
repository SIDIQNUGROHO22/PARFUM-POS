# PARFUM POS (Node.js + Express + Prisma + PostgreSQL)

Versi migrasi Node.js/JavaScript dari **SimplyPoS** yang dikhususkan untuk operasional toko parfum (**PARFUM POS**).

* **Repository GitHub**: https://github.com/SIDIQNUGROHO22/PARFUM-POS
* **Buka Langsung di GitHub Codespaces**: https://codespaces.new/SIDIQNUGROHO22/PARFUM-POS

> **Catatan Migrasi**: Proyek ini berjalan terpisah di folder `parfum-pos-node/` dan memetakan 25 tabel PostgreSQL SimplyPoS yang sudah ada tanpa mengubah atau menghapus data lama.

---

## Prasyarat (Lokal)

1. **Node.js** >= 20 LTS & **npm**
2. **PostgreSQL** >= 16 (database development terpisah, mis. `parfum_pos_dev`)

*(Jika tidak bisa menginstal di komputer lokal, gunakan link **GitHub Codespaces** di atas).*

---

## Instalasi & Konfigurasi

1. Masuk ke folder proyek:
   ```bash
   cd parfum-pos-node
   ```

2. Install dependensi (di Codespaces otomatis dijalankan saat container dibuat):
   ```bash
   npm install
   ```

3. Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
   Sesuaikan `DATABASE_URL` (host `db` di Codespaces, atau `localhost` di lokal) dan isi `SESSION_SECRET` (minimal 32 karakter acak) di file `.env`.

4. Generate Prisma Client (tidak mengubah struktur database):
   ```bash
   npm run prisma:generate
   ```

5. (Khusus database development baru yang masih kosong) Isi skema awal dari SQL migrasi:
   ```bash
   for f in ../SimplyPoS-main/src/main/resources/db/migration/V*.sql; do
     PGPASSWORD=parfum_dev_only psql -h db -U parfum_dev -d parfum_pos_dev -f "$f"
   done
   ```

---

## Verifikasi Koneksi PostgreSQL (Read-Only)

Jalankan perintah berikut untuk memastikan Node.js dan Prisma dapat membaca 25 tabel PostgreSQL tanpa memodifikasi data:

```bash
npm run db:check
```

---

## Menjalankan Aplikasi

* Mode development (auto-reload):
  ```bash
  npm run dev
  ```
* Mode production:
  ```bash
  npm start
  ```

Buka di browser:
* **Lokal**: `http://localhost:3000/login` (atau `http://localhost:3000/health` untuk cek status server & DB).
* **GitHub Codespaces**: buka tab **Ports** → klik ikon bola dunia (**Open in Browser**) pada port **`3000`** (`https://<nama-codespace>-3000.app.github.dev/login`).
