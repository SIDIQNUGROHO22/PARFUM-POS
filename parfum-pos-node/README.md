# PARFUM POS (Node.js + Express + Prisma + PostgreSQL)

Versi migrasi Node.js/JavaScript dari **SimplyPoS** yang dikhususkan untuk operasional toko parfum (**PARFUM POS**).

> **Catatan Migrasi**: Proyek ini berjalan terpisah di folder `parfum-pos-node/` dan memetakan 25 tabel PostgreSQL SimplyPoS yang sudah ada tanpa mengubah atau menghapus data lama.

---

## Prasyarat

1. **Node.js** >= 20 LTS & **npm**
2. **PostgreSQL** >= 16 (menggunakan database `simply_pos` yang sudah ada)

---

## Instalasi & Konfigurasi

1. Masuk ke folder proyek:
   ```bash
   cd parfum-pos-node
   ```

2. Install dependensi:
   ```bash
   npm install
   ```

3. Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
   Sesuaikan `DATABASE_URL` dan `SESSION_SECRET` (minimal 32 karakter acak) di file `.env`.

4. Generate Prisma Client (tidak mengubah struktur database):
   ```bash
   npm run prisma:generate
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

Cek status server & database di browser:
`http://localhost:3000/health`
