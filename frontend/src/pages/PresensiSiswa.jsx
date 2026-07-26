import { useEffect, useRef, useState, useCallback } from "react";
import { Html5Qrcode } from "html5-qrcode";
import api from "../utils/api";
import { useAuth } from "../contexts/AuthContext";
import {
  BookOpen,
  CheckCircle2,
  XCircle,
  ScanLine,
  RefreshCw,
  User,
  School,
} from "lucide-react";

const STATUS_COLOR = {
  Hadir: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Sakit: "bg-amber-50 text-amber-700 border-amber-200",
  Izin: "bg-blue-50 text-blue-700 border-blue-200",
  Alpa: "bg-red-50 text-red-700 border-red-200",
};

export default function PresensiSiswa() {
  const { user } = useAuth();

  // Info siswa
  const [infoDiri, setInfoDiri] = useState(null);
  // Daftar mapel tersedia di kelas siswa
  const [mapelList, setMapelList] = useState([]);
  // Mapel yang dipilih (guru_mapel_id)
  const [selectedMapel, setSelectedMapel] = useState(null);
  // Sesi aktif untuk mapel yang dipilih
  const [sesiAktif, setSesiAktif] = useState(null);
  const [loadingSesi, setLoadingSesi] = useState(false);
  // Status scan QR
  const [scanStatus, setScanStatus] = useState(null); // { success, message }
  // "idle" | "loading" | "active"
  const [cameraState, setCameraState] = useState("idle");
  const [zoomLevel, setZoomLevel] = useState(1);
  const [maxZoom, setMaxZoom] = useState(1);
  const scannerRef = useRef(null);
  const scannerDivRef = useRef(null);
  const loadingRef = useRef(false);

  // ----------------------------------------------------------------
  // Ambil info diri & daftar mapel
  // ----------------------------------------------------------------
  useEffect(() => {
    api.get("/siswa/saya").then((res) => setInfoDiri(res.data)).catch(() => {});
    api.get("/siswa/mapel-tersedia").then((res) => {
      const data = res.data.data ?? res.data;
      setMapelList(data);
    }).catch(() => {});
  }, []);

  // ----------------------------------------------------------------
  // Ambil sesi aktif saat mapel dipilih
  // ----------------------------------------------------------------
  const fetchSesiAktif = useCallback(async (guruMapelId) => {
    if (!guruMapelId) { setSesiAktif(null); return; }
    setLoadingSesi(true);
    try {
      const res = await api.get(`/sesi-presensi/siswa?guru_mapel_id=${guruMapelId}`);
      const data = res.data.data ?? res.data;
      // Ambil sesi pertama yang statusnya dibuka
      setSesiAktif(data.length > 0 ? data[0] : null);
    } catch {
      setSesiAktif(null);
    } finally {
      setLoadingSesi(false);
    }
  }, []);

  function handlePilihMapel(guruMapel) {
    if (selectedMapel?.id === guruMapel.id) return;
    setSelectedMapel(guruMapel);
    setScanStatus(null);
    stopScanner();
    fetchSesiAktif(guruMapel.id);
  }

  // ----------------------------------------------------------------
  // Polling sesi aktif setiap 10 detik
  // ----------------------------------------------------------------
  useEffect(() => {
    if (!selectedMapel) return;
    const interval = setInterval(() => fetchSesiAktif(selectedMapel.id), 10000);
    return () => clearInterval(interval);
  }, [selectedMapel, fetchSesiAktif]);

  // ----------------------------------------------------------------
  // Scanner QR
  // ----------------------------------------------------------------
  function stopScanner() {
    if (scannerRef.current) {
      scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    }
    setCameraState("idle");
  }

  function startScanner() {
    if (loadingRef.current || cameraState !== "idle") return;
    setScanStatus(null);
    setCameraState("loading"); // render div scanner ke DOM dulu
  }

  // Saat div scanner sudah ada di DOM (loading/active), baru inisialisasi kamera
  useEffect(() => {
    if (cameraState !== "loading") return;
    if (!scannerDivRef.current) return;

    loadingRef.current = true;
    const el = scannerDivRef.current;
    el.innerHTML = "";

    const html5QrCode = new Html5Qrcode("qr-reader-siswa");
    scannerRef.current = html5QrCode;

    const config = { fps: 10, qrbox: { width: 220, height: 220 } };

    html5QrCode.start({ facingMode: "environment" }, config, onScanSuccess, () => {})
      .then(() => setCameraState("active"))
      .catch(() => {
        // fallback kamera depan (laptop/PC)
        html5QrCode.start({ facingMode: "user" }, config, onScanSuccess, () => {})
          .then(() => setCameraState("active"))
          .catch(() => {
            setScanStatus({
              success: false,
              message: "Kamera tidak dapat diakses. Pastikan izin kamera sudah diberikan di browser.",
            });
            setCameraState("idle");
            scannerRef.current = null;
          });
      })
      .finally(() => { loadingRef.current = false; });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraState]);

  async function onScanSuccess(decodedText) {
    stopScanner();

    try {
      const payload = JSON.parse(decodedText); // { sesi_id, token }
      const res = await api.post("/presensi/scan", {
        sesi_id: payload.sesi_id,
        token: payload.token,
        // siswa_id TIDAK dikirim - diambil dari token JWT di backend
      });
      setScanStatus({
        success: true,
        message: res.data.message || "Kehadiran berhasil dicatat: Hadir! ✓",
      });
      // Refresh sesi setelah berhasil scan
      if (selectedMapel) fetchSesiAktif(selectedMapel.id);
    } catch (err) {
      setScanStatus({
        success: false,
        message: err.response?.data?.message || "QR tidak valid atau sudah kedaluwarsa.",
      });
    }
  }

  // Cleanup scanner saat unmount
  useEffect(() => {
    return () => stopScanner();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----------------------------------------------------------------
  // Render
  // ----------------------------------------------------------------
  return (
    <div className="flex flex-col gap-6">
      {/* Header info siswa */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
            <User size={20} className="text-emerald-700" />
          </div>
          <div>
            <p className="font-semibold text-slate-800">{infoDiri?.nama ?? user?.nama}</p>
            <p className="text-xs text-slate-500">
              NIS: {infoDiri?.nis ?? "-"} &nbsp;·&nbsp;
              <School size={12} className="inline" />{" "}
              {infoDiri?.kelas?.nama_kelas ?? infoDiri?.kelas?.namaKelas ?? "Belum ada kelas"}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* ============================================================
            Panel kiri - Pilih Mapel
        ============================================================ */}
        <div className="w-full lg:w-72 flex-shrink-0">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="font-semibold text-slate-800 flex items-center gap-2">
                <BookOpen size={16} className="text-emerald-600" />
                Mata Pelajaran
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Pilih mapel untuk absen</p>
            </div>

            {mapelList.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-slate-400">
                Belum ada mata pelajaran terdaftar di kelas Anda.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {mapelList.map((gm) => {
                  const isActive = selectedMapel?.id === gm.id;
                  return (
                    <li key={gm.id}>
                      <button
                        onClick={() => handlePilihMapel(gm)}
                        className={`w-full text-left px-4 py-3 transition ${
                          isActive
                            ? "bg-emerald-600 text-white"
                            : "hover:bg-emerald-50 text-slate-700"
                        }`}
                      >
                        <p className={`text-sm font-medium ${isActive ? "text-white" : "text-slate-800"}`}>
                          {gm.mapel?.nama_mapel ?? gm.mapel?.namaMapel}
                        </p>
                        <p className={`text-xs mt-0.5 ${isActive ? "text-emerald-100" : "text-slate-500"}`}>
                          {gm.kelas?.nama_kelas ?? gm.kelas?.namaKelas}
                          {gm.guru?.nama ? ` · ${gm.guru.nama}` : ""}
                        </p>
                        {gm.hari && (
                          <p className={`text-xs mt-0.5 ${isActive ? "text-emerald-100" : "text-slate-400"}`}>
                            {gm.hari}
                            {gm.jam_mulai ? ` · ${gm.jam_mulai}` : ""}
                          </p>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* ============================================================
            Panel kanan - Absensi / Scan QR
        ============================================================ */}
        <div className="flex-1 min-w-0">
          {!selectedMapel ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white">
              <div className="text-center">
                <ScanLine size={40} className="mx-auto text-slate-300 mb-3" />
                <p className="text-sm text-slate-500">Pilih mata pelajaran di sebelah kiri</p>
                <p className="text-xs text-slate-400 mt-1">untuk melihat sesi aktif & melakukan absensi</p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              {/* Info mapel yang dipilih */}
              <div className="mb-4 pb-4 border-b border-slate-100">
                <h3 className="font-semibold text-slate-800">
                  {selectedMapel.mapel?.nama_mapel ?? selectedMapel.mapel?.namaMapel}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedMapel.kelas?.nama_kelas ?? selectedMapel.kelas?.namaKelas}
                  {selectedMapel.guru?.nama ? ` · Guru: ${selectedMapel.guru.nama}` : ""}
                </p>
              </div>

              {/* ── Area Scan QR — selalu tampil, tidak perlu tunggu sesi ── */}
              {!scanStatus?.success && (
                <div className="mb-4">
                  {cameraState === "idle" && (
                    <button
                      onClick={startScanner}
                      className="w-full flex items-center justify-center gap-2 rounded-lg bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
                    >
                      <ScanLine size={18} /> Scan QR Presensi
                    </button>
                  )}

                  {(cameraState === "loading" || cameraState === "active") && (
                    <>
                      {cameraState === "loading" && (
                        <div className="w-full flex items-center justify-center gap-2 rounded-lg bg-emerald-100 py-3 text-sm font-semibold text-emerald-700 mb-2">
                          <RefreshCw size={16} className="animate-spin" /> Membuka kamera...
                        </div>
                      )}
                      <div
                        id="qr-reader-siswa"
                        ref={scannerDivRef}
                        className="w-full overflow-hidden rounded-lg border border-slate-200"
                      />
                      {cameraState === "active" && (
                        <>
                          <p className="mt-2 text-xs text-slate-400 text-center">
                            Arahkan kamera ke QR · Cubit layar untuk zoom
                          </p>
                          <button
                            onClick={stopScanner}
                            className="mt-2 w-full rounded-lg bg-slate-100 py-2 text-sm text-slate-600 hover:bg-slate-200"
                          >
                            Batalkan
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Hasil scan */}
              {scanStatus && (
                <div
                  className={`mb-4 flex items-start gap-2 rounded-lg p-3 text-sm border ${
                    scanStatus.success
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-red-50 text-red-700 border-red-200"
                  }`}
                >
                  {scanStatus.success ? (
                    <CheckCircle2 size={18} className="mt-0.5 flex-shrink-0" />
                  ) : (
                    <XCircle size={18} className="mt-0.5 flex-shrink-0" />
                  )}
                  <span>{scanStatus.message}</span>
                </div>
              )}

              {scanStatus && !scanStatus.success && (
                <button
                  onClick={() => setScanStatus(null)}
                  className="mb-4 w-full rounded-lg bg-slate-100 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200"
                >
                  Coba Scan Lagi
                </button>
              )}

              {scanStatus?.success && (
                <button
                  onClick={() => setScanStatus(null)}
                  className="mb-4 w-full rounded-lg bg-slate-100 py-2 text-sm text-slate-600 hover:bg-slate-200"
                >
                  Scan Mapel Lain
                </button>
              )}

              {/* Status sesi — info saja, tidak menghalangi scan */}
              <div className="border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-slate-500 uppercase">Status Sesi</p>
                  <button
                    onClick={() => fetchSesiAktif(selectedMapel.id)}
                    className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600"
                  >
                    <RefreshCw size={11} /> Refresh
                  </button>
                </div>

                {loadingSesi ? (
                  <p className="text-xs text-slate-400">Mengecek sesi...</p>
                ) : !sesiAktif ? (
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 text-center">
                    <p className="text-xs text-slate-500">Belum ada sesi aktif dari guru</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Kamu tetap bisa buka kamera, scan saat guru sudah tampilkan QR
                    </p>
                  </div>
                ) : (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2.5">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-xs font-semibold text-emerald-700">Sesi Aktif</span>
                    </div>
                    <p className="text-sm font-medium text-emerald-900">{sesiAktif.materi}</p>
                    {sesiAktif.sub_materi && (
                      <p className="text-xs text-emerald-600">{sesiAktif.sub_materi}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
