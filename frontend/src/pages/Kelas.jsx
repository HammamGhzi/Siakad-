import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import Modal from "../components/Modal";
import { Plus, Pencil, Trash2, Users, ArrowRight } from "lucide-react";

const emptyForm = {
  nama_kelas: "",
  tingkat: "X",
  jurusan: "",
  wali_kelas_id: "",
  tahun_ajaran_id: "",
};

export default function Kelas() {
  const navigate = useNavigate();
  const [list, setList] = useState([]);
  const [guruList, setGuruList] = useState([]);
  const [tahunAjaranList, setTahunAjaranList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function fetchGuru() {
    const res = await api.get("/guru");
    setGuruList(res.data.data ?? res.data);
  }

  async function fetchTahunAjaran() {
    const res = await api.get("/tahun-ajaran");
    const data = res.data.data ?? res.data;
    setTahunAjaranList(data);
    return data;
  }

  async function fetchData() {
    setLoading(true);
    try {
      const res = await api.get("/kelas");
      setList(res.data.data ?? res.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    Promise.all([fetchGuru(), fetchTahunAjaran(), fetchData()]);
  }, []);

  function getDefaultTahunAjaranId(taList) {
    const aktif = taList.find((t) => t.is_aktif ?? t.isAktif);
    return aktif ? String(aktif.id) : taList[0] ? String(taList[0].id) : "";
  }

  function openCreate() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      tahun_ajaran_id: getDefaultTahunAjaranId(tahunAjaranList),
    });
    setError("");
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    // Backend serialize mengembalikan camelCase
    const waliKelasId = item.wali_kelas_id ?? item.waliKelasId ?? "";
    const tahunAjaranId =
      item.tahun_ajaran_id ?? item.tahunAjaranId ?? item.tahunAjaran?.id ?? "";
    setForm({
      nama_kelas: item.nama_kelas ?? item.namaKelas ?? "",
      tingkat: item.tingkat ?? "X",
      jurusan: item.jurusan || "",
      wali_kelas_id: waliKelasId ? String(waliKelasId) : "",
      tahun_ajaran_id: tahunAjaranId ? String(tahunAjaranId) : "",
    });
    setError("");
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...form,
        wali_kelas_id: form.wali_kelas_id || null,
      };
      if (editingId) {
        await api.put(`/kelas/${editingId}`, payload);
      } else {
        await api.post("/kelas", payload);
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || "Gagal menyimpan data kelas.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Hapus kelas ini?")) return;
    try {
      await api.delete(`/kelas/${id}`);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || "Gagal menghapus kelas.");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Data Kelas</h1>
          <p className="text-sm text-slate-500">
            Kelola kelas, wali kelas, dan lihat daftar murid.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          <Plus size={16} /> Tambah Kelas
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <p className="text-slate-400 col-span-3 text-center py-6">Memuat...</p>
        ) : list.length === 0 ? (
          <p className="text-slate-400 col-span-3 text-center py-6">Belum ada data.</p>
        ) : (
          list.map((item) => {
            // Backend kirim camelCase via serialize
            const namaKelas = item.nama_kelas ?? item.namaKelas;
            const jurusan = item.jurusan;
            const waliKelas = item.wali_kelas ?? item.waliKelas;
            const tahunAjaran = item.tahun_ajaran ?? item.tahunAjaran;

            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-800">{namaKelas}</h3>
                    <p className="text-xs text-slate-500">{jurusan || "Umum"}</p>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => openEdit(item)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <p className="mt-2 text-sm text-slate-600">
                  Wali kelas:{" "}
                  <span className="font-medium text-slate-800">
                    {waliKelas?.nama || "Belum ditentukan"}
                  </span>
                </p>

                {tahunAjaran && (
                  <p className="text-xs text-slate-400 mt-0.5">
                    {tahunAjaran.nama} — {tahunAjaran.semester}
                  </p>
                )}

                <button
                  onClick={() => navigate(`/kelas/${item.id}`)}
                  className="mt-3 flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline"
                >
                  <Users size={14} /> Detail & Kelola Siswa <ArrowRight size={13} />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Modal Tambah/Edit Kelas */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Kelas" : "Tambah Kelas"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nama Kelas
            </label>
            <input
              required
              value={form.nama_kelas}
              onChange={(e) => setForm({ ...form, nama_kelas: e.target.value })}
              placeholder="Contoh: X IPA 1"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Tingkat
              </label>
              <select
                value={form.tingkat}
                onChange={(e) => setForm({ ...form, tingkat: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="X">X</option>
                <option value="XI">XI</option>
                <option value="XII">XII</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Jurusan
              </label>
              <input
                value={form.jurusan}
                onChange={(e) => setForm({ ...form, jurusan: e.target.value })}
                placeholder="IPA / IPS / Keagamaan"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Tahun Ajaran
            </label>
            <select
              required
              value={form.tahun_ajaran_id}
              onChange={(e) => setForm({ ...form, tahun_ajaran_id: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">Pilih tahun ajaran</option>
              {tahunAjaranList.map((ta) => (
                <option key={ta.id} value={ta.id}>
                  {ta.nama} — {ta.semester}
                  {(ta.is_aktif ?? ta.isAktif) ? " (Aktif)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Wali Kelas
            </label>
            <select
              value={form.wali_kelas_id}
              onChange={(e) => setForm({ ...form, wali_kelas_id: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">Belum ditentukan</option>
              {guruList.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nama}
                </option>
              ))}
            </select>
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
