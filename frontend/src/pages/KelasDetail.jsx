import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../utils/api";
import Modal from "../components/Modal";
import {
  ArrowLeft,
  School,
  Users,
  UserPlus,
  ArrowRightLeft,
  UserMinus,
  Trash2,
  Search,
} from "lucide-react";

const STATUS_COLOR = {
  Aktif: "bg-emerald-50 text-emerald-700",
  Lulus: "bg-blue-50 text-blue-700",
  Pindah: "bg-amber-50 text-amber-700",
  Keluar: "bg-red-50 text-red-700",
};

export default function KelasDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [kelas, setKelas] = useState(null);
  const [siswaList, setSiswaList] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal tambah pindahan
  const [tambahOpen, setTambahOpen] = useState(false);
  const [siswaLuar, setSiswaLuar] = useState([]); // siswa tanpa kelas
  const [searchLuar, setSearchLuar] = useState("");
  const [selectedSiswaIds, setSelectedSiswaIds] = useState([]);
  const [savingTambah, setSavingTambah] = useState(false);

  // Modal pindah kelas
  const [pindahOpen, setPindahOpen] = useState(false);
  const [pindahTarget, setPindahTarget] = useState(null); // siswa yang akan dipindah
  const [pindahKelasId, setPindahKelasId] = useState("");
  const [savingPindah, setSavingPindah] = useState(false);

  // Modal ubah status (keluar / tidak naik)
  const [statusOpen, setStatusOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState(null);
  const [statusBaru, setStatusBaru] = useState("Keluar");
  const [savingStatus, setSavingStatus] = useState(false);

  // Konfirmasi hapus permanen
  const [hapusTarget, setHapusTarget] = useState(null);
  const [savingHapus, setSavingHapus] = useState(false);

  const [error, setError] = useState("");

  // ─── Fetch data ───────────────────────────────────────────────────────────
  const fetchKelas = useCallback(async () => {
    const res = await api.get(`/kelas`);
    const list = res.data.data ?? res.data;
    const found = list.find((k) => String(k.id) === String(id));
    setKelas(found ?? null);
    setKelasList(list.filter((k) => String(k.id) !== String(id)));
  }, [id]);

  const fetchSiswa = useCallback(async () => {
    const res = await api.get(`/kelas/${id}/siswa`);
    setSiswaList(res.data.data ?? res.data);
  }, [id]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchKelas(), fetchSiswa()]).finally(() => setLoading(false));
  }, [fetchKelas, fetchSiswa]);

  // ─── Tambah siswa pindahan ────────────────────────────────────────────────
  async function openTambah() {
    setSelectedSiswaIds([]);
    setSearchLuar("");
    setError("");
    // Fetch siswa yang belum punya kelas
    const res = await api.get("/siswa/tanpa-kelas");
    setSiswaLuar(res.data.data ?? res.data);
    setTambahOpen(true);
  }

  function toggleSiswa(siswaId) {
    setSelectedSiswaIds((prev) =>
      prev.includes(siswaId) ? prev.filter((x) => x !== siswaId) : [...prev, siswaId]
    );
  }

  async function handleTambahSiswa() {
    if (selectedSiswaIds.length === 0) return;
    setSavingTambah(true);
    setError("");
    try {
      // Pindahkan semua siswa terpilih ke kelas ini
      await Promise.all(
        selectedSiswaIds.map((sid) =>
          api.put(`/siswa/${sid}/pindah-kelas`, { kelas_id: id })
        )
      );
      setTambahOpen(false);
      fetchSiswa();
    } catch {
      setError("Gagal menambahkan siswa. Coba lagi.");
    } finally {
      setSavingTambah(false);
    }
  }

  const siswaLuarFiltered = siswaLuar.filter((s) =>
    searchLuar
      ? s.nama?.toLowerCase().includes(searchLuar.toLowerCase()) ||
        s.nis?.toLowerCase().includes(searchLuar.toLowerCase())
      : true
  );

  // ─── Pindah kelas ─────────────────────────────────────────────────────────
  function openPindah(siswa) {
    setPindahTarget(siswa);
    setPindahKelasId("");
    setError("");
    setPindahOpen(true);
  }

  async function handlePindahKelas() {
    if (!pindahKelasId) return;
    setSavingPindah(true);
    setError("");
    try {
      await api.put(`/siswa/${pindahTarget.id}/pindah-kelas`, {
        kelas_id: pindahKelasId,
      });
      setPindahOpen(false);
      fetchSiswa();
    } catch {
      setError("Gagal memindahkan siswa.");
    } finally {
      setSavingPindah(false);
    }
  }

  // ─── Ubah status (keluar / tidak naik) ───────────────────────────────────
  function openStatus(siswa, defaultStatus = "Keluar") {
    setStatusTarget(siswa);
    setStatusBaru(defaultStatus);
    setError("");
    setStatusOpen(true);
  }

  async function handleUbahStatus() {
    setSavingStatus(true);
    setError("");
    try {
      // Ubah status siswa; jika Keluar/Pindah lepaskan dari kelas
      const keluarDariKelas = ["Keluar", "Pindah"].includes(statusBaru);
      await api.put(`/siswa/${statusTarget.id}`, {
        status: statusBaru,
        ...(keluarDariKelas ? { kelas_id: null } : {}),
      });
      setStatusOpen(false);
      fetchSiswa();
    } catch {
      setError("Gagal mengubah status siswa.");
    } finally {
      setSavingStatus(false);
    }
  }

  // ─── Hapus permanen ───────────────────────────────────────────────────────
  async function handleHapus(siswa) {
    if (!hapusTarget) return;
    setSavingHapus(true);
    try {
      await api.delete(`/siswa/${siswa.id}`);
      setHapusTarget(null);
      fetchSiswa();
    } catch {
      alert("Gagal menghapus siswa.");
    } finally {
      setSavingHapus(false);
    }
  }

  // ─── Render ───────────────────────────────────────────────────────────────
  if (loading) {
    return <p className="text-slate-400 text-center py-10">Memuat...</p>;
  }

  if (!kelas) {
    return (
      <div className="text-center py-10">
        <p className="text-slate-500">Kelas tidak ditemukan.</p>
        <button
          onClick={() => navigate("/kelas")}
          className="mt-3 text-sm text-emerald-600 hover:underline"
        >
          ← Kembali ke Data Kelas
        </button>
      </div>
    );
  }

  const namaKelas = kelas.nama_kelas ?? kelas.namaKelas;
  const waliKelas = kelas.wali_kelas ?? kelas.waliKelas;
  const tahunAjaran = kelas.tahun_ajaran ?? kelas.tahunAjaran;

  return (
    <div>
      {/* ── Header ── */}
      <div className="mb-5">
        <button
          onClick={() => navigate("/kelas")}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3"
        >
          <ArrowLeft size={15} /> Kembali ke Data Kelas
        </button>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
              <School size={20} className="text-emerald-700" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800">{namaKelas}</h1>
              <p className="text-sm text-slate-500">
                {kelas.tingkat && `Tingkat ${kelas.tingkat}`}
                {kelas.jurusan && ` · ${kelas.jurusan}`}
                {tahunAjaran && ` · ${tahunAjaran.nama} ${tahunAjaran.semester}`}
              </p>
            </div>
          </div>
          <button
            onClick={openTambah}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <UserPlus size={15} /> Tambah Siswa Pindahan
          </button>
        </div>
      </div>

      {/* ── Info Kelas ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-400 mb-0.5">Wali Kelas</p>
          <p className="text-sm font-semibold text-slate-800">
            {waliKelas?.nama ?? "Belum ditentukan"}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-400 mb-0.5">Jumlah Siswa Aktif</p>
          <p className="text-sm font-semibold text-slate-800">
            {siswaList.filter((s) => s.status === "Aktif").length} siswa
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-400 mb-0.5">Total Terdaftar</p>
          <p className="text-sm font-semibold text-slate-800">{siswaList.length} siswa</p>
        </div>
      </div>

      {/* ── Tabel Siswa ── */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
          <Users size={16} className="text-emerald-600" />
          <h3 className="font-semibold text-slate-800">Daftar Siswa</h3>
        </div>

        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 text-left font-medium w-8">No</th>
              <th className="px-4 py-3 text-left font-medium">NIS</th>
              <th className="px-4 py-3 text-left font-medium">Nama</th>
              <th className="px-4 py-3 text-left font-medium">L/P</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {siswaList.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                  Belum ada siswa di kelas ini.
                </td>
              </tr>
            ) : (
              siswaList.map((s, idx) => {
                const jk = s.jenis_kelamin ?? s.jenisKelamin;
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-400 text-xs">{idx + 1}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{s.nis}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{s.nama}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {jk === "L" ? "L" : jk === "P" ? "P" : "-"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          STATUS_COLOR[s.status] ?? "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        {/* Pindah kelas */}
                        <button
                          onClick={() => openPindah(s)}
                          title="Pindah ke kelas lain"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                        >
                          <ArrowRightLeft size={14} />
                        </button>
                        {/* Ubah status */}
                        <button
                          onClick={() => openStatus(s)}
                          title="Ubah status (keluar / tidak naik)"
                          className="rounded-lg p-1.5 text-amber-500 hover:bg-amber-50"
                        >
                          <UserMinus size={14} />
                        </button>
                        {/* Hapus permanen */}
                        <button
                          onClick={() => setHapusTarget(s)}
                          title="Hapus permanen"
                          className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                        >
                          <Trash2 size={14} />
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

      {/* ══════════════════════════════════════════════
          MODAL: Tambah Siswa Pindahan
      ══════════════════════════════════════════════ */}
      <Modal
        open={tambahOpen}
        onClose={() => setTambahOpen(false)}
        title="Tambah Siswa Pindahan"
        wide
      >
        <p className="text-sm text-slate-500 mb-3">
          Pilih siswa yang belum memiliki kelas untuk dimasukkan ke kelas ini.
        </p>

        {/* Search */}
        <div className="relative mb-3">
          <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            value={searchLuar}
            onChange={(e) => setSearchLuar(e.target.value)}
            placeholder="Cari nama / NIS..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="border border-slate-200 rounded-lg overflow-hidden max-h-60 overflow-y-auto mb-4">
          {siswaLuarFiltered.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">
              {searchLuar
                ? "Tidak ada siswa yang cocok."
                : "Semua siswa sudah memiliki kelas."}
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 sticky top-0">
                <tr>
                  <th className="px-3 py-2 w-8"></th>
                  <th className="px-3 py-2 text-left font-medium text-slate-600">NIS</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-600">Nama</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-600">L/P</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {siswaLuarFiltered.map((s) => {
                  const checked = selectedSiswaIds.includes(s.id);
                  const jk = s.jenis_kelamin ?? s.jenisKelamin;
                  return (
                    <tr
                      key={s.id}
                      onClick={() => toggleSiswa(s.id)}
                      className={`cursor-pointer ${
                        checked ? "bg-emerald-50" : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSiswa(s.id)}
                          className="accent-emerald-600"
                        />
                      </td>
                      <td className="px-3 py-2 font-mono text-xs text-slate-600">{s.nis}</td>
                      <td className="px-3 py-2 font-medium text-slate-800">{s.nama}</td>
                      <td className="px-3 py-2 text-slate-600">{jk === "L" ? "L" : "P"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {selectedSiswaIds.length > 0 && (
          <p className="text-xs text-emerald-600 mb-3">
            {selectedSiswaIds.length} siswa dipilih
          </p>
        )}

        {error && (
          <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2 mb-3">{error}</p>
        )}

        <div className="flex justify-end gap-2">
          <button
            onClick={() => setTambahOpen(false)}
            className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
          >
            Batal
          </button>
          <button
            onClick={handleTambahSiswa}
            disabled={savingTambah || selectedSiswaIds.length === 0}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {savingTambah
              ? "Menyimpan..."
              : `Masukkan ${selectedSiswaIds.length || ""} Siswa`}
          </button>
        </div>
      </Modal>

      {/* ══════════════════════════════════════════════
          MODAL: Pindah Kelas
      ══════════════════════════════════════════════ */}
      <Modal
        open={pindahOpen}
        onClose={() => setPindahOpen(false)}
        title="Pindah Kelas"
      >
        {pindahTarget && (
          <>
            <p className="text-sm text-slate-600 mb-4">
              Pindahkan{" "}
              <span className="font-semibold text-slate-800">{pindahTarget.nama}</span> ke
              kelas:
            </p>
            <select
              value={pindahKelasId}
              onChange={(e) => setPindahKelasId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 mb-4"
            >
              <option value="">Pilih kelas tujuan</option>
              {kelasList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kelas ?? k.namaKelas}
                </option>
              ))}
            </select>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2 mb-3">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPindahOpen(false)}
                className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                onClick={handlePindahKelas}
                disabled={savingPindah || !pindahKelasId}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {savingPindah ? "Memindahkan..." : "Pindahkan"}
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* ══════════════════════════════════════════════
          MODAL: Ubah Status
      ══════════════════════════════════════════════ */}
      <Modal
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        title="Ubah Status Siswa"
      >
        {statusTarget && (
          <>
            <p className="text-sm text-slate-600 mb-4">
              Ubah status{" "}
              <span className="font-semibold text-slate-800">{statusTarget.nama}</span>:
            </p>

            <div className="space-y-2 mb-4">
              {[
                {
                  value: "Keluar",
                  label: "Keluar",
                  desc: "Siswa dikeluarkan / drop out. Dilepas dari kelas.",
                  color: "border-red-300 bg-red-50",
                },
                {
                  value: "Pindah",
                  label: "Pindah Sekolah",
                  desc: "Siswa pindah ke sekolah lain. Dilepas dari kelas.",
                  color: "border-amber-300 bg-amber-50",
                },
                {
                  value: "Aktif",
                  label: "Tidak Naik Kelas (Aktif)",
                  desc: "Tetap aktif di kelas ini, akan dikelola ulang saat kenaikan kelas.",
                  color: "border-slate-300 bg-slate-50",
                },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer ${
                    statusBaru === opt.value
                      ? opt.color
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="status_baru"
                    value={opt.value}
                    checked={statusBaru === opt.value}
                    onChange={() => setStatusBaru(opt.value)}
                    className="mt-0.5 accent-emerald-600"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-800">{opt.label}</p>
                    <p className="text-xs text-slate-500">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2 mb-3">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setStatusOpen(false)}
                className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                onClick={handleUbahStatus}
                disabled={savingStatus}
                className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-60"
              >
                {savingStatus ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* ══════════════════════════════════════════════
          MODAL: Konfirmasi Hapus Permanen
      ══════════════════════════════════════════════ */}
      <Modal
        open={!!hapusTarget}
        onClose={() => setHapusTarget(null)}
        title="Hapus Siswa Permanen"
      >
        {hapusTarget && (
          <>
            <div className="rounded-lg bg-red-50 border border-red-200 p-4 mb-4">
              <p className="text-sm font-semibold text-red-700 mb-1">Peringatan!</p>
              <p className="text-sm text-red-600">
                Data siswa <span className="font-bold">{hapusTarget.nama}</span> (NIS:{" "}
                {hapusTarget.nis}) akan dihapus <span className="font-bold">permanen</span>{" "}
                beserta seluruh riwayat presensinya. Tindakan ini tidak bisa dibatalkan.
              </p>
            </div>
            <p className="text-sm text-slate-600 mb-4">
              Jika siswa keluar atau pindah sekolah, disarankan menggunakan{" "}
              <span className="font-medium">Ubah Status</span> agar data tetap tersimpan.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setHapusTarget(null)}
                className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                onClick={() => handleHapus(hapusTarget)}
                disabled={savingHapus}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {savingHapus ? "Menghapus..." : "Hapus Permanen"}
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
