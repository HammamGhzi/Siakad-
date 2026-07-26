import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import api from "../utils/api";
import { CheckCircle2, XCircle } from "lucide-react";

// Halaman publik/terpisah yang dibuka di HP siswa (misal via link /scan/:nis
// atau siswa login akun ringan). Di sini diasumsikan siswa sudah teridentifikasi
// via parameter route atau sesi login siswa - sesuaikan dengan backend Anda.
export default function ScanQR({ siswaId }) {
  const scannerRef = useRef(null);
  const [status, setStatus] = useState(null); // { success, message }
  const [scanning, setScanning] = useState(true);

  useEffect(() => {
    const html5QrCode = new Html5Qrcode("qr-reader");
    scannerRef.current = html5QrCode;

    html5QrCode
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: 240 },
        onScanSuccess,
        () => {}
      )
      .catch(() => {
        setStatus({ success: false, message: "Kamera tidak dapat diakses." });
      });

    return () => {
      html5QrCode.stop().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onScanSuccess(decodedText) {
    if (!scanning) return;
    setScanning(false);
    scannerRef.current?.pause(true);

    try {
      const payload = JSON.parse(decodedText); // { sesi_id, token }
      const res = await api.post("/presensi/scan", {
        sesi_id: payload.sesi_id,
        token: payload.token,
        siswa_id: siswaId,
      });
      setStatus({
        success: true,
        message: res.data.message || "Kehadiran berhasil dicatat: Hadir.",
      });
    } catch (err) {
      setStatus({
        success: false,
        message:
          err.response?.data?.message ||
          "QR tidak valid atau sudah kedaluwarsa. Coba minta guru refresh QR.",
      });
    }
  }

  function handleScanLagi() {
    setStatus(null);
    setScanning(true);
    scannerRef.current?.resume();
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5">
        <h1 className="text-center font-bold text-slate-800 mb-1">
          Scan QR Presensi
        </h1>
        <p className="text-center text-xs text-slate-500 mb-4">
          Arahkan kamera ke QR yang ditampilkan guru.
        </p>

        <div
          id="qr-reader"
          className="w-full overflow-hidden rounded-lg border border-slate-200"
        />

        {status && (
          <div
            className={`mt-4 flex items-start gap-2 rounded-lg p-3 text-sm ${
              status.success
                ? "bg-emerald-50 text-emerald-700"
                : "bg-red-50 text-red-700"
            }`}
          >
            {status.success ? (
              <CheckCircle2 size={18} className="mt-0.5 flex-shrink-0" />
            ) : (
              <XCircle size={18} className="mt-0.5 flex-shrink-0" />
            )}
            <span>{status.message}</span>
          </div>
        )}

        {status && !status.success && (
          <button
            onClick={handleScanLagi}
            className="mt-3 w-full rounded-lg bg-slate-100 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200"
          >
            Coba Scan Lagi
          </button>
        )}
      </div>
    </div>
  );
}
