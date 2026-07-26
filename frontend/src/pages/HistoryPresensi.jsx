import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import {
  Download, Eye, Search, X, CheckSquare, Square,
  Calendar, BookOpen, Users, ClipboardList, FileSpreadsheet, Trash2,
} from "lucide-react";

// ─── Helpers ──────────────────────────────────────────────────────────────────
const STATUS_SESI_STYLE = {
  draft:   { bg: "bg-slate-100", text: "text-slate-600",   label: "Draft"   },
  dibuka:  { bg: "bg-emerald-50", text: "text-emerald-700", label: "Dibuka"  },
  ditutup: { bg: "bg-red-50",     text: "text-red-700",     label: "Ditutup" },
};

const REKAP_ITEM = [
  { key: "Hadir", color: "text-emerald-600", bg: "bg-emerald-50", label: "Hadir" },
  { key: "Sakit", color: "text-amber-600",   bg: "bg-amber-50",   label: "Sakit" },
  { key: "Izin",  color: "text-blue-600",    bg: "bg-blue-50",    label: "Izin"  },
  { key: "Alpa",  color: "text-red-600",     bg: "bg-red-50",     label: "Alpa"  },
];

function formatTanggal(val) {
  if (!val) return "-";
  return new Date(val).toLocaleDateString("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

function formatTanggalPendek(val) {
  if (!val) return "-";
  return new Date(val).toLocaleDateString("id-ID", {
    day: "numeric", month: "short", year: "numeric",
  });
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function HistoryPresensi() {
  const navigate = useNavigate();
  const [history,  setHistory]  = useState([]);
  const [loading,  setLoading]  = useState(true);

  // Filter
  const [search,       setSearch]       = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterKelas,  setFilterKelas]  = useState("");

  // Pilih sesi untuk export
  const [selected,     setSelected]     = useState(new Set()); // Set<id string>
  const [modalExport,  setModalExport]  = useState(false);
  const [exporting,    setExporting]    = useState(false);

  // Hapus sesi
  const [deletingId,   setDeletingId]   = useState(null); // id yang sedang dikonfirmasi
  const [deleting,     setDeleting]     = useState(false);

  // Fetch
  useEffect(() => {
    api.get("/presensi/history")
      .then((res) => setHistory(res.data.data ?? res.data))
      .finally(() => setLoading(false));
  }, []);

  // Daftar unik kelas untuk dropdown filter
  const kelasList = useMemo(() =>
    [...new Set(history.map((h) => h.kelas).filter(Boolean))].sort(),
    [history]
  );

  const adaFilter = search || filterStatus || filterKelas;

  function resetFilter() {
    setSearch(""); setFilterStatus(""); setFilterKelas("");
  }

  const filtered = useMemo(() => {
    return history.filter((item) => {
      const q = search.toLowerCase();
      if (q && !(
        (item.guru   || "").toLowerCase().includes(q) ||
        (item.mapel  || "").toLowerCase().includes(q) ||
        (item.kelas  || "").toLowerCase().includes(q) ||
        (item.materi || "").toLowerCase().includes(q)
      )) return false;
      if (filterStatus && item.status_sesi !== filterStatus) return false;
      if (filterKelas  && item.kelas !== filterKelas) return false;
      return true;
    });
  }, [history, search, filterStatus, filterKelas]);

  // ── Checkbox helpers ──
  function toggleSelect(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selected.size === filtered.length && filtered.length > 0) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map((h) => String(h.id))));
    }
  }

  const allChecked = filtered.length > 0 && selected.size === filtered.length;
  const someChecked = selected.size > 0 && selected.size < filtered.length;

  // ── Export ──
  async function doExport(sesiIds) {
    setExporting(true);
    try {
      const params = sesiIds ? `?sesi_id=${sesiIds.join(",")}` : "";
      const res = await api.get(`/presensi/history/export${params}`, { responseType: "blob" });

      // Coba baca filename dari header
      const disposition = res.headers["content-disposition"] || "";
      const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
      const fileName = match?.[1]?.replace(/['"]/g, "") || "history_presensi.xlsx";

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.setAttribute("download", fileName);
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setModalExport(false);
      setSelected(new Set());
    } catch {
      alert("Gagal mengunduh file Excel. Coba lagi.");
    } finally {
      setExporting(false);
    }
  }

  // Info sesi yang dipilih untuk ditampilkan di modal
  const selectedItems = useMemo(
    () => history.filter((h) => selected.has(String(h.id))),
    [history, selected]
  );

  // ── Hapus sesi ──
  async function handleDelete() {
    if (!deletingId) return;
    setDeleting(true);
    try {
      await api.delete(`/sesi-presensi/${deletingId}`);
      setHistory((prev) => prev.filter((h) => String(h.id) !== String(deletingId)));
      setSelected((prev) => { const n = new Set(prev); n.delete(String(deletingId)); return n; });
      setDeletingId(null);
    } catch (err) {
      alert(err.response?.data?.message || "Gagal menghapus sesi.");
    } finally {
      setDeleting(false);
    }
  }

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">

      {/* ── Header ── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">History Presensi</h1>
          <p className="text-sm text-slate-500">Riwayat sesi presensi beserta rekap kehadiran siswa.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {selected.size > 0 && (
            <button
              onClick={() => setModalExport(true)}
              className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 shadow-sm"
            >
              <FileSpreadsheet size={16} />
              Export {selected.size} Sesi
            </button>
          )}
          <button
            onClick={() => doExport(null)}
            disabled={exporting || history.length === 0}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download size={15} />
            {exporting ? "Mengunduh..." : "Export Semua"}
          </button>
        </div>
      </div>

      {/* ── Filter ── */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari mapel, kelas, materi..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          {/* Status */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
          >
            <option value="">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="dibuka">Dibuka</option>
            <option value="ditutup">Ditutup</option>
          </select>
          {/* Kelas */}
          <select
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
          >
            <option value="">Semua Kelas</option>
            {kelasList.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
          {adaFilter && (
            <button
              onClick={resetFilter}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-500 hover:bg-slate-50"
            >
              <X size={14} /> Reset
            </button>
          )}
        </div>

        {/* Pilih semua + info */}
        <div className="flex items-center justify-between">
          <button
            onClick={toggleSelectAll}
            className="flex items-center gap-2 text-sm text-slate-600 hover:text-emerald-700 select-none"
          >
            {allChecked
              ? <CheckSquare size={16} className="text-emerald-600" />
              : someChecked
                ? <CheckSquare size={16} className="text-slate-400" />
                : <Square size={16} className="text-slate-400" />}
            {allChecked ? "Batal pilih semua" : "Pilih semua"}
          </button>
          <p className="text-xs text-slate-400">
            {filtered.length} sesi
            {selected.size > 0 && (
              <span className="ml-1 font-medium text-emerald-600">· {selected.size} dipilih</span>
            )}
            {adaFilter && " (difilter)"}
          </p>
        </div>
      </div>

      {/* ── Daftar card ── */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-400">
          Memuat data presensi...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white p-10 text-center text-slate-400">
          {adaFilter ? "Tidak ada sesi yang sesuai filter." : "Belum ada data history presensi."}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const id       = String(item.id);
            const isChosen = selected.has(id);
            const sStatus  = STATUS_SESI_STYLE[item.status_sesi] ?? STATUS_SESI_STYLE.draft;
            const total    = (item.rekap?.Hadir ?? 0) + (item.rekap?.Sakit ?? 0)
                           + (item.rekap?.Izin ?? 0)  + (item.rekap?.Alpa  ?? 0);

            return (
              <div
                key={id}
                className={[
                  "rounded-xl border bg-white shadow-sm transition-all",
                  isChosen
                    ? "border-emerald-400 ring-1 ring-emerald-300"
                    : "border-slate-200 hover:border-slate-300",
                ].join(" ")}
              >
                <div className="flex items-start gap-3 p-4">
                  {/* Checkbox */}
                  <button
                    onClick={() => toggleSelect(id)}
                    className="mt-0.5 flex-shrink-0 text-slate-400 hover:text-emerald-600"
                    title={isChosen ? "Batal pilih" : "Pilih untuk export"}
                  >
                    {isChosen
                      ? <CheckSquare size={20} className="text-emerald-600" />
                      : <Square size={20} />}
                  </button>

                  {/* Konten */}
                  <div className="flex-1 min-w-0">
                    {/* Baris atas: tanggal + status */}
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                        <Calendar size={14} className="text-emerald-500 flex-shrink-0" />
                        {formatTanggal(item.tanggal)}
                        {item.jam_ke && (
                          <span className="text-slate-400 font-normal">· Jam ke-{item.jam_ke}</span>
                        )}
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${sStatus.bg} ${sStatus.text}`}>
                        {sStatus.label}
                      </span>
                    </div>

                    {/* Kelas · Mapel */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-2">
                      <div className="flex items-center gap-1.5 text-sm text-slate-600">
                        <Users size={13} className="text-slate-400 flex-shrink-0" />
                        <span className="font-medium">{item.kelas ?? "-"}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-sm text-slate-600">
                        <BookOpen size={13} className="text-slate-400 flex-shrink-0" />
                        <span>{item.mapel ?? "-"}</span>
                      </div>
                    </div>

                    {/* Materi */}
                    <div className="flex items-start gap-1.5 mb-3">
                      <ClipboardList size={13} className="text-slate-400 flex-shrink-0 mt-0.5" />
                      <div className="text-sm text-slate-700">
                        <span className="font-medium">{item.materi}</span>
                        {item.sub_materi && (
                          <span className="text-slate-400 ml-1">— {item.sub_materi}</span>
                        )}
                      </div>
                    </div>

                    {/* Rekap kehadiran */}
                    <div className="flex flex-wrap gap-2">
                      {REKAP_ITEM.map(({ key, color, bg, label }) => (
                        <div
                          key={key}
                          className={`flex items-center gap-1.5 rounded-lg ${bg} px-3 py-1.5 min-w-[64px]`}
                        >
                          <span className={`text-lg font-bold leading-none ${color}`}>
                            {item.rekap?.[key] ?? 0}
                          </span>
                          <span className={`text-xs font-medium ${color}`}>{label}</span>
                        </div>
                      ))}
                      {total > 0 && (
                        <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-1.5 min-w-[64px] border border-slate-200">
                          <span className="text-lg font-bold leading-none text-slate-600">{total}</span>
                          <span className="text-xs font-medium text-slate-500">Total</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Aksi kanan */}
                  <div className="flex flex-col gap-2 flex-shrink-0">
                    <button
                      onClick={() => navigate(`/presensi/${item.id}`)}
                      className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 whitespace-nowrap"
                    >
                      <Eye size={14} /> Detail
                    </button>
                    <button
                      onClick={() => doExport([id])}
                      disabled={exporting}
                      className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100 whitespace-nowrap disabled:opacity-50"
                    >
                      <Download size={14} /> Export
                    </button>
                    <button
                      onClick={() => setDeletingId(id)}
                      className="flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-100 whitespace-nowrap"
                    >
                      <Trash2 size={14} /> Hapus
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Modal konfirmasi export multi-sesi ── */}
      {modalExport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => !exporting && setModalExport(false)}
          />
          {/* Dialog */}
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white shadow-xl">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <FileSpreadsheet size={18} className="text-emerald-600" />
                <h3 className="font-semibold text-slate-800">Export ke Excel</h3>
              </div>
              <button
                onClick={() => setModalExport(false)}
                disabled={exporting}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div className="px-5 py-4">
              <p className="text-sm text-slate-600 mb-3">
                Sesi yang akan di-export ({selectedItems.length} sesi):
              </p>
              <div className="max-h-52 overflow-y-auto space-y-2 rounded-lg border border-slate-100 p-3 bg-slate-50">
                {selectedItems.map((item) => (
                  <div key={item.id} className="flex items-start gap-2">
                    <CheckSquare size={14} className="text-emerald-500 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-slate-700">
                      <span className="font-medium">{formatTanggalPendek(item.tanggal)}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      {item.kelas} — {item.mapel}
                      <p className="text-xs text-slate-400">{item.materi}</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-400 mt-3">
                File Excel akan berisi rekap sesi & detail kehadiran siswa.
              </p>
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-100">
              <button
                onClick={() => setModalExport(false)}
                disabled={exporting}
                className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                onClick={() => doExport([...selected])}
                disabled={exporting}
                className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Download size={15} />
                {exporting ? "Mengunduh..." : "Download Excel"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal konfirmasi hapus sesi ── */}
      {deletingId && (() => {
        const item = history.find((h) => String(h.id) === String(deletingId));
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40" onClick={() => !deleting && setDeletingId(null)} />
            <div className="relative z-10 w-full max-w-sm rounded-2xl bg-white shadow-xl">
              {/* Icon */}
              <div className="flex flex-col items-center px-6 pt-6 pb-2 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 mb-3">
                  <Trash2 size={26} className="text-red-500" />
                </div>
                <h3 className="text-base font-semibold text-slate-800">Hapus Sesi Presensi?</h3>
                <p className="mt-2 text-sm text-slate-500">
                  Sesi ini akan dihapus permanen beserta seluruh data kehadiran siswa di dalamnya.
                </p>
                {item && (
                  <div className="mt-3 w-full rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-left">
                    <p className="text-sm font-medium text-slate-700">{formatTanggal(item.tanggal)}</p>
                    <p className="text-xs text-slate-500">{item.kelas} — {item.mapel}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{item.materi}</p>
                  </div>
                )}
                <p className="mt-3 text-xs text-red-500 font-medium">Tindakan ini tidak dapat dibatalkan.</p>
              </div>
              {/* Tombol */}
              <div className="flex gap-2 px-6 py-4">
                <button
                  onClick={() => setDeletingId(null)}
                  disabled={deleting}
                  className="flex-1 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting ? "Menghapus..." : "Ya, Hapus"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
