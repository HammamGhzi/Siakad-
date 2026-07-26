import { useEffect, useState } from "react";
import api from "../utils/api";
import { useAuth } from "../contexts/AuthContext";
import { Users, GraduationCap, School, BookOpen, CalendarCheck, ClipboardList, QrCode } from "lucide-react";

const CARD_STYLE = "rounded-xl border border-slate-200 bg-white p-5";

const KATEGORI_COLOR = {
  Libur:    "bg-red-50 text-red-600",
  Ujian:    "bg-amber-50 text-amber-600",
  Kegiatan: "bg-emerald-50 text-emerald-600",
  Rapat:    "bg-blue-50 text-blue-600",
  Lainnya:  "bg-slate-100 text-slate-600",
};

export default function Dashboard() {
  const { user, isAdmin, isGuru } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/dashboard/statistik")
      .then((res) => setStats(res.data))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">
          Selamat datang, {user?.nama}
        </h1>
        <p className="text-sm text-slate-500 capitalize">
          {user?.role}{isGuru && stats?.kelasWali ? ` · Wali Kelas ${stats.kelasWali}` : ""}
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className={`${CARD_STYLE} animate-pulse`}>
              <div className="h-4 w-16 bg-slate-200 rounded mb-3" />
              <div className="h-7 w-10 bg-slate-200 rounded mb-2" />
              <div className="h-3 w-20 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* ===== ADMIN ===== */}
          {isAdmin && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <StatCard
                icon={<GraduationCap size={18} />}
                label="Siswa Aktif"
                value={stats?.totalSiswa ?? "-"}
                color="text-emerald-600"
              />
              <StatCard
                icon={<Users size={18} />}
                label="Total Guru"
                value={stats?.totalGuru ?? "-"}
                color="text-blue-600"
              />
              <StatCard
                icon={<School size={18} />}
                label="Total Kelas"
                value={stats?.totalKelas ?? "-"}
                color="text-violet-600"
              />
              <StatCard
                icon={<BookOpen size={18} />}
                label="Total Mapel"
                value={stats?.totalMapel ?? "-"}
                color="text-amber-600"
              />
            </div>
          )}

          {/* Sesi hari ini - admin */}
          {isAdmin && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className={CARD_STYLE}>
                <div className="flex items-center gap-2 text-emerald-600 mb-2">
                  <QrCode size={18} />
                  <span className="text-sm font-medium text-slate-600">Sesi Presensi Hari Ini</span>
                </div>
                <p className="text-3xl font-bold text-slate-800">{stats?.sesiHariIni ?? 0}</p>
                <p className="text-xs text-slate-400 mt-1">sesi berlangsung hari ini</p>
              </div>
            </div>
          )}

          {/* ===== GURU ===== */}
          {isGuru && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <StatCard
                icon={<QrCode size={18} />}
                label="Sesi Hari Ini"
                value={stats?.sesiHariIni ?? 0}
                color="text-emerald-600"
              />
              <StatCard
                icon={<ClipboardList size={18} />}
                label="Total Sesi Dibuat"
                value={stats?.totalSesi ?? 0}
                color="text-blue-600"
              />
              <StatCard
                icon={<School size={18} />}
                label="Kelas Diampu"
                value={stats?.kelasDiampu ?? 0}
                color="text-violet-600"
              />
              <StatCard
                icon={<GraduationCap size={18} />}
                label="Siswa Diampu"
                value={stats?.totalSiswaDiampu ?? 0}
                color="text-amber-600"
              />
            </div>
          )}

          {/* Agenda terdekat - admin */}
          {isAdmin && stats?.agendaTerdekat?.length > 0 && (
            <div className={CARD_STYLE}>
              <h2 className="font-semibold text-slate-800 mb-3">Agenda Terdekat</h2>
              <ul className="divide-y divide-slate-100">
                {stats.agendaTerdekat.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${KATEGORI_COLOR[a.kategori] ?? KATEGORI_COLOR.Lainnya}`}>
                        {a.kategori}
                      </span>
                      <span className="text-slate-700">{a.judul}</span>
                    </div>
                    <span className="text-slate-400 text-xs">
                      {a.tanggalMulai
                        ? new Date(a.tanggalMulai).toLocaleDateString("id-ID", {
                            day: "numeric", month: "short", year: "numeric",
                          })
                        : "-"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {isAdmin && (!stats?.agendaTerdekat || stats.agendaTerdekat.length === 0) && (
            <div className={`${CARD_STYLE} text-center py-8`}>
              <CalendarCheck size={32} className="mx-auto text-slate-300 mb-2" />
              <p className="text-sm text-slate-400">Tidak ada agenda terdekat.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, color = "text-emerald-600" }) {
  return (
    <div className={CARD_STYLE}>
      <div className={`flex items-center gap-2 mb-2 ${color}`}>{icon}</div>
      <p className="text-2xl font-bold text-slate-800">{value}</p>
      <p className="text-xs text-slate-500 mt-0.5">{label}</p>
    </div>
  );
}
