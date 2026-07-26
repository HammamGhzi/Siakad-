import { useEffect, useState, useMemo } from "react";
import api from "../utils/api";
import Modal from "../components/Modal";
import { Plus, Pencil, Trash2, Search, LayoutGrid, List, Copy } from "lucide-react";

const HARI_OPTIONS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

// Warna badge per mapel — di-assign dinamis berdasarkan index
const BADGE_COLORS = [
  "bg-blue-50 text-blue-700 border-blue-200",
  "bg-violet-50 text-violet-700 border-violet-200",
  "bg-emerald-50 text-emerald-700 border-emerald-200",
  "bg-amber-50 text-amber-700 border-amber-200",
  "bg-rose-50 text-rose-700 border-rose-200",
  "bg-cyan-50 text-cyan-700 border-cyan-200",
  "bg-orange-50 text-orange-700 border-orange-200",
  "bg-indigo-50 text-indigo-700 border-indigo-200",
  "bg-pink-50 text-pink-700 border-pink-200",
  "bg-teal-50 text-teal-700 border-teal-200",
];

const HARI_COLOR = {
  Senin:  "bg-blue-600",
  Selasa: "bg-violet-600",
  Rabu:   "bg-emerald-600",
  Kamis:  "bg-amber-500",
  Jumat:  "bg-rose-600",
  Sabtu:  "bg-slate-500",
};

const emptyForm = {
  guru_id: "",
  mapel_id: "",
  kelas_id: "",
  tahun_ajaran_id: "",
  hari: "Senin",
  jam_mulai: "",
  jam_selesai: "",
};

