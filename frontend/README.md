# SIAKAD Frontend — MA Al Iman Adiwerna

Antarmuka web untuk Sistem Informasi Akademik (SIAKAD) MA Al Iman Adiwerna, dibangun dengan **React** + **Vite** + **Tailwind CSS**.

---

## Tech Stack

- **Framework**: React 18
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **Routing**: React Router DOM v6
- **HTTP Client**: Axios
- **Icons**: Lucide React
- **QR Code**: qrcode.react, html5-qrcode
- **Kalender**: react-big-calendar + date-fns

---

## Cara Menjalankan

### 1. Clone & Install

```bash
git clone <url-repo>
cd frontend
npm install
```

### 2. Konfigurasi `.env`

Buat file `.env` di root folder `frontend/`:

```env
VITE_API_URL=http://localhost:8000/api
```

Sesuaikan URL jika backend berjalan di port atau host berbeda.

### 3. Jalankan Development Server

```bash
npm run dev
```

Buka `http://localhost:5173` di browser.

### 4. Build untuk Production

```bash
npm run build
```

Output tersimpan di folder `dist/`.

---

## Struktur Folder

```
frontend/
├── src/
│   ├── assets/
│   │   └── Logo.png          # Logo sekolah
│   ├── components/
│   │   ├── Modal.jsx
│   │   ├── ProtectedRoute.jsx
│   │   └── SplashScreen.jsx  # Animasi loading saat buka web
│   ├── contexts/
│   │   └── AuthContext.jsx   # State autentikasi global
│   ├── layouts/
│   │   └── MainLayout.jsx    # Layout utama (sidebar + header)
│   ├── pages/
│   │   ├── Login.jsx
│   │   ├── Dashboard.jsx
│   │   ├── Siswa.jsx
│   │   ├── Guru.jsx
│   │   ├── Kelas.jsx
│   │   ├── KelasDetail.jsx
│   │   ├── KelasSaya.jsx
│   │   ├── Mapel.jsx
│   │   ├── TahunAjaran.jsx
│   │   ├── JadwalMengajar.jsx
│   │   ├── JadwalSaya.jsx
│   │   ├── Presensi.jsx
│   │   ├── PresensiDetail.jsx
│   │   ├── PresensiSiswa.jsx
│   │   ├── HistoryPresensi.jsx
│   │   ├── KalenderAkademik.jsx
│   │   ├── Pengaturan.jsx
│   │   └── ScanQR.jsx
│   ├── utils/
│   │   └── api.js            # Axios instance
│   ├── App.jsx               # Router utama
│   ├── main.jsx              # Entry point
│   └── index.css
├── .env                      # Konfigurasi lokal (tidak di-push)
├── .gitignore
├── index.html
├── vite.config.js
├── tailwind.config.js
└── package.json
```

---

## Fitur per Role

### Admin
- Kelola data Siswa, Guru, Kelas, Mata Pelajaran
- Atur Tahun Ajaran & Jadwal Mengajar
- Lihat history presensi semua kelas
- Kalender akademik

### Guru
- Lihat jadwal mengajar
- Buat sesi presensi & tampilkan QR
- Lihat & rekap presensi per sesi
- Kalender akademik

### Siswa
- Lihat jadwal pelajaran
- Scan QR untuk absensi (akses kamera)
- Lihat history kehadiran pribadi

---

## Catatan

- Pastikan backend sudah berjalan sebelum membuka frontend
- Fitur scan QR membutuhkan izin kamera di browser
- Gunakan HTTPS di production agar kamera bisa diakses di HP
