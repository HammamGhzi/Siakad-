import { useEffect, useState } from "react";
import api from "../utils/api";
import Modal from "../components/Modal";
import { Plus, Pencil, Trash2, Search, UserCheck, UserX, KeyRound } from "lucide-react";

const emptyForm = {
  nis: "",
  nisn: "",
  nama: "",
  email: "",
  password: "",
  jenis_kelamin: "L",
  tempat_lahir: "",
  tanggal_lahir: "",
  alamat: "",
  nama_ortu: "",
  no_hp_ortu: "",
  kelas_id: "",
  status: "Aktif",
};

const STATUS_SISWA_COLOR = {
  Aktif: "bg-emerald-50 text-emerald-700",
  Lulus: "bg-blue-50 text-blue-700",
  Pindah: "bg-amber-50 text-amber-700",
  Keluar: "bg-red-50 text-red-700",
};

export default function Siswa() {
  const [list, setList] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterKelas, setFilterKelas] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function fetchKelas() {
    try {
      const res = await api.get("/kelas");
      setKelasList(res.data.data ?? res.data);
    } catch { setKelasList([]); }
  }

  async function fetchData() {
    setLoading(true);
    try {
      const res = await api.get("/siswa");
      let data = res.data.data ?? res.data;
      // Filter di frontend (backend belum support query search)
      if (search) {
        const q = search.toLowerCase();
        data = data.filter(
          (s) =>
            s.nama?.toLowerCase().includes(q) ||
            s.nis?.toLowerCase().includes(q) ||
            s.nisn?.toLowerCase().includes(q)
        );
      }
      if (filterKelas) {
        data = data.filter((s) => String(s.kelas_id ?? s.kelasId) === String(filterKelas));
      }
      setList(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchKelas(); }, []);

  useEffect(() => {
    const t = setTimeout(fetchData, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, filterKelas]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({
      nis: item.nis ?? "",
      nisn: item.nisn ?? "",
      nama: item.nama ?? "",
      email: item.user?.email ?? "",
      password: "", // kosong - hanya diisi kalau mau ganti password
      jenis_kelamin: item.jenis_kelamin ?? "L",
      tempat_lahir: item.tempat_lahir ?? "",
      tanggal_lahir: item.tanggal_lahir
        ? String(item.tanggal_lahir).slice(0, 10)
        : "",
      alamat: item.alamat ?? "",
      nama_ortu: item.nama_ortu ?? "",
      no_hp_ortu: item.no_hp_ortu ?? "",
      kelas_id: String(item.kelas_id ?? item.kelasId ?? ""),
      status: item.status ?? "Aktif",
    });
    setError("");
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      // Buat payload - hapus password kosong saat edit agar tidak overwrite
      const payload = { ...form };
      if (editingId && !payload.password) delete payload.password;
      if (!payload.email) delete payload.email;

      if (editingId) {
        await api.put(`/siswa/${editingId}`, payload);
      } else {
        await api.post("/siswa", payload);
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || "Gagal menyimpan data siswa.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id, nama) {
    if (!confirm(`Hapus siswa "${nama}"? Data presensinya juga akan terhapus.`)) return;
    try {
      await api.delete(`/siswa/${id}`);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || "Gagal menghapus siswa.");
    }
  }

  // Hitung jumlah per status
  const totalAktif = list.filter((s) => s.status === "Aktif").length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Data Siswa</h1>
          <p className="text-sm text-slate-500">
            Kelola data siswa beserta akun login.{" "}
            <span className="text-emerald-600 font-medium">{totalAktif} siswa aktif</span>
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          <Plus size={16} /> Tambah Siswa
        </button>
      </div>

      {/* Filter & Pencarian */}
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama / NIS / NISN..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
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
      </div>

      {/* Tabel */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 text-left font-medium">NIS</th>
              <th className="px-4 py-3 text-left font-medium">Nama Lengkap</th>
              <th className="px-4 py-3 text-left font-medium">Kelas</th>
              <th className="px-4 py-3 text-left font-medium">Email Login</th>
              <th className="px-4 py-3 text-left font-medium">Akun</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                  Memuat...
                </td>
              </tr>
            ) : list.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                  Belum ada data siswa.
                </td>
              </tr>
            ) : (
              list.map((item) => {
                const namaKelas = item.kelas?.nama_kelas ?? item.kelas?.namaKelas ?? "-";
                const emailLogin = item.user?.email ?? "-";
                const akunAktif = item.user?.isActive ?? item.user?.is_active;

                return (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {item.nis}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{item.nama}</p>
                      {item.nisn && (
                        <p className="text-xs text-slate-400">NISN: {item.nisn}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{namaKelas}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {emailLogin !== "-" ? (
                        <span className="font-mono">{emailLogin}</span>
                      ) : (
                        <span className="text-slate-300 italic">belum ada</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {item.user ? (
                        akunAktif ? (
                          <span className="flex items-center gap-1 text-xs text-emerald-600">
                            <UserCheck size={14} /> Aktif
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs text-red-500">
                            <UserX size={14} /> Nonaktif
                          </span>
                        )
                      ) : (
                        <span className="text-xs text-slate-300 italic">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          STATUS_SISWA_COLOR[item.status] ?? "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEdit(item)}
                          title="Edit data siswa"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id, item.nama)}
                          title="Hapus siswa"
                          className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                        >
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

      {/* Modal Tambah / Edit Siswa */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Data Siswa" : "Tambah Siswa Baru"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* === Identitas Siswa === */}
          <div>
            <p className="text-xs font-semibold uppercase text-slate-400 mb-2">Identitas</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">NIS *</label>
                <input
                  required
                  value={form.nis}
                  onChange={(e) => setForm({ ...form, nis: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">NISN</label>
                <input
                  value={form.nisn}
                  onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="col-span-1 sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap *</label>
                <input
                  required
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Jenis Kelamin *</label>
                <select
                  value={form.jenis_kelamin}
                  onChange={(e) => setForm({ ...form, jenis_kelamin: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Kelas</label>
                <select
                  value={form.kelas_id}
                  onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">Belum ditentukan</option>
                  {kelasList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_kelas ?? k.namaKelas}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tempat Lahir</label>
                <input
                  value={form.tempat_lahir}
                  onChange={(e) => setForm({ ...form, tempat_lahir: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tanggal Lahir</label>
                <input
                  type="date"
                  value={form.tanggal_lahir}
                  onChange={(e) => setForm({ ...form, tanggal_lahir: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Orang Tua</label>
                <input
                  value={form.nama_ortu}
                  onChange={(e) => setForm({ ...form, nama_ortu: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">No. HP Orang Tua</label>
                <input
                  value={form.no_hp_ortu}
                  onChange={(e) => setForm({ ...form, no_hp_ortu: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="col-span-1 sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">Alamat</label>
                <textarea
                  value={form.alamat}
                  onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  rows={2}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              {editingId && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Status Siswa</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Lulus">Lulus</option>
                    <option value="Pindah">Pindah</option>
                    <option value="Keluar">Keluar</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* === Akun Login === */}
          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold uppercase text-slate-400 mb-2 flex items-center gap-1">
              <KeyRound size={12} /> Akun Login Siswa
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="col-span-1 sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder={`${form.nis || "nis"}@siswa.sch.id (default jika kosong)`}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Kosongkan untuk menggunakan email default: NIS@siswa.sch.id
                </p>
              </div>
              <div className="col-span-1 sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  {editingId ? "Password Baru (opsional)" : "Password"}
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={editingId ? "Kosongkan jika tidak ingin ganti" : "Default: NIS siswa"}
                  minLength={editingId ? undefined : 0}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                {!editingId && (
                  <p className="mt-1 text-xs text-slate-400">
                    Kosongkan untuk menggunakan password default: NIS siswa
                  </p>
                )}
              </div>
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
              {saving ? "Menyimpan..." : editingId ? "Simpan Perubahan" : "Tambah Siswa"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
