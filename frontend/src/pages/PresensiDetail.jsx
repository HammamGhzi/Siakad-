import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import api from "../utils/api";
import { ArrowLeft, RefreshCw, Lock, Unlock } from "lucide-react";

const STATUS_OPTIONS = ["Hadir", "Sakit", "Izin", "Alpa"];
const STATUS_COLOR = {
  Hadir: "bg-emerald-50 text-emerald-700",
  Sakit: "bg-amber-50 text-amber-700",
  Izin:  "bg-blue-50 text-blue-700",
  Alpa:  "bg-red-50 text-red-700",
};
const STATUS_BAR = {
  Hadir: "bg-emerald-500",
  Sakit: "bg-amber-400",
  Izin:  "bg-blue-400",
  Alpa:  "bg-red-400",
};
const STATUS_TEXT = {
  Hadir: "text-emerald-700",
  Sakit: "text-amber-600",
  Izin:  "text-blue-600",
  Alpa:  "text-red-600",
};

export default function PresensiDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [sesi, setSesi] = useState(null);
  const [presensi, setPresensi] = useState([]);
  const [qrValue, setQrValue] = useState(null);
  const [qrExpiredAt, setQrExpiredAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(false);
  const refreshingRef = useRef(false);

  const fetchSesi = useCallback(async () => {
    const res = await api.get(`/sesi-presensi/${id}`);
    setSesi(res.data.data ?? res.data);
  }, [id]);

  const fetchPresensi = useCallback(async () => {
    const res = await api.get(`/sesi-presensi/${id}/presensi`);
    setPresensi(res.data.data ?? res.data);
  }, [id]);

  async function loadAll() {
    setLoading(true);
    try {
      await Promise.all([fetchSesi(), fetchPresensi()]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Poll presensi tiap 5 detik saat sesi dibuka
  useEffect(() => {
    const statusSesi = sesi?.status_sesi ?? sesi?.statusSesi;
    if (statusSesi !== "dibuka") return;
    const interval = setInterval(fetchPresensi, 5000);
    return () => clearInterval(interval);
  }, [sesi, fetchPresensi]);

  const handleRefreshQR = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    try {
      const res = await api.post(`/sesi-presensi/${id}/refresh-qr`);
      const token = res.data.token ?? res.data.data?.token;
      const expiredAt = res.data.expired_at ?? res.data.data?.expired_at;
      setQrValue(JSON.stringify({ sesi_id: id, token }));
      setQrExpiredAt(expiredAt);
    } catch { /* silent */ } finally {
      refreshingRef.current = false;
    }
  }, [id]);

  // Auto-refresh QR tiap 9 detik
  useEffect(() => {
    const statusSesi = sesi?.status_sesi ?? sesi?.statusSesi;
    if (statusSesi !== "dibuka" || !qrValue) return;
    const interval = setInterval(handleRefreshQR, 9000);
    return () => clearInterval(interval);
  }, [sesi, qrValue, handleRefreshQR]);

  async function handleBukaQR() {
    const res = await api.post(`/sesi-presensi/${id}/buka-qr`);
    const token = res.data.token ?? res.data.data?.token;
    const expiredAt = res.data.expired_at ?? res.data.data?.expired_at;
    setQrValue(JSON.stringify({ sesi_id: id, token }));
    setQrExpiredAt(expiredAt);
    fetchSesi();
  }

  async function handleTutupSesi() {
    if (!confirm("Tutup sesi ini? Siswa yang belum tercatat akan otomatis ditandai Alpa.")) return;
    setClosing(true);
    try {
      await api.post(`/sesi-presensi/${id}/tutup`);
      setQrValue(null);
      await loadAll();
    } finally {
      setClosing(false);
    }
  }

  async function handleUbahStatus(siswaId, status) {
    if (!status) return;
    try {
      await api.put(`/sesi-presensi/${id}/presensi/${siswaId}`, {
        status,
        metode: "Manual",
      });
      fetchPresensi();
    } catch (err) {
      alert(err.response?.data?.message || "Gagal mengubah status.");
    }
  }

  if (loading || !sesi) {
    return <p className="text-slate-400 text-center py-10">Memuat...</p>;
  }

  const statusSesi = sesi.status_sesi ?? sesi.statusSesi;
  const guruMapel  = sesi.guru_mapel ?? sesi.guruMapel;
  const namaKelas  = guruMapel?.kelas?.nama_kelas ?? guruMapel?.kelas?.namaKelas;
  const namaMapel  = guruMapel?.mapel?.nama_mapel ?? guruMapel?.mapel?.namaMapel;
  const tanggalSesi = sesi.tanggal
    ? new Date(sesi.tanggal).toLocaleDateString("id-ID", {
        weekday: "long", year: "numeric", month: "long", day: "numeric",
      })
    : "-";

  // Hitung rekap untuk grafik
  const total = presensi.length;
  const rekap = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0, "-": 0 };
  presensi.forEach((p) => {
    if (p.status && rekap[p.status] !== undefined) rekap[p.status]++;
    else rekap["-"]++;
  });
  const sudahAbsen = rekap.Hadir + rekap.Sakit + rekap.Izin + rekap.Alpa;
  const pctHadir = total > 0 ? Math.round((rekap.Hadir / total) * 100) : 0;

  return (
    <div>
      <button
        onClick={() => navigate("/presensi")}
        className="mb-4 flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft size={15} /> Kembali ke daftar sesi
      </button>

      {/* Header */}
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800">{sesi.materi}</h1>
          <p className="text-sm text-slate-500">
            {namaKelas} · {namaMapel} · {tanggalSesi}
          </p>
          {sesi.sub_materi && (
            <p className="text-sm text-slate-400">Sub materi: {sesi.sub_materi}</p>
          )}
        </div>
        <div className="flex-shrink-0">
          {statusSesi !== "ditutup" ? (
            <button
              onClick={handleTutupSesi}
              disabled={closing}
              className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
            >
              <Lock size={15} /> {closing ? "Menutup..." : "Tutup Sesi"}
            </button>
          ) : (
            <span className="rounded-lg bg-slate-100 px-4 py-2 text-sm text-slate-500">
              Sesi sudah ditutup
            </span>
          )}
        </div>
      </div>

      {/* Grafik Rekap Kehadiran */}
      {total > 0 && (
        <div className="mb-5 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-700">Rekap Kehadiran</h3>
            <span className="text-xs text-slate-400">{sudahAbsen} / {total} siswa tercatat</span>
          </div>

          {/* Progress bar kehadiran */}
          <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100 mb-3">
            {STATUS_OPTIONS.map((s) => {
              const pct = total > 0 ? (rekap[s] / total) * 100 : 0;
              if (pct === 0) return null;
              return (
                <div
                  key={s}
                  className={`h-full transition-all ${STATUS_BAR[s]}`}
                  style={{ width: `${pct}%` }}
                  title={`${s}: ${rekap[s]} siswa (${Math.round(pct)}%)`}
                />
              );
            })}
            {/* Sisa yang belum absen */}
            {rekap["-"] > 0 && (
              <div
                className="h-full bg-slate-200"
                style={{ width: `${(rekap["-"] / total) * 100}%` }}
                title={`Belum absen: ${rekap["-"]} siswa`}
              />
            )}
          </div>

          {/* Legend dengan angka & persen */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {STATUS_OPTIONS.map((s) => {
              const pct = total > 0 ? Math.round((rekap[s] / total) * 100) : 0;
              return (
                <div key={s} className={`rounded-lg border px-3 py-2 ${STATUS_COLOR[s]} border-current border-opacity-20`}>
                  <p className={`text-xs font-medium ${STATUS_TEXT[s]}`}>{s}</p>
                  <p className={`text-xl font-bold ${STATUS_TEXT[s]}`}>{rekap[s]}</p>
                  <p className={`text-xs ${STATUS_TEXT[s]} opacity-70`}>{pct}% dari total</p>
                </div>
              );
            })}
          </div>

          {rekap["-"] > 0 && (
            <p className="mt-2 text-xs text-slate-400">
              {rekap["-"]} siswa belum tercatat (akan menjadi Alpa saat sesi ditutup)
            </p>
          )}

          {/* Persentase kehadiran besar */}
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500">Tingkat kehadiran</span>
            <span className={`text-lg font-bold ${pctHadir >= 75 ? "text-emerald-600" : pctHadir >= 50 ? "text-amber-500" : "text-red-500"}`}>
              {pctHadir}%
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Panel QR */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 h-fit">
          <h3 className="font-semibold text-slate-800 mb-3">QR Presensi</h3>

          {statusSesi === "ditutup" ? (
            <p className="text-sm text-slate-400">Sesi telah ditutup.</p>
          ) : qrValue ? (
            <div className="text-center">
              <div className="inline-block rounded-lg border border-slate-200 p-3">
                <QRCodeSVG value={qrValue} size={180} />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Berlaku hingga{" "}
                {qrExpiredAt && new Date(qrExpiredAt).toLocaleTimeString("id-ID")}
              </p>
              <button
                onClick={handleRefreshQR}
                className="mt-3 flex items-center gap-2 mx-auto rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200"
              >
                <RefreshCw size={13} /> Perbarui Sekarang
              </button>
            </div>
          ) : (
            <button
              onClick={handleBukaQR}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <Unlock size={15} /> Buka Sesi & Tampilkan QR
            </button>
          )}

          {/* Rekap ringkas di bawah QR */}
          {total > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
              <p className="text-xs font-semibold text-slate-500 uppercase">Rekap</p>
              {STATUS_OPTIONS.map((s) => {
                const pct = total > 0 ? Math.round((rekap[s] / total) * 100) : 0;
                return (
                  <div key={s} className="flex items-center gap-2">
                    <span className={`w-14 text-xs font-medium ${STATUS_TEXT[s]}`}>{s}</span>
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${STATUS_BAR[s]}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs text-slate-500 w-6 text-right">{rekap[s]}</span>
                  </div>
                );
              })}
              <p className="text-xs text-slate-400 pt-1">
                {sudahAbsen}/{total} tercatat · {pctHadir}% hadir
              </p>
            </div>
          )}
        </div>

        {/* Daftar Kehadiran — selalu tampil, bisa manual input */}
        <div className="lg:col-span-2 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-800">Daftar Kehadiran</h3>
            <span className="text-xs text-slate-400">{total} siswa</span>
          </div>

          {presensi.length === 0 ? (
            <p className="px-4 py-8 text-center text-slate-400 text-sm">
              Belum ada data siswa di kelas ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
              {presensi.map((row, idx) => {
                const siswaId    = row.siswa_id ?? row.siswaId;
                const nis        = row.siswa?.nis;
                const nama       = row.siswa?.nama;
                const status     = row.status;
                const waktuAbsen = row.waktu_absen ?? row.waktuAbsen;
                const metode     = row.metode;
                const sudahHadir = status === "Hadir";

                return (
                  <div
                    key={siswaId}
                    className={`flex items-center gap-3 px-4 py-3 ${
                      sudahHadir ? "bg-emerald-50/40" : "hover:bg-slate-50"
                    }`}
                  >
                    {/* Nomor */}
                    <span className="text-xs text-slate-400 w-5 flex-shrink-0">{idx + 1}</span>

                    {/* Info siswa */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">{nama}</p>
                      <p className="text-xs text-slate-400 font-mono">{nis}</p>
                    </div>

                    {/* Waktu + metode */}
                    <div className="text-right flex-shrink-0 hidden sm:block">
                      {waktuAbsen ? (
                        <>
                          <p className="text-xs text-slate-600">
                            {new Date(waktuAbsen).toLocaleTimeString("id-ID")}
                          </p>
                          {metode && metode !== "Sistem" && (
                            <p className="text-[10px] text-slate-400">{metode}</p>
                          )}
                        </>
                      ) : (
                        <p className="text-xs text-slate-300">—</p>
                      )}
                    </div>

                    {/* Dropdown manual — selalu tampil */}
                    <select
                      value={status ?? ""}
                      onChange={(e) => handleUbahStatus(siswaId, e.target.value)}
                      disabled={statusSesi === "ditutup"}
                      className={`rounded-lg border px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50 flex-shrink-0 ${
                        status
                          ? `${STATUS_COLOR[status]} border-current border-opacity-30 font-medium`
                          : "border-slate-300 text-slate-400 bg-white"
                      }`}
                    >
                      <option value="">Belum absen</option>
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
