import { useState, useCallback } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import MainLayout from "./layouts/MainLayout";
import SplashScreen from "./components/SplashScreen";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import TahunAjaran from "./pages/TahunAjaran";
import Mapel from "./pages/Mapel";
import Guru from "./pages/Guru";
import Siswa from "./pages/Siswa";
import Kelas from "./pages/Kelas";
import JadwalMengajar from "./pages/JadwalMengajar";
import JadwalSaya from "./pages/JadwalSaya";
import Presensi from "./pages/Presensi";
import PresensiDetail from "./pages/PresensiDetail";
import PresensiSiswa from "./pages/PresensiSiswa";
import HistoryPresensi from "./pages/HistoryPresensi";
import KelasSaya from "./pages/KelasSaya";
import KelasDetail from "./pages/KelasDetail";
import KalenderAkademik from "./pages/KalenderAkademik";
import Pengaturan from "./pages/Pengaturan";

export default function App() {
  const [splashDone, setSplashDone] = useState(false);
  const handleSplashDone = useCallback(() => setSplashDone(true), []);

  return (
    <>
      {!splashDone && <SplashScreen onDone={handleSplashDone} />}
      <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />

            {/* Data master - khusus admin */}
            <Route
              path="/tahun-ajaran"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <TahunAjaran />
                </ProtectedRoute>
              }
            />
            <Route
              path="/mapel"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <Mapel />
                </ProtectedRoute>
              }
            />
            <Route
              path="/guru"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <Guru />
                </ProtectedRoute>
              }
            />
            <Route
              path="/siswa"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <Siswa />
                </ProtectedRoute>
              }
            />
            <Route
              path="/kelas"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <Kelas />
                </ProtectedRoute>
              }
            />
            <Route
              path="/kelas/:id"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <KelasDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/jadwal-mengajar"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <JadwalMengajar />
                </ProtectedRoute>
              }
            />

            {/* Jadwal Saya - khusus guru */}
            <Route
              path="/jadwal-saya"
              element={
                <ProtectedRoute roles={["guru"]}>
                  <JadwalSaya />
                </ProtectedRoute>
              }
            />

            {/* Presensi - khusus guru */}
            <Route
              path="/presensi"
              element={
                <ProtectedRoute roles={["guru"]}>
                  <Presensi />
                </ProtectedRoute>
              }
            />
            <Route
              path="/presensi/:id"
              element={
                <ProtectedRoute roles={["guru"]}>
                  <PresensiDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/history-presensi"
              element={
                <ProtectedRoute roles={["admin", "guru"]}>
                  <HistoryPresensi />
                </ProtectedRoute>
              }
            />

            {/* Presensi Saya - khusus siswa */}
            <Route
              path="/presensi-saya"
              element={
                <ProtectedRoute roles={["siswa"]}>
                  <PresensiSiswa />
                </ProtectedRoute>
              }
            />

            {/* Kelas Saya - khusus guru yang berstatus wali kelas */}
            <Route
              path="/kelas-saya"
              element={
                <ProtectedRoute roles={["guru"]}>
                  <KelasSaya />
                </ProtectedRoute>
              }
            />

            {/* Kalender - admin & guru, hak edit dibedakan di dalam komponen */}
            <Route path="/kalender" element={<KalenderAkademik />} />

            {/* Pengaturan akun - semua role */}
            <Route path="/pengaturan" element={<Pengaturan />} />
          </Route>

          {/* Redirect default: siswa ke /presensi-saya, lainnya ke /dashboard */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
    </>
  );
}