export default function JadwalMengajar() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterHari, setFilterHari] = useState("");
  const [filterKelas, setFilterKelas] = useState("");
  const [viewMode, setViewMode] = useState("grid"); // "grid" | "table"

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [guruList, setGuruList] = useState([]);
  const [mapelList, setMapelList] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [taList, setTaList] = useState([]);

  // Map mapelId -> warna badge (konsisten selama session)
  const [mapelColorMap, setMapelColorMap] = useState({});

  // State modal salin jadwal
  const [salinModal, setSalinModal] = useState(false);
  const [salinForm, setSalinForm] = useState({ dari_ta_id: "", ke_ta_id: "" });
  const [salinLoading, setSalinLoading] = useState(false);
  const [salinHasil, setSalinHasil] = useState(null);

  async function fetchDropdowns() {
    const [guruRes, mapelRes, kelasRes, taRes] = await Promise.all([
      api.get("/guru"),
      api.get("/mapel"),
      api.get("/kelas"),
      api.get("/tahun-ajaran"),
    ]);
    const guruData  = guruRes.data.data  ?? guruRes.data;
    const mapelData = mapelRes.data.data ?? mapelRes.data;
    const kelasData = kelasRes.data.data ?? kelasRes.data;
    const taData    = taRes.data.data    ?? taRes.data;

    setGuruList(guruData);
    setMapelList(mapelData);
    setKelasList(kelasData);
    setTaList(taData);

    // assign warna ke setiap mapel
    const colorMap = {};
    mapelData.forEach((m, idx) => {
      colorMap[String(m.id)] = BADGE_COLORS[idx % BADGE_COLORS.length];
    });
    setMapelColorMap(colorMap);

    // set default tahun ajaran aktif di form
    const aktif = taData.find((t) => t.is_aktif ?? t.isAktif);
    if (aktif) {
      setForm((prev) => ({ ...prev, tahun_ajaran_id: String(aktif.id) }));
    }
  }

  async function fetchData() {
    setLoading(true);
    try {
      const res = await api.get("/guru-mapel");
      setList(res.data.data ?? res.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDropdowns();
    fetchData();
  }, []);

  // ── Filter ──────────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    return list.filter((item) => {
      const namaGuru  = item.guru?.nama ?? "";
      const namaMapel = item.mapel?.nama_mapel ?? item.mapel?.namaMapel ?? "";
      const namaKelas = item.kelas?.nama_kelas ?? item.kelas?.namaKelas ?? "";
      const hari      = item.hari ?? "";

      if (search) {
        const q = search.toLowerCase();
        const match =
          namaGuru.toLowerCase().includes(q) ||
          namaMapel.toLowerCase().includes(q) ||
          namaKelas.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (filterHari && hari !== filterHari) return false;
      if (filterKelas && String(item.kelas_id ?? item.kelasId) !== String(filterKelas)) return false;
      return true;
    });
  }, [list, search, filterHari, filterKelas]);

  // ── Group by hari untuk view grid ───────────────────────────────────────
  const groupedByHari = useMemo(() => {
    const map = {};
    HARI_OPTIONS.forEach((h) => { map[h] = []; });
    filtered.forEach((item) => {
      const h = item.hari;
      if (h && map[h]) map[h].push(item);
    });
    // sort per hari by jam_mulai
    Object.keys(map).forEach((h) => {
      map[h].sort((a, b) => {
        const ja = a.jam_mulai ?? a.jamMulai ?? "";
        const jb = b.jam_mulai ?? b.jamMulai ?? "";
        return ja.localeCompare(jb);
      });
    });
    return map;
  }, [filtered]);

  const hariAktif = filterHari
    ? [filterHari]
    : HARI_OPTIONS.filter((h) => groupedByHari[h]?.length > 0);



  function openSalinModal() {
    const aktif = taList.find((t) => t.is_aktif ?? t.isAktif);
    const nonAktif = taList.filter((t) => !(t.is_aktif ?? t.isAktif));
    setSalinForm({
      dari_ta_id: aktif ? String(aktif.id) : (taList[0] ? String(taList[0].id) : ""),
      ke_ta_id: nonAktif[0] ? String(nonAktif[0].id) : "",
    });
    setSalinHasil(null);
    setSalinModal(true);
  }

  async function handleSalinJadwal() {
    if (!salinForm.dari_ta_id || !salinForm.ke_ta_id) return;
    setSalinLoading(true);
    try {
      const res = await api.post("/guru-mapel/salin-dari-ta", salinForm);
      setSalinHasil(res.data);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || "Gagal menyalin jadwal.");
    } finally {
      setSalinLoading(false);
    }
  }

  // ── CRUD handlers ────────────────────────────────────────────────────────
  function openCreate() {
    setEditingId(null);
    const aktif = taList.find((t) => t.is_aktif ?? t.isAktif);
    setForm({
      ...emptyForm,
      tahun_ajaran_id: aktif ? String(aktif.id) : "",
    });
    setError("");
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    const jamMulai   = item.jam_mulai   ?? item.jamMulai   ?? "";
    const jamSelesai = item.jam_selesai ?? item.jamSelesai ?? "";
    const fmtJamStr = (j) => (j ? String(j).slice(0, 5) : "");
    setForm({
      guru_id:         String(item.guru_id   ?? item.guruId   ?? ""),
      mapel_id:        String(item.mapel_id  ?? item.mapelId  ?? ""),
      kelas_id:        String(item.kelas_id  ?? item.kelasId  ?? ""),
      tahun_ajaran_id: String(item.tahun_ajaran_id ?? item.tahunAjaranId ?? ""),
      hari:            item.hari ?? "Senin",
      jam_mulai:       fmtJamStr(jamMulai),
      jam_selesai:     fmtJamStr(jamSelesai),
    });
    setError("");
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (editingId) {
        await api.put(`/guru-mapel/${editingId}`, form);
      } else {
        await api.post("/guru-mapel", form);
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || "Gagal menyimpan jadwal.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Hapus jadwal mengajar ini?")) return;
    try {
      await api.delete(`/guru-mapel/${id}`);
      fetchData();
    } catch {
      alert("Gagal menghapus jadwal.");
    }
  }

  function getBadgeColor(mapelId) {
    return mapelColorMap[String(mapelId)] ?? BADGE_COLORS[0];
  }

  function fmtJam(j) {
    if (!j) return null;
    return String(j).slice(0, 5);
  }



  // ── JSX ──────────────────────────────────────────────────────────────────
  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Jadwal Mengajar</h1>
          <p className="text-sm text-slate-500">
            {filtered.length} jadwal · {hariAktif.length} hari aktif
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={openSalinModal}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Copy size={15} /> Salin dari TA Lain
          </button>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Plus size={16} /> Tambah Jadwal
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-3 mb-5 items-center">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari guru, mapel, kelas..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <select
          value={filterHari}
          onChange={(e) => setFilterHari(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="">Semua Hari</option>
          {HARI_OPTIONS.map((h) => (
            <option key={h} value={h}>{h}</option>
          ))}
        </select>
        <select
          value={filterKelas}
          onChange={(e) => setFilterKelas(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="">Semua Kelas</option>
          {kelasList.map((k) => (
            <option key={k.id} value={k.id}>
              {k.nama_kelas ?? k.namaKelas}
            </option>
          ))}
        </select>

        {/* View switcher */}
        <div className="ml-auto flex rounded-lg border border-slate-200 overflow-hidden">
          <button
            onClick={() => setViewMode("grid")}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm ${
              viewMode === "grid"
                ? "bg-emerald-600 text-white"
                : "bg-white text-slate-500 hover:bg-slate-50"
            }`}
          >
            <LayoutGrid size={15} /> Grid
          </button>
          <button
            onClick={() => setViewMode("table")}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm border-l border-slate-200 ${
              viewMode === "table"
                ? "bg-emerald-600 text-white"
                : "bg-white text-slate-500 hover:bg-slate-50"
            }`}
          >
            <List size={15} /> Tabel
          </button>
        </div>
      </div>

      {/* ── VIEW: GRID PER HARI ── */}
      {viewMode === "grid" && (
        <div>
          {loading ? (
            <p className="text-slate-400 text-center py-10">Memuat...</p>
          ) : hariAktif.length === 0 ? (
            <p className="text-slate-400 text-center py-10">Belum ada jadwal.</p>
          ) : (
            <div className="space-y-4">
              {hariAktif.map((hari) => {
                const items = groupedByHari[hari] ?? [];
                return (
                  <div key={hari} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    {/* Hari header */}
                    <div className={`flex items-center justify-between px-4 py-2.5 ${HARI_COLOR[hari]}`}>
                      <span className="text-sm font-bold text-white tracking-wide">{hari}</span>
                      <span className="text-xs text-white/80">{items.length} sesi</span>
                    </div>

                    {/* Jadwal cards */}
                    <div className="divide-y divide-slate-100">
                      {items.length === 0 ? (
                        <p className="px-4 py-4 text-sm text-slate-400 italic">
                          Tidak ada jadwal hari ini.
                        </p>
                      ) : (
                        items.map((item) => {
                          const namaMapel = item.mapel?.nama_mapel ?? item.mapel?.namaMapel ?? "-";
                          const namaGuru  = item.guru?.nama ?? "-";
                          const namaKelas = item.kelas?.nama_kelas ?? item.kelas?.namaKelas ?? "-";
                          const jamMulai  = fmtJam(item.jam_mulai ?? item.jamMulai);
                          const jamSelesai = fmtJam(item.jam_selesai ?? item.jamSelesai);
                          const badgeColor = getBadgeColor(item.mapel_id ?? item.mapelId);

                          return (
                            <div key={item.id} className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50">
                              {/* Jam */}
                              <div className="w-24 flex-shrink-0 text-center">
                                {jamMulai ? (
                                  <>
                                    <p className="text-sm font-semibold text-slate-700">{jamMulai}</p>
                                    <p className="text-xs text-slate-400">{jamSelesai ?? "—"}</p>
                                  </>
                                ) : (
                                  <p className="text-xs text-slate-300 italic">Belum diset</p>
                                )}
                              </div>

                              {/* Divider */}
                              <div className="w-px h-10 bg-slate-200 flex-shrink-0" />

                              {/* Info */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeColor}`}>
                                    {namaMapel}
                                  </span>
                                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                                    {namaKelas}
                                  </span>
                                </div>
                                <p className="mt-1 text-sm text-slate-600 truncate">{namaGuru}</p>
                              </div>

                              {/* Aksi */}
                              <div className="flex gap-1 flex-shrink-0">
                                <button
                                  onClick={() => openEdit(item)}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  onClick={() => handleDelete(item.id)}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}



      {/* ── VIEW: TABEL ── */}
      {viewMode === "table" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Guru</th>
                <th className="px-4 py-3 text-left font-medium">Mata Pelajaran</th>
                <th className="px-4 py-3 text-left font-medium">Kelas</th>
                <th className="px-4 py-3 text-left font-medium">Hari</th>
                <th className="px-4 py-3 text-left font-medium">Jam</th>
                <th className="px-4 py-3 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">Memuat...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">Belum ada jadwal.</td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const namaMapel  = item.mapel?.nama_mapel ?? item.mapel?.namaMapel ?? "-";
                  const namaGuru   = item.guru?.nama ?? "-";
                  const namaKelas  = item.kelas?.nama_kelas ?? item.kelas?.namaKelas ?? "-";
                  const jamMulai   = fmtJam(item.jam_mulai  ?? item.jamMulai);
                  const jamSelesai = fmtJam(item.jam_selesai ?? item.jamSelesai);
                  const badgeColor = getBadgeColor(item.mapel_id ?? item.mapelId);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">{namaGuru}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeColor}`}>
                          {namaMapel}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                          {namaKelas}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs text-white ${HARI_COLOR[item.hari] ?? "bg-slate-400"}`}>
                          {item.hari ?? "-"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {jamMulai ? `${jamMulai} – ${jamSelesai ?? "?"}` : "-"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => openEdit(item)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                            <Pencil size={15} />
                          </button>
                          <button onClick={() => handleDelete(item.id)} className="rounded-lg p-1.5 text-red-500 hover:bg-red-50">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ── MODAL FORM ── */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Jadwal Mengajar" : "Tambah Jadwal Mengajar"}
        wide
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Guru</label>
              <select
                required
                value={form.guru_id}
                onChange={(e) => setForm({ ...form, guru_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">Pilih Guru</option>
                {guruList.map((g) => (
                  <option key={g.id} value={g.id}>{g.nama}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Mata Pelajaran</label>
              <select
                required
                value={form.mapel_id}
                onChange={(e) => setForm({ ...form, mapel_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">Pilih Mapel</option>
                {mapelList.map((m) => (
                  <option key={m.id} value={m.id}>{m.nama_mapel ?? m.namaMapel}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Kelas</label>
              <select
                required
                value={form.kelas_id}
                onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">Pilih Kelas</option>
                {kelasList.map((k) => (
                  <option key={k.id} value={k.id}>{k.nama_kelas ?? k.namaKelas}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tahun Ajaran</label>
              <select
                required
                value={form.tahun_ajaran_id}
                onChange={(e) => setForm({ ...form, tahun_ajaran_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">Pilih Tahun Ajaran</option>
                {taList.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nama} — {t.semester}{(t.is_aktif ?? t.isAktif) ? " (Aktif)" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Hari</label>
              <select
                value={form.hari}
                onChange={(e) => setForm({ ...form, hari: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {HARI_OPTIONS.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Jam Mulai</label>
              <input
                type="time"
                value={form.jam_mulai}
                onChange={(e) => setForm({ ...form, jam_mulai: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Jam Selesai</label>
              <input
                type="time"
                value={form.jam_selesai}
                onChange={(e) => setForm({ ...form, jam_selesai: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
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
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </Modal>
      {/* ── MODAL SALIN JADWAL ── */}
      <Modal
        open={salinModal}
        onClose={() => { if (!salinLoading) { setSalinModal(false); setSalinHasil(null); } }}
        title="Salin Jadwal Mengajar"
      >
        {salinHasil ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
              <p className="text-sm font-semibold text-emerald-800">{salinHasil.message}</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 space-y-1.5 text-sm text-slate-700">
              <p>✅ Berhasil disalin: <span className="font-bold">{salinHasil.berhasil}</span> jadwal</p>
              <p>⏭️ Dilewati (sudah ada): <span className="font-bold">{salinHasil.dilewati}</span> jadwal</p>
              {salinHasil.gagal?.length > 0 && (
                <div>
                  <p className="text-amber-700 font-medium mt-2">⚠️ Gagal ({salinHasil.gagal.length}) — kelas belum ada di TA tujuan:</p>
                  <ul className="mt-1 list-disc list-inside text-amber-600 text-xs space-y-0.5">
                    {salinHasil.gagal.map((g, i) => (
                      <li key={i}>{g.alasan}</li>
                    ))}
                  </ul>
                  <p className="text-xs text-slate-400 mt-2">Buat kelas tersebut di TA tujuan, lalu salin ulang.</p>
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => { setSalinModal(false); setSalinHasil(null); }}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Selesai
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Semua jadwal dari tahun ajaran sumber akan disalin ke tahun ajaran tujuan.
              Jadwal yang sudah ada di tujuan akan dilewati.
            </p>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Salin dari (sumber)</label>
              <select
                value={salinForm.dari_ta_id}
                onChange={(e) => setSalinForm({ ...salinForm, dari_ta_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">Pilih tahun ajaran sumber</option>
                {taList.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nama} — {t.semester}{(t.is_aktif ?? t.isAktif) ? " (Aktif)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Salin ke (tujuan)</label>
              <select
                value={salinForm.ke_ta_id}
                onChange={(e) => setSalinForm({ ...salinForm, ke_ta_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">Pilih tahun ajaran tujuan</option>
                {taList
                  .filter((t) => String(t.id) !== salinForm.dari_ta_id)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nama} — {t.semester}{(t.is_aktif ?? t.isAktif) ? " (Aktif)" : ""}
                    </option>
                  ))}
              </select>
            </div>
            <p className="text-xs text-slate-400">
              💡 Pastikan kelas di TA tujuan sudah dibuat (lewat proses Naik Kelas atau tambah manual) sebelum menyalin jadwal.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSalinModal(false)}
                disabled={salinLoading}
                className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                onClick={handleSalinJadwal}
                disabled={salinLoading || !salinForm.dari_ta_id || !salinForm.ke_ta_id}
                className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Copy size={14} />
                {salinLoading ? "Menyalin..." : "Salin Jadwal"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
