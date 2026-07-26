# SIAKAD Backend — MA Al Iman Adiwerna

REST API untuk Sistem Informasi Akademik (SIAKAD) MA Al Iman Adiwerna, dibangun dengan **Express.js** dan **Prisma ORM**.

---

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **ORM**: Prisma (MySQL)
- **Auth**: JWT (jsonwebtoken)
- **Validasi**: Zod
- **Keamanan**: Helmet, express-rate-limit, bcryptjs
- **Lainnya**: CORS, Morgan, ExcelJS, Nanoid

---

## Cara Menjalankan

### 1. Clone & Install

```bash
git clone <url-repo>
cd backend
npm install
```

### 2. Konfigurasi `.env`

Buat file `.env` di root folder `backend/`:

```env
DATABASE_URL="mysql://root:password@localhost:3306/siakad_alimadiwerna"
JWT_SECRET="isi-dengan-secret-key-panjang-dan-rahasia"
JWT_EXPIRES_IN="8h"
PORT=8000
CORS_ORIGIN="http://localhost:5173"
QR_TOKEN_TTL_SECONDS=20
```

### 3. Setup Database

Pastikan MySQL sudah berjalan, lalu buat database dan jalankan schema dari folder `sql/`:

```bash
# Import schema SQL
mysql -u root -p < ../sql/01_schema.sql
mysql -u root -p < ../sql/02_trigger_seed.sql
```

### 4. Generate Prisma & Seed

```bash
npm run prisma:generate
npm run prisma:seed
```

### 5. Jalankan Server

```bash
# Development (auto-restart)
npm run dev

# Production
npm start
```

Server berjalan di `http://localhost:8000`

---

## Struktur Folder

```
backend/
├── prisma/
│   ├── schema.prisma     # Skema database
│   └── seed.js           # Data awal (admin default)
├── src/
│   ├── config/
│   │   └── prisma.js     # Koneksi Prisma client
│   ├── middleware/
│   │   ├── auth.js       # Middleware JWT
│   │   └── errorHandler.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── master.routes.js
│   │   ├── presensi.routes.js
│   │   └── lainnya.routes.js
│   ├── utils/
│   │   └── serialize.js
│   └── server.js         # Entry point
├── .env                  # Konfigurasi lokal (tidak di-push)
├── .gitignore
└── package.json
```

---

## API Endpoint Utama

| Method | Endpoint | Keterangan |
|--------|----------|------------|
| POST | `/api/auth/login` | Login user |
| GET | `/api/siswa` | Data siswa |
| GET | `/api/guru` | Data guru |
| GET | `/api/kelas` | Data kelas |
| GET | `/api/mapel` | Data mata pelajaran |
| GET | `/api/jadwal-mengajar` | Jadwal mengajar |
| GET | `/api/presensi` | Data presensi |
| POST | `/api/presensi/scan` | Scan QR presensi |
| GET | `/api/sesi-presensi` | Sesi presensi aktif |

---

## Role Pengguna

| Role | Akses |
|------|-------|
| `admin` | Kelola semua data master |
| `guru` | Jadwal, presensi, kelas |
| `siswa` | Lihat jadwal, scan QR absen |

---

## Default Akun Admin (setelah seed)

> Ganti password setelah pertama login!

- **Email**: `admin@siakad.sch.id`
- **Password**: sesuai file `prisma/seed.js`
