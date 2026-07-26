import { useEffect, useState, useMemo } from "react";
import api from "../utils/api";
import Modal from "../components/Modal";
import { useAuth } from "../contexts/AuthContext";
import { Plus, Pencil, Trash2, ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";

// ─── Constants ────────────────────────────────────────────────────────────────
const KATEGORI_OPTIONS = ["Libur", "Ujian", "Kegiatan", "Rapat", "Lainnya"];

const KATEGORI_COLOR = {
  Libur:    { dot: "bg-red-500",     badge: "bg-red-50 text-red-700 border-red-200",       cell: "bg-red-100 text-red-800" },
  Ujian:    { dot: "bg-amber-500",   badge: "bg-amber-50 text-amber-700 border-amber-200", cell: "bg-amber-100 text-amber-800" },
  Kegiatan: { dot: "bg-emerald-500", badge: "bg-emerald-50 text-emerald-700 border-emerald-200", cell: "bg-emerald-100 text-emerald-800" },
  Rapat:    { dot: "bg-blue-500",    badge: "bg-blue-50 text-blue-700 border-blue-200",    cell: "bg-blue-100 text-blue-800" },
  Lainnya:  { dot: "bg-slate-400",   badge: "bg-slate-50 text-slate-600 border-slate-200", cell: "bg-slate-100 text-slate-700" },
};

const MONTH_NAMES = [
  "Januari","Februari","Maret","April","Mei","Juni",
  "Juli","Agustus","September","Oktober","November","Desember",
];
const DAY_NAMES = ["Min","Sen","Sel","Rab","Kam","Jum","Sab"];

const emptyForm = {
  judul: "",
  deskripsi: "",
  tanggal_mulai: "",
  tanggal_selesai: "",
  kategori: "Kegiatan",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function toDateStr(val) {
  if (!val) return "";
  return String(val).slice(0, 10);
}

/** Apakah tanggal `d` (YYYY-MM-DD) berada di antara start dan end (inklusif) */
function isBetween(d, start, end) {
  return d >= start && d <= end;
}

/** Ambil semua agenda yang menyentuh bulan year/month (1-based) */
function agendaForMonth(list, year, month) {
  const firstDay = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay  = `${year}-${String(month).padStart(2, "0")}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`;
  return list.filter((a) => {
    const start = toDateStr(a.tanggal_mulai ?? a.tanggalMulai);
    const end   = toDateStr(a.tanggal_selesai ?? a.tanggalSelesai);
    return start <= lastDay && end >= firstDay;
  });
}

/** Agenda yang menyentuh tanggal tertentu (YYYY-MM-DD) */
function agendaForDate(list, dateStr) {
  return list.filter((a) => {
    const start = toDateStr(a.tanggal_mulai ?? a.tanggalMulai);
    const end   = toDateStr(a.tanggal_selesai ?? a.tanggalSelesai);
    return isBetween(dateStr, start, end);
  });
}

/** Bangun grid kalender: array 6 minggu × 7 hari */
function buildGrid(year, month) {
  const firstOfMonth = new Date(year, month - 1, 1);
  const daysInMonth  = new Date(year, month, 0).getDate();
  const startDow     = firstOfMonth.getDay(); // 0=Sun
  const cells = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function KalenderAkademik() {
  const { isAdmin } = useAuth();

  const today = new Date();
  const [viewYear,  setViewYear]  = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth() + 1); // 1-based

  const [list,     setList]     = useState([]);
  const [loading,  setLoading]  = useState(true);

  // modal agenda
  const [modalOpen,  setModalOpen]  = useState(false);
  const [editingId,  setEditingId]  = useState(null);
  const [form,       setForm]       = useState(emptyForm);
  const [saving,     setSaving]     = useState(false);
  const [formError,  setFormError]  = useState("");

  // tanggal yang diklik
  const [selectedDate, setSelectedDate] = useState(null);

  // ── Fetch ──
  async function fetchData() {
    setLoading(true);
    try {
      const res = await api.get("/kalender-akademik");
      setList(res.data.data ?? res.data);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { fetchData(); }, []);

  // ── Navigasi bulan ──
  function prevMonth() {
    if (viewMonth === 1) { setViewYear(y => y - 1); setViewMonth(12); }
    else setViewMonth(m => m - 1);
    setSelectedDate(null);
  }
  function nextMonth() {
    if (viewMonth === 12) { setViewYear(y => y + 1); setViewMonth(1); }
    else setViewMonth(m => m + 1);
    setSelectedDate(null);
  }
  function goToday() {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth() + 1);
    setSelectedDate(null);
  }

  // ── Data ──
  const grid       = useMemo(() => buildGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const monthAgenda = useMemo(() => agendaForMonth(list, viewYear, viewMonth), [list, viewYear, viewMonth]);

  function dateStr(day) {
    if (!day) return "";
    return `${viewYear}-${String(viewMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const selectedAgenda = useMemo(
    () => selectedDate ? agendaForDate(list, selectedDate) : monthAgenda,
    [selectedDate, list, monthAgenda]
  );

  // ── Modal helpers ──
  function openCreate(prefillDate) {
    setEditingId(null);
    setForm({
      ...emptyForm,
      tanggal_mulai:   prefillDate ?? "",
      tanggal_selesai: prefillDate ?? "",
    });
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({
      judul:           item.judul,
      deskripsi:       item.deskripsi || "",
      tanggal_mulai:   toDateStr(item.tanggal_mulai ?? item.tanggalMulai),
      tanggal_selesai: toDateStr(item.tanggal_selesai ?? item.tanggalSelesai),
      kategori:        item.kategori ?? "Kegiatan",
    });
    setFormError("");
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      if (editingId) {
        await api.put(`/kalender-akademik/${editingId}`, form);
      } else {
        await api.post("/kalender-akademik", form);
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setFormError(err.response?.data?.message || "Gagal menyimpan data.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Hapus agenda ini?")) return;
    await api.delete(`/kalender-akademik/${id}`);
    fetchData();
  }

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Kalender Akademik</h1>
          <p className="text-sm text-slate-500">
            {isAdmin ? "Kelola agenda kegiatan sekolah." : "Daftar agenda kegiatan sekolah."}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => openCreate(selectedDate ?? "")}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Plus size={16} /> Tambah Agenda
          </button>
        )}
      </div>

      {/* Main layout: kalender + sidebar */}
      <div className="flex flex-col lg:flex-row gap-4">

        {/* ── Kalender ── */}
        <div className="flex-1 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          {/* Navigasi bulan */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
            <button
              onClick={prevMonth}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 transition"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="flex items-center gap-3">
              <h2 className="text-base font-semibold text-slate-800">
                {MONTH_NAMES[viewMonth - 1]} {viewYear}
              </h2>
              <button
                onClick={goToday}
                className="text-xs rounded-md border border-slate-300 px-2 py-0.5 text-slate-600 hover:bg-slate-100"
              >
                Hari ini
              </button>
            </div>
            <button
              onClick={nextMonth}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 transition"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Header hari */}
          <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-100">
            {DAY_NAMES.map((d, i) => (
              <div
                key={d}
                className={`text-center text-xs font-medium py-2 ${
                  i === 0 ? "text-red-500" : i === 6 ? "text-blue-500" : "text-slate-500"
                }`}
              >
                {d}
              </div>
            ))}
          </div>

          {/* Grid hari */}
          {loading ? (
            <div className="py-16 text-center text-slate-400 text-sm">Memuat kalender…</div>
          ) : (
            <div className="grid grid-cols-7">
              {grid.map((day, idx) => {
                const ds        = day ? dateStr(day) : "";
                const dayAgenda = day ? agendaForDate(list, ds) : [];
                const isToday   = ds === `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
                const isSel     = ds === selectedDate;
                const isSun     = idx % 7 === 0;
                const isSat     = idx % 7 === 6;

                return (
                  <div
                    key={idx}
                    onClick={() => day && setSelectedDate(isSel ? null : ds)}
                    className={[
                      "relative min-h-[72px] p-1.5 border-b border-r border-slate-100 transition",
                      day ? "cursor-pointer" : "",
                      isSel ? "bg-emerald-50 ring-1 ring-inset ring-emerald-400" : day ? "hover:bg-slate-50" : "bg-slate-50/60",
                    ].join(" ")}
                  >
                    {day && (
                      <>
                        {/* Nomor hari */}
                        <div className={[
                          "w-6 h-6 flex items-center justify-center rounded-full text-xs font-medium mb-1",
                          isToday ? "bg-emerald-600 text-white" :
                          isSun   ? "text-red-500" :
                          isSat   ? "text-blue-500" :
                                    "text-slate-700",
                        ].join(" ")}>
                          {day}
                        </div>

                        {/* Dot agenda (maks 3) */}
                        <div className="space-y-0.5">
                          {dayAgenda.slice(0, 2).map((a) => (
                            <div
                              key={a.id}
                              className={`truncate rounded text-[10px] px-1 py-px font-medium ${
                                KATEGORI_COLOR[a.kategori]?.cell ?? "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {a.judul}
                            </div>
                          ))}
                          {dayAgenda.length > 2 && (
                            <div className="text-[10px] text-slate-400 pl-1">
                              +{dayAgenda.length - 2} lagi
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Legenda */}
          <div className="flex flex-wrap gap-3 px-4 py-3 border-t border-slate-100 bg-slate-50">
            {KATEGORI_OPTIONS.map((k) => (
              <div key={k} className="flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-full ${KATEGORI_COLOR[k].dot}`} />
                <span className="text-xs text-slate-500">{k}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Sidebar agenda ── */}
        <div className="w-full lg:w-72 flex-shrink-0 space-y-3">
          {/* Judul sidebar */}
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
              <CalendarDays size={15} className="text-emerald-600" />
              {selectedDate
                ? `Agenda – ${selectedDate}`
                : `Agenda ${MONTH_NAMES[viewMonth - 1]}`}
            </h3>
            {selectedDate && (
              <button
                onClick={() => setSelectedDate(null)}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                Lihat semua
              </button>
            )}
          </div>

          {loading ? (
            <p className="text-sm text-slate-400 text-center py-4">Memuat…</p>
          ) : selectedAgenda.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white p-5 text-center">
              <p className="text-sm text-slate-400">Tidak ada agenda.</p>
              {isAdmin && (
                <button
                  onClick={() => openCreate(selectedDate ?? "")}
                  className="mt-2 text-xs text-emerald-600 hover:underline"
                >
                  + Tambah agenda
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
              {selectedAgenda.map((item) => {
                const start = toDateStr(item.tanggal_mulai ?? item.tanggalMulai);
                const end   = toDateStr(item.tanggal_selesai ?? item.tanggalSelesai);
                const colors = KATEGORI_COLOR[item.kategori] ?? KATEGORI_COLOR.Lainnya;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${colors.badge}`}>
                            {item.kategori}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-800 truncate">{item.judul}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {start === end ? start : `${start} s.d. ${end}`}
                        </p>
                        {item.deskripsi && (
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2">{item.deskripsi}</p>
                        )}
                      </div>
                      {isAdmin && (
                        <div className="flex flex-col gap-1 flex-shrink-0">
                          <button
                            onClick={() => openEdit(item)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                            title="Edit"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-500"
                            title="Hapus"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Modal tambah/edit (admin only) ── */}
      {isAdmin && (
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editingId ? "Edit Agenda" : "Tambah Agenda"}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Judul */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Judul</label>
              <input
                required
                value={form.judul}
                onChange={(e) => setForm({ ...form, judul: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Contoh: Libur Hari Raya"
              />
            </div>

            {/* Tanggal */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tanggal Mulai</label>
                <input
                  type="date"
                  required
                  value={form.tanggal_mulai}
                  onChange={(e) => setForm({ ...form, tanggal_mulai: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tanggal Selesai</label>
                <input
                  type="date"
                  required
                  value={form.tanggal_selesai}
                  min={form.tanggal_mulai}
                  onChange={(e) => setForm({ ...form, tanggal_selesai: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Kategori */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Kategori</label>
              <div className="flex flex-wrap gap-2">
                {KATEGORI_OPTIONS.map((k) => (
                  <button
                    type="button"
                    key={k}
                    onClick={() => setForm({ ...form, kategori: k })}
                    className={[
                      "rounded-full border px-3 py-1 text-xs font-medium transition",
                      form.kategori === k
                        ? `${KATEGORI_COLOR[k].badge} ring-1 ring-offset-1 ring-current`
                        : "border-slate-200 text-slate-500 hover:bg-slate-50",
                    ].join(" ")}
                  >
                    <span className={`inline-block w-2 h-2 rounded-full mr-1.5 ${KATEGORI_COLOR[k].dot}`} />
                    {k}
                  </button>
                ))}
              </div>
            </div>

            {/* Deskripsi */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Deskripsi <span className="text-slate-400 font-normal">(opsional)</span></label>
              <textarea
                value={form.deskripsi}
                onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                rows={3}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                placeholder="Keterangan tambahan…"
              />
            </div>

            {formError && (
              <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{formError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving ? "Menyimpan…" : "Simpan"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
