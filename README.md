# SIAKAD — MA Al Iman Adiwerna

Sistem Informasi Akademik untuk MA Al Iman Adiwerna, Kab. Tegal.
Mencakup pengelolaan data siswa, guru, kelas, jadwal, dan presensi berbasis QR Code.

---

## Struktur Project

```
siakad/
├── backend/      # REST API — Express.js + Prisma + MySQL
├── frontend/     # Web App — React + Vite + Tailwind CSS
├── .gitignore
└── README.md
```

---

## Cara Menjalankan

### Prasyarat
- Node.js >= 18
- MySQL >= 8
- npm

### 1. Setup Database

Buat database MySQL bernama `siakad_alimadiwerna` dan jalankan schema secara manual sesuai instruksi dari pengelola project.

### 2. Backend

```bash
cd backend
npm install
# Buat file .env (lihat backend/README.md)
npm run prisma:generate
npm run prisma:seed
npm run dev
```

Backend berjalan di `http://localhost:8000`

### 3. Frontend

```bash
cd frontend
npm install
# Buat file .env berisi: VITE_API_URL=http://localhost:8000/api
npm run dev
```

Frontend berjalan di `http://localhost:5173`

---

## Fitur Utama

- **Admin** — Kelola siswa, guru, kelas, mapel, jadwal, tahun ajaran
- **Guru** — Buat sesi presensi, tampilkan QR, rekap kehadiran
- **Siswa** — Scan QR untuk absen, lihat history kehadiran
- **Kalender Akademik** — Jadwal kegiatan sekolah
- **Splash Screen** — Animasi pembuka dengan logo sekolah

---

## Tech Stack

| Bagian | Teknologi |
|--------|-----------|
| Backend | Node.js, Express.js, Prisma ORM |
| Database | MySQL |
| Frontend | React 18, Vite, Tailwind CSS |
| Auth | JWT |
| QR Code | html5-qrcode, qrcode.react |

---

Lihat README masing-masing folder untuk detail lebih lanjut:
- [backend/README.md](./backend/README.md)
- [frontend/README.md](./frontend/README.md)
