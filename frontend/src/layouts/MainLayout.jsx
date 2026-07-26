import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import {
  LayoutDashboard, BookOpen, Users, GraduationCap, School,
  QrCode, Calendar, Settings, LogOut, ClipboardList, Clock,
  History, ScanLine, Menu, X, CalendarRange,
} from "lucide-react";

const linkClass = ({ isActive }) =>
  `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition ${
    isActive
      ? "bg-emerald-600 text-white"
      : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
  }`;

export default function MainLayout() {
  const { user, logout, isAdmin, isGuru, isSiswa, isWaliKelas } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function handleLogout() {
    logout();
    navigate("/login");
  }

  function closeSidebar() {
    setSidebarOpen(false);
  }

  const SidebarContent = () => (
    <>
      <div className="px-5 py-5 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h1 className="font-bold text-emerald-700 leading-tight">SIAKAD</h1>
          <p className="text-xs text-slate-500">MA Al Iman Adiwerna</p>
        </div>
        {/* Tombol tutup — hanya di mobile */}
        <button
          onClick={closeSidebar}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {(isAdmin || isGuru) && (
          <NavLink to="/dashboard" className={linkClass} onClick={closeSidebar}>
            <LayoutDashboard size={18} /> Dashboard
          </NavLink>
        )}

        {isAdmin && (
          <>
            <p className="px-4 pt-4 pb-1 text-xs font-semibold text-slate-400 uppercase">Data Master</p>
            <NavLink to="/tahun-ajaran" className={linkClass} onClick={closeSidebar}><CalendarRange size={18} /> Tahun Ajaran</NavLink>
            <NavLink to="/mapel" className={linkClass} onClick={closeSidebar}><BookOpen size={18} /> Mata Pelajaran</NavLink>
            <NavLink to="/guru" className={linkClass} onClick={closeSidebar}><Users size={18} /> Data Guru</NavLink>
            <NavLink to="/siswa" className={linkClass} onClick={closeSidebar}><GraduationCap size={18} /> Data Siswa</NavLink>
            <NavLink to="/kelas" className={linkClass} onClick={closeSidebar}><School size={18} /> Data Kelas</NavLink>
            <NavLink to="/jadwal-mengajar" className={linkClass} onClick={closeSidebar}><Clock size={18} /> Jadwal Mengajar</NavLink>
          </>
        )}

        {isGuru && (
          <>
            <p className="px-4 pt-4 pb-1 text-xs font-semibold text-slate-400 uppercase">Akademik</p>
            <NavLink to="/jadwal-saya" className={linkClass} onClick={closeSidebar}><Clock size={18} /> Jadwal Saya</NavLink>
            <NavLink to="/presensi" className={linkClass} onClick={closeSidebar}><QrCode size={18} /> Presensi Siswa</NavLink>
          </>
        )}

        {(isAdmin || isGuru) && (
          <>
            {isAdmin && <p className="px-4 pt-4 pb-1 text-xs font-semibold text-slate-400 uppercase">Akademik</p>}
            <NavLink to="/history-presensi" className={linkClass} onClick={closeSidebar}><History size={18} /> History Presensi</NavLink>
          </>
        )}

        {isWaliKelas && (
          <NavLink to="/kelas-saya" className={linkClass} onClick={closeSidebar}><ClipboardList size={18} /> Kelas Saya</NavLink>
        )}

        {isSiswa && (
          <>
            <p className="px-4 pt-4 pb-1 text-xs font-semibold text-slate-400 uppercase">Presensi</p>
            <NavLink to="/presensi-saya" className={linkClass} onClick={closeSidebar}><ScanLine size={18} /> Absensi Saya</NavLink>
          </>
        )}

        {!isSiswa && (
          <NavLink to="/kalender" className={linkClass} onClick={closeSidebar}><Calendar size={18} /> Kalender Akademik</NavLink>
        )}

        <p className="px-4 pt-4 pb-1 text-xs font-semibold text-slate-400 uppercase">Akun</p>
        <NavLink to="/pengaturan" className={linkClass} onClick={closeSidebar}><Settings size={18} /> Pengaturan Akun</NavLink>
      </nav>

      <div className="p-4 border-t border-slate-200">
        <div className="mb-3">
          <p className="text-sm font-semibold text-slate-800">{user?.nama}</p>
          <p className="text-xs text-slate-500 capitalize">
            {user?.role}{isWaliKelas ? " · Wali Kelas" : ""}
          </p>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
        >
          <LogOut size={16} /> Keluar
        </button>
      </div>
    </>
  );

  return (
    <div className="flex h-screen bg-slate-50">
      {/* ── Overlay mobile ── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 lg:hidden"
          onClick={closeSidebar}
        />
      )}

      {/* ── SIDEBAR desktop: selalu tampil ── */}
      <aside className="hidden lg:flex w-64 flex-shrink-0 bg-white border-r border-slate-200 flex-col">
        <SidebarContent />
      </aside>

      {/* ── SIDEBAR mobile: drawer dari kiri ── */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-white border-r border-slate-200 transition-transform duration-300 lg:hidden ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <SidebarContent />
      </aside>

      {/* ── CONTENT ── */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Topbar mobile: hamburger + nama app */}
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <Menu size={20} />
          </button>
          <span className="font-bold text-emerald-700 text-sm">SIAKAD</span>
          <span className="text-xs text-slate-400 ml-auto">{user?.nama}</span>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="p-4 sm:p-6 max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
