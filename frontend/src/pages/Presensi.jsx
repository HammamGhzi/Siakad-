import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import Modal from "../components/Modal";
import { Plus, QrCode, Pencil, Trash2 } from "lucide-react";

// Form hanya butuh: pilih jadwal (guru_mapel), tanggal, jam_ke, materi, sub_materi
// Pilih mapel/kelas sudah terwakili oleh memilih jadwal mengajar
const emptyForm = {
  guru_mapel_id: "",
  tanggal: new Date().toISOString().slice(0, 10),
  materi: "",
  sub_materi: "",
};

const STATUS_BADGE = {
  draft: "bg-slate-100 text-slate-600",
  dibuka: "bg-emerald-50 text-emerald-700",
  ditutup: "bg-red-50 text-red-700",
};

export default function Presensi() {
  const navigate = useNavigate();
  const [sesiList, setSesiList] = useState([]);
  const [jadwalList, setJadwalList] = useState([]); // daftar guru_mapel milik guru login
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function fetchJadwal() {
    try {
      const res = await api.get("/guru-mapel/saya");
      setJadwalList(res.data.data ?? res.data);
    } catch {
      setJadwalList([]);
    }
  }

  async function fetchSesi() {
    setLoading(true);
    try {
      const res = await api.get("/sesi-presensi");
      setSesiList(res.data.data ?? res.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchJadwal();
    fetchSesi();
  }, []);

  function openCreate() {
    setEditingId(null);
    // Jika guru hanya punya 1 jadwal, langsung pilih otomatis
    const defaultJadwal = jadwalList.length === 1 ? jadwalList[0].id : "";
    setForm({ ...emptyForm, guru_mapel_id: defaultJadwal, tanggal: new Date().toISOString().slice(0, 10) });
    setError("");
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({
      guru_mapel_id: item.guruMapelId ?? item.guru_mapel_id ?? item.guruMapel?.id ?? item.guru_mapel?.id ?? "",
      tanggal: item.tanggal ? item.tanggal.slice(0, 10) : "",
      materi: item.materi,
      sub_materi: item.subMateri ?? item.sub_materi ?? "",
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
        await api.put(`/sesi-presensi/${editingId}`, form);
      } else {
        await api.post("/sesi-presensi", form);
      }
      setModalOpen(false);
      fetchSesi();
    } catch (err) {
      setError(err.response?.data?.message || "Gagal menyimpan sesi.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Hapus sesi presensi ini beserta data kehadirannya?")) return;
    await api.delete(`/sesi-presensi/${id}`);
    fetchSesi();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Presensi Siswa</h1>
          <p className="text-sm text-slate-500">
            Buat sesi pembelajaran lalu lakukan presensi via QR atau manual.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          <Plus size={16} /> Buat Sesi
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Tanggal</th>
              <th className="px-4 py-3 text-left font-medium">Kelas / Mapel</th>
              <th className="px-4 py-3 text-left font-medium">Materi</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  Memuat...
                </td>
              </tr>
            ) : sesiList.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  Belum ada sesi presensi.
                </td>
              </tr>
            ) : (
              sesiList.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-600">
                    {item.tanggal
                      ? new Date(item.tanggal).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "-"}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">
                      {item.guruMapel?.kelas?.namaKelas ?? item.guru_mapel?.kelas?.nama_kelas ?? item.guru_mapel?.kelas?.namaKelas ?? "-"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.guruMapel?.mapel?.namaMapel ?? item.guru_mapel?.mapel?.nama_mapel ?? item.guru_mapel?.mapel?.namaMapel ?? "-"}
                    </p>
                  </td>                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{item.materi}</p>
                    {item.sub_materi && (
                      <p className="text-xs text-slate-500">{item.sub_materi}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs capitalize ${
                        STATUS_BADGE[item.status_sesi]
                      }`}
                    >
                      {item.status_sesi}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => navigate(`/presensi/${item.id}`)}
                        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        <QrCode size={14} /> Kelola
                      </button>
                      {item.status_sesi === "draft" && (
                        <>
                          <button
                            onClick={() => openEdit(item)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Buat/Edit Sesi - tanpa pilih mapel terpisah, cukup pilih jadwal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Sesi Presensi" : "Buat Sesi Presensi"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Pilih jadwal = otomatis menentukan kelas + mapel */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Jadwal Mengajar
            </label>
            <select
              required
              value={form.guru_mapel_id}
              onChange={(e) => setForm({ ...form, guru_mapel_id: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">Pilih jadwal mengajar</option>
              {jadwalList.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.kelas?.nama_kelas ?? j.kelas?.namaKelas} ·{" "}
                  {j.mapel?.nama_mapel ?? j.mapel?.namaMapel}
                  {j.hari ? ` (${j.hari})` : ""}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-400">
              Kelas dan mata pelajaran ditentukan otomatis dari jadwal yang dipilih.
            </p>
          </div>

          {/* Tanggal */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Tanggal
            </label>
            <input
              type="date"
              required
              value={form.tanggal}
              onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Materi */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Materi
            </label>
            <input
              required
              value={form.materi}
              onChange={(e) => setForm({ ...form, materi: e.target.value })}
              placeholder="Topik yang diajarkan hari ini"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Sub Materi */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Sub Materi (opsional)
            </label>
            <input
              value={form.sub_materi}
              onChange={(e) => setForm({ ...form, sub_materi: e.target.value })}
              placeholder="Detail atau sub-topik"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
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
    </div>
  );
}
