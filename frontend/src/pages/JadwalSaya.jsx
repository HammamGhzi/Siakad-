import { useEffect, useState } from "react";
import api from "../utils/api";
import { CalendarDays, Clock, BookOpen, School } from "lucide-react";

const HARI_ORDER = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const HARI_COLOR = {
  Senin:  "bg-blue-50 text-blue-700 border-blue-200",
  Selasa: "bg-violet-50 text-violet-700 border-violet-200",
  Rabu:   "bg-emerald-50 text-emerald-700 border-emerald-200",
  Kamis:  "bg-amber-50 text-amber-700 border-amber-200",
  Jumat:  "bg-rose-50 text-rose-700 border-rose-200",
  Sabtu:  "bg-slate-50 text-slate-600 border-slate-200",
};

function formatJam(jam) {
  if (!jam) return "-";
  // Prisma mengembalikan kolom TIME sebagai objek Date dengan tanggal 1970
  // Ambil bagian HH:MM dari toISOString() atau dari string langsung
  if (jam instanceof Date || (typeof jam === "string" && jam.includes("T"))) {
    return new Date(jam).toISOString().slice(11, 16);
  }
  // Format "HH:MM:SS" atau "HH:MM"
  return String(jam).slice(0, 5);
}

export default function JadwalSaya() {
  const [jadwalList, setJadwalList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchJadwal() {
      try {
        const res = await api.get("/guru-mapel/saya");
        setJadwalList(res.data.data ?? res.data);
      } finally {
        setLoading(false);
      }
    }
    fetchJadwal();
  }, []);

  // Kelompokkan per hari, jadwal tanpa hari dimasukkan ke "Lainnya"
  const grouped = {};
  HARI_ORDER.forEach((h) => {
    const items = jadwalList.filter((j) => j.hari === h);
    if (items.length > 0) grouped[h] = items;
  });
  const tanpaHari = jadwalList.filter((j) => !j.hari);

  const totalJadwal = jadwalList.length;

  if (loading) {
    return <p className="text-slate-400 text-center py-10">Memuat...</p>;
  }

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-xl font-bold text-slate-800">Jadwal Saya</h1>
        <p className="text-sm text-slate-500">
          Daftar seluruh jadwal mengajar yang Anda ampu.
        </p>
      </div>

      {totalJadwal === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-slate-200">
          <CalendarDays size={40} className="mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500 font-medium">Belum ada jadwal mengajar.</p>
          <p className="text-xs text-slate-400 mt-1">
            Hubungi admin untuk mengatur jadwal Anda.
          </p>
        </div>
      ) : (
        <>
          {/* Ringkasan */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <p className="text-xs text-slate-400 mb-1">Total Jadwal</p>
              <p className="text-2xl font-bold text-slate-800">{totalJadwal}</p>
              <p className="text-xs text-slate-400">mata pelajaran</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <p className="text-xs text-slate-400 mb-1">Hari Mengajar</p>
              <p className="text-2xl font-bold text-slate-800">{Object.keys(grouped).length}</p>
              <p className="text-xs text-slate-400">hari per minggu</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <p className="text-xs text-slate-400 mb-1">Kelas Diampu</p>
              <p className="text-2xl font-bold text-slate-800">
                {new Set(jadwalList.map((j) => j.kelas_id ?? j.kelasId).filter(Boolean)).size}
              </p>
              <p className="text-xs text-slate-400">kelas berbeda</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <p className="text-xs text-slate-400 mb-1">Mapel Diampu</p>
              <p className="text-2xl font-bold text-slate-800">
                {new Set(jadwalList.map((j) => j.mapel_id ?? j.mapelId).filter(Boolean)).size}
              </p>
              <p className="text-xs text-slate-400">mata pelajaran</p>
            </div>
          </div>

          {/* Jadwal per hari */}
          <div className="space-y-6">
            {HARI_ORDER.map((hari) => {
              const items = grouped[hari];
              if (!items) return null;
              return (
                <div key={hari}>
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${HARI_COLOR[hari]}`}>
                      {hari}
                    </span>
                    <span className="text-xs text-slate-400">{items.length} jadwal</span>
                  </div>
                  <div className="grid gap-3">
                    {items.map((j) => (
                      <JadwalCard key={j.id} jadwal={j} />
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Jadwal tanpa hari */}
            {tanpaHari.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 text-xs font-semibold text-slate-500">
                    Hari Belum Ditentukan
                  </span>
                </div>
                <div className="grid gap-3">
                  {tanpaHari.map((j) => (
                    <JadwalCard key={j.id} jadwal={j} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function JadwalCard({ jadwal: j }) {
  const namaMapel = j.mapel?.nama_mapel ?? j.mapel?.namaMapel ?? "-";
  const kodeMapel = j.mapel?.kode_mapel ?? j.mapel?.kodeMapel ?? "";
  const kelompok  = j.mapel?.kelompok ?? "";
  const namaKelas = j.kelas?.nama_kelas ?? j.kelas?.namaKelas ?? "-";
  const tingkat   = j.kelas?.tingkat ?? "";
  const jurusan   = j.kelas?.jurusan ?? "";
  const tahunAjaran = j.tahun_ajaran ?? j.tahunAjaran;
  const jamMulai  = j.jam_mulai ?? j.jamMulai;
  const jamSelesai = j.jam_selesai ?? j.jamSelesai;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 hover:shadow-sm transition">
      {/* Jam */}
      <div className="flex-shrink-0 w-full sm:w-20 rounded-lg bg-emerald-50 border border-emerald-100 flex flex-row sm:flex-col items-center justify-center gap-2 sm:gap-0 py-2 sm:py-3 px-3 sm:px-0">
        <div className="text-center">
          <p className="text-sm font-bold text-emerald-700">{formatJam(jamMulai)}</p>
          <p className="text-[10px] text-emerald-400">mulai</p>
        </div>
        <div className="text-emerald-300 text-xs hidden sm:block">↓</div>
        <div className="text-emerald-300 text-xs sm:hidden">–</div>
        <div className="text-center">
          <p className="text-sm font-bold text-emerald-700">{formatJam(jamSelesai)}</p>
          <p className="text-[10px] text-emerald-400">selesai</p>
        </div>
      </div>

      {/* Info Mapel */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-2 mb-1">
          <BookOpen size={15} className="text-emerald-500 mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-semibold text-slate-800 leading-tight">{namaMapel}</p>
            <div className="flex flex-wrap gap-1 mt-1">
              {kodeMapel && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-mono text-slate-500">
                  {kodeMapel}
                </span>
              )}
              {kelompok && (
                <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] text-blue-600">
                  {kelompok}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Info Kelas */}
      <div className="flex-shrink-0 sm:text-right">
        <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-1">
          <div className="flex items-center gap-1">
            <School size={13} className="text-slate-400" />
            <p className="text-sm font-semibold text-slate-700">{namaKelas}</p>
          </div>
          {(tingkat || jurusan) && (
            <p className="text-xs text-slate-400">
              {tingkat}{jurusan ? ` · ${jurusan}` : ""}
            </p>
          )}
          {tahunAjaran && (
            <p className="text-xs text-slate-400">
              {tahunAjaran.nama} {tahunAjaran.semester}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
