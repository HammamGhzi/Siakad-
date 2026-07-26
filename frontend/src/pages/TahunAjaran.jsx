import { useEffect, useState } from "react";
import api from "../utils/api";
import Modal from "../components/Modal";
import {
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  ArrowUpCircle,
  CalendarDays,
  AlertTriangle,
  Users,
  ChevronRight,
} from "lucide-react";

// Label aksi pengecualian siswa
const AKSI_LABEL = {
  tinggal_kelas: { label: "Tinggal Kelas", color: "bg-amber-100 text-amber-700" },
  keluar: { label: "Keluar", color: "bg-red-100 text-red-700" },
  pindah: { label: "Pindah Sekolah", color: "bg-slate-100 text-slate-600" },
};

const emptyForm = {
  nama: "",
  semester: "Ganjil",
  tanggal_mulai: "",
  tanggal_selesai: "",
};

// Hasilkan nama tahun ajaran otomatis berdasarkan tahun sekarang
function generateNamaTahunAjaran() {
  const now = new Date();
  const bulan = now.getMonth() + 1; // 1-12
  // Tahun ajaran Indonesia: mulai Juli/Agustus
  const tahunMulai = bulan >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return `${tahunMulai}/${tahunMulai + 1}`;
}

function generateTanggalDefault(semester) {
  const namaTA = generateNamaTahunAjaran();
  const tahunMulai = parseInt(namaTA.split("/")[0]);
  if (semester === "Ganjil") {
    return {
      tanggal_mulai: `${tahunMulai}-07-15`,
      tanggal_selesai: `${tahunMulai}-12-20`,
    };
  } else {
    return {
      tanggal_mulai: `${tahunMulai + 1}-01-06`,
      tanggal_selesai: `${tahunMulai + 1}-06-20`,
    };
  }
}

export default function TahunAjaran() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Wizard naik kelas: step 1=preview, 2=pengecualian, 3=konfirmasi, 4=hasil
  const [naikKelasModal, setNaikKelasModal] = useState(false);
  const [naikKelasTarget, setNaikKelasTarget] = useState(null);
  const [wizardStep, setWizardStep] = useState(1);
  const [previewData, setPreviewData] = useState(null);   // data dari /siswa-preview
  const [previewLoading, setPreviewLoading] = useState(false);
  // pengecualian: { [siswa_id]: "tinggal_kelas"|"keluar"|"pindah" }
  const [pengecualian, setPengecualian] = useState({});
  const [naikKelasLoading, setNaikKelasLoading] = useState(false);
  const [naikKelasHasil, setNaikKelasHasil] = useState(null);

  async function fetchData() {
    setLoading(true);
    try {
      const res = await api.get("/tahun-ajaran");
      setList(res.data.data ?? res.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, []);

  function openCreate() {
    setEditingId(null);
    const nama = generateNamaTahunAjaran();
    const tanggal = generateTanggalDefault("Ganjil");
    setForm({ nama, semester: "Ganjil", ...tanggal });
    setError("");
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    const tanggalMulai = item.tanggal_mulai ?? item.tanggalMulai ?? "";
    const tanggalSelesai = item.tanggal_selesai ?? item.tanggalSelesai ?? "";
    setForm({
      nama: item.nama,
      semester: item.semester,
      tanggal_mulai: tanggalMulai ? tanggalMulai.slice(0, 10) : "",
      tanggal_selesai: tanggalSelesai ? tanggalSelesai.slice(0, 10) : "",
    });
    setError("");
    setModalOpen(true);
  }

  // Otomatis isi tanggal saat ganti semester di form
  function handleSemesterChange(e) {
    const semester = e.target.value;
    const tanggal = generateTanggalDefault(semester);
    setForm((prev) => ({ ...prev, semester, ...tanggal }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (editingId) {
        await api.put(`/tahun-ajaran/${editingId}`, form);
      } else {
        await api.post("/tahun-ajaran", form);
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || "Gagal menyimpan tahun ajaran.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAktifkan(id) {
    if (!confirm("Aktifkan tahun ajaran ini? Tahun ajaran lain akan dinonaktifkan.")) return;
    try {
      await api.put(`/tahun-ajaran/${id}/aktifkan`);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || "Gagal mengaktifkan tahun ajaran.");
    }
  }

  async function handleDelete(id) {
    if (!confirm("Hapus tahun ajaran ini?")) return;
    try {
      await api.delete(`/tahun-ajaran/${id}`);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || "Gagal menghapus tahun ajaran.");
    }
  }

  function openNaikKelas(item) {
    setNaikKelasTarget(item);
    setWizardStep(1);
    setPengecualian({});
    setPreviewData(null);
    setNaikKelasHasil(null);
    setNaikKelasModal(true);
    // Langsung fetch preview
    fetchPreview(item.id);
  }

  async function fetchPreview(targetId) {
    setPreviewLoading(true);
    try {
      const res = await api.get(`/tahun-ajaran/${targetId}/siswa-preview`);
      setPreviewData(res.data.data ?? res.data);
    } catch (err) {
      alert(err.response?.data?.message || "Gagal memuat data siswa.");
      setNaikKelasModal(false);
    } finally {
      setPreviewLoading(false);
    }
  }

  function togglePengecualian(siswaId, aksi) {
    const sid = String(siswaId);
    setPengecualian((prev) => {
      if (prev[sid] === aksi) {
        // klik aksi yang sama → hapus pengecualian (balik normal)
        const next = { ...prev };
        delete next[sid];
        return next;
      }
      return { ...prev, [sid]: aksi };
    });
  }

  async function handleNaikKelas() {
    if (!naikKelasTarget) return;
    setNaikKelasLoading(true);
    try {
      const pengecualianArr = Object.entries(pengecualian).map(([siswa_id, aksi]) => ({
        siswa_id,
        aksi,
      }));
      const res = await api.post(`/tahun-ajaran/${naikKelasTarget.id}/naik-kelas`, {
        pengecualian: pengecualianArr,
      });
      setNaikKelasHasil(res.data);
      setWizardStep(4);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || "Gagal memproses kenaikan kelas.");
      setNaikKelasModal(false);
    } finally {
      setNaikKelasLoading(false);
    }
  }

  function closeWizard() {
    setNaikKelasModal(false);
    setPreviewData(null);
    setPengecualian({});
    setNaikKelasHasil(null);
    setWizardStep(1);
  }

  // Hitung ringkasan pengecualian untuk step konfirmasi
  function hitungRingkasan() {
    const counts = { tinggal_kelas: 0, keluar: 0, pindah: 0 };
    Object.values(pengecualian).forEach((aksi) => { if (counts[aksi] !== undefined) counts[aksi]++; });
    return counts;
  }

  const tahunAktif = list.find((t) => t.is_aktif ?? t.isAktif);

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Tahun Ajaran</h1>
          <p className="text-sm text-slate-500">
            Kelola tahun ajaran dan proses kenaikan kelas siswa.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          <Plus size={16} /> Tambah Tahun Ajaran
        </button>
      </div>

      {/* Info tahun ajaran aktif */}
      {tahunAktif && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-emerald-800">
              Tahun Ajaran Aktif: {tahunAktif.nama} — {tahunAktif.semester}
            </p>
            <p className="text-xs text-emerald-600">
              {tahunAktif.tanggal_mulai
                ? new Date(tahunAktif.tanggal_mulai).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
                : ""}{" "}
              s/d{" "}
              {tahunAktif.tanggal_selesai
                ? new Date(tahunAktif.tanggal_selesai).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
                : ""}
            </p>
          </div>
        </div>
      )}

      {/* Tabel / List */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <p className="text-slate-400 text-center py-8">Memuat...</p>
        ) : list.length === 0 ? (
          <p className="text-slate-400 text-center py-8">Belum ada tahun ajaran.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-left">
                <th className="px-4 py-3 font-medium text-slate-600">Tahun Ajaran</th>
                <th className="px-4 py-3 font-medium text-slate-600">Semester</th>
                <th className="px-4 py-3 font-medium text-slate-600">Periode</th>
                <th className="px-4 py-3 font-medium text-slate-600">Status</th>
                <th className="px-4 py-3 font-medium text-slate-600 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {list.map((item) => {
                const isAktif = item.is_aktif ?? item.isAktif;
                const tanggalMulai = item.tanggal_mulai ?? item.tanggalMulai;
                const tanggalSelesai = item.tanggal_selesai ?? item.tanggalSelesai;
                return (
                  <tr key={item.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">
                      <div className="flex items-center gap-2">
                        <CalendarDays size={15} className="text-slate-400" />
                        {item.nama}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{item.semester}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">
                      {tanggalMulai
                        ? new Date(tanggalMulai).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
                        : "-"}{" "}
                      —{" "}
                      {tanggalSelesai
                        ? new Date(tanggalSelesai).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
                        : "-"}
                    </td>
                    <td className="px-4 py-3">
                      {isAktif ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 size={11} /> Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
                          Tidak Aktif
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {/* Tombol Naik Kelas: hanya untuk TA non-aktif (tujuan kenaikan) */}
                        {!isAktif && tahunAktif && (
                          <button
                            onClick={() => openNaikKelas(item)}
                            title="Proses Kenaikan Kelas ke Tahun Ajaran Ini"
                            className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-violet-600 hover:bg-violet-50"
                          >
                            <ArrowUpCircle size={14} /> Naik Kelas
                          </button>
                        )}
                        {/* Tombol Aktifkan */}
                        {!isAktif && (
                          <button
                            onClick={() => handleAktifkan(item.id)}
                            title="Aktifkan tahun ajaran ini"
                            className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                          >
                            <CheckCircle2 size={15} />
                          </button>
                        )}
                        <button
                          onClick={() => openEdit(item)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                        >
                          <Pencil size={14} />
                        </button>
                        {!isAktif && (
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Tambah/Edit */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Tahun Ajaran" : "Tambah Tahun Ajaran"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nama Tahun Ajaran
            </label>
            <input
              required
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              placeholder="Contoh: 2025/2026"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <p className="mt-1 text-xs text-slate-400">Format: YYYY/YYYY (contoh: 2025/2026)</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Semester
            </label>
            <select
              value={form.semester}
              onChange={handleSemesterChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Tanggal Mulai
              </label>
              <input
                type="date"
                required
                value={form.tanggal_mulai}
                onChange={(e) => setForm({ ...form, tanggal_mulai: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Tanggal Selesai
              </label>
              <input
                type="date"
                required
                value={form.tanggal_selesai}
                onChange={(e) => setForm({ ...form, tanggal_selesai: e.target.value })}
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

      {/* Modal Wizard Naik Kelas */}
      <Modal
        open={naikKelasModal}
        onClose={() => { if (!naikKelasLoading) closeWizard(); }}
        title="Proses Kenaikan Kelas"
        wide
      >
        {/* Step indicator (hanya tampil di step 1-3) */}
        {wizardStep < 4 && (
          <div className="flex items-center gap-2 mb-5">
            {["Preview Siswa", "Tandai Pengecualian", "Konfirmasi"].map((label, i) => {
              const step = i + 1;
              const active = wizardStep === step;
              const done = wizardStep > step;
              return (
                <div key={step} className="flex items-center gap-2">
                  <div className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold
                    ${done ? "bg-emerald-600 text-white" : active ? "bg-violet-600 text-white" : "bg-slate-200 text-slate-400"}`}>
                    {done ? "✓" : step}
                  </div>
                  <span className={`text-xs ${active ? "font-semibold text-slate-800" : "text-slate-400"}`}>{label}</span>
                  {i < 2 && <ChevronRight size={13} className="text-slate-300" />}
                </div>
              );
            })}
          </div>
        )}

        {/* ── STEP 1: Preview loading / daftar kelas+siswa ── */}
        {wizardStep === 1 && (
          <div className="space-y-4">
            {previewLoading ? (
              <div className="flex items-center justify-center py-10 text-slate-400 text-sm gap-2">
                <span className="animate-spin">⏳</span> Memuat data siswa...
              </div>
            ) : previewData ? (
              <>
                <p className="text-sm text-slate-600">
                  Data dari tahun ajaran aktif:{" "}
                  <span className="font-semibold text-slate-800">
                    {previewData.sumberTA?.nama} — {previewData.sumberTA?.semester}
                  </span>
                </p>
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {(previewData.kelas ?? []).map((kelas) => (
                    <div key={kelas.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-center gap-2 mb-2">
                        <Users size={13} className="text-slate-400" />
                        <span className="text-sm font-semibold text-slate-700">
                          {kelas.nama_kelas ?? kelas.namaKelas}
                        </span>
                        <span className="text-xs text-slate-400">
                          Tingkat {kelas.tingkat} · {(kelas.siswa ?? []).length} siswa aktif
                        </span>
                      </div>
                      {(kelas.siswa ?? []).length === 0 ? (
                        <p className="text-xs text-slate-400 italic">Tidak ada siswa aktif.</p>
                      ) : (
                        <p className="text-xs text-slate-500">
                          {(kelas.siswa ?? []).map((s) => s.nama).join(", ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button onClick={closeWizard} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">Batal</button>
                  <button
                    onClick={() => setWizardStep(2)}
                    className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700"
                  >
                    Lanjut <ChevronRight size={14} />
                  </button>
                </div>
              </>
            ) : null}
          </div>
        )}
        {/* ── STEP 2: Tandai pengecualian ── */}
        {wizardStep === 2 && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Klik tombol di samping nama siswa untuk menandai yang <strong>tidak naik kelas</strong>.
              Siswa tanpa tanda akan naik kelas normal (atau lulus untuk kelas XII).
            </p>
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {(previewData?.kelas ?? []).map((kelas) => (
                <div key={kelas.id} className="rounded-lg border border-slate-200 bg-white">
                  <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 border-b border-slate-100 rounded-t-lg">
                    <span className="text-xs font-bold text-slate-700">
                      {kelas.nama_kelas ?? kelas.namaKelas}
                    </span>
                    <span className="text-xs text-slate-400">Tingkat {kelas.tingkat}</span>
                    {kelas.tingkat === "XII" && (
                      <span className="ml-auto text-xs text-amber-600 font-medium">
                        Default: Lulus
                      </span>
                    )}
                  </div>
                  {(kelas.siswa ?? []).length === 0 ? (
                    <p className="px-3 py-2 text-xs text-slate-400 italic">Tidak ada siswa aktif.</p>
                  ) : (
                    <div className="divide-y divide-slate-50">
                      {(kelas.siswa ?? []).map((siswa) => {
                        const sid = String(siswa.id);
                        const aksi = pengecualian[sid];
                        return (
                          <div key={siswa.id} className="flex items-center gap-2 px-3 py-2">
                            <span className="flex-1 text-sm text-slate-800">{siswa.nama}</span>
                            <span className="text-xs text-slate-400 mr-1">{siswa.nis}</span>
                            {/* Tombol aksi */}
                            {["tinggal_kelas", "keluar", "pindah"].map((a) => (
                              <button
                                key={a}
                                onClick={() => togglePengecualian(siswa.id, a)}
                                className={`rounded-full px-2 py-0.5 text-xs font-medium border transition
                                  ${aksi === a
                                    ? AKSI_LABEL[a].color + " border-transparent"
                                    : "bg-white text-slate-400 border-slate-200 hover:border-slate-400"}`}
                              >
                                {AKSI_LABEL[a].label}
                              </button>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
            {Object.keys(pengecualian).length > 0 && (
              <p className="text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2">
                {Object.keys(pengecualian).length} siswa ditandai pengecualian
              </p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setWizardStep(1)} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">Kembali</button>
              <button
                onClick={() => setWizardStep(3)}
                className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700"
              >
                Lanjut <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Konfirmasi ── */}
        {wizardStep === 3 && (() => {
          const ring = hitungRingkasan();
          const totalSiswa = (previewData?.kelas ?? []).reduce((s, k) => s + (k.siswa?.length ?? 0), 0);
          const normalCount = totalSiswa - Object.keys(pengecualian).length;
          return (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3">
                <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
                <div className="text-sm text-amber-800">
                  <p className="font-semibold">Proses ini tidak bisa dibatalkan.</p>
                  <p className="text-xs mt-0.5">Pastikan data pengecualian sudah benar sebelum melanjutkan.</p>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5 text-sm">
                <p className="text-slate-600">
                  Naik kelas normal:{" "}
                  <span className="font-bold text-slate-800">{normalCount} siswa</span>
                </p>
                {ring.tinggal_kelas > 0 && (
                  <p className="text-amber-700">
                    Tinggal kelas: <span className="font-bold">{ring.tinggal_kelas} siswa</span>
                  </p>
                )}
                {ring.keluar > 0 && (
                  <p className="text-red-600">
                    Keluar: <span className="font-bold">{ring.keluar} siswa</span>
                  </p>
                )}
                {ring.pindah > 0 && (
                  <p className="text-slate-600">
                    Pindah sekolah: <span className="font-bold">{ring.pindah} siswa</span>
                  </p>
                )}
                <p className="pt-1 border-t border-slate-200 text-slate-500 text-xs">
                  Tahun ajaran aktif akan berubah ke:{" "}
                  <span className="font-semibold text-slate-700">
                    {naikKelasTarget?.nama} — {naikKelasTarget?.semester}
                  </span>
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  onClick={() => setWizardStep(2)}
                  disabled={naikKelasLoading}
                  className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                >
                  Kembali
                </button>
                <button
                  onClick={handleNaikKelas}
                  disabled={naikKelasLoading}
                  className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-60"
                >
                  {naikKelasLoading ? "Memproses..." : "Ya, Proses Sekarang"}
                </button>
              </div>
            </div>
          );
        })()}

        {/* ── STEP 4: Hasil ── */}
        {wizardStep === 4 && naikKelasHasil && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3">
              <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
              <p className="text-sm font-semibold text-emerald-800">{naikKelasHasil.message}</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 space-y-1.5 text-sm">
              <p className="text-slate-700">
                Naik kelas: <span className="font-bold text-violet-700">{naikKelasHasil.laporan?.naikKelas ?? 0}</span> siswa
              </p>
              <p className="text-slate-700">
                Lulus: <span className="font-bold text-emerald-700">{naikKelasHasil.laporan?.lulusSiswa ?? 0}</span> siswa
              </p>
              {(naikKelasHasil.laporan?.tinggalKelas ?? 0) > 0 && (
                <p className="text-amber-700">
                  Tinggal kelas: <span className="font-bold">{naikKelasHasil.laporan.tinggalKelas}</span> siswa
                </p>
              )}
              {(naikKelasHasil.laporan?.keluarSiswa ?? 0) > 0 && (
                <p className="text-red-600">
                  Keluar: <span className="font-bold">{naikKelasHasil.laporan.keluarSiswa}</span> siswa
                </p>
              )}
              {(naikKelasHasil.laporan?.pindahSiswa ?? 0) > 0 && (
                <p className="text-slate-600">
                  Pindah: <span className="font-bold">{naikKelasHasil.laporan.pindahSiswa}</span> siswa
                </p>
              )}
              <p className="text-slate-600">
                Kelas baru dibuat: <span className="font-bold">{naikKelasHasil.laporan?.kelasBaruDibuat ?? 0}</span> kelas
              </p>
            </div>
            <p className="text-xs text-slate-500">
              Tahun ajaran <span className="font-semibold text-slate-700">{naikKelasTarget?.nama} — {naikKelasTarget?.semester}</span> sekarang aktif.
              Siswa pindahan baru bisa ditambahkan lewat menu Data Siswa.
            </p>
            <div className="flex justify-end">
              <button
                onClick={closeWizard}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Selesai
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
