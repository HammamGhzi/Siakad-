import { useEffect, useState } from "react";
import api from "../utils/api";
import { useAuth } from "../contexts/AuthContext";
import { School, Users } from "lucide-react";

export default function KelasSaya() {
  const { user } = useAuth();
  const [kelas, setKelas] = useState(null);
  const [siswaList, setSiswaList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        // Ambil detail kelas wali dari backend
        const kelasRes = await api.get("/kelas-saya");
        const kelasData = kelasRes.data.data ?? kelasRes.data;
        setKelas(kelasData);

        // Ambil daftar siswa di kelas tersebut
        if (kelasData?.id) {
          const siswaRes = await api.get(`/kelas/${kelasData.id}/siswa`);
          setSiswaList(siswaRes.data.data ?? siswaRes.data);
        }
      } catch {
        setKelas(null);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return <p className="text-slate-400 text-center py-10">Memuat...</p>;
  }

  if (!kelas) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <School size={36} className="mx-auto text-slate-300 mb-3" />
        <p className="text-slate-500 font-medium">Anda belum ditugaskan sebagai wali kelas.</p>
        <p className="text-sm text-slate-400 mt-1">Hubungi admin untuk penetapan wali kelas.</p>
      </div>
    );
  }

  const namaKelas = kelas.nama_kelas ?? kelas.namaKelas;
  const tingkat = kelas.tingkat;
  const jurusan = kelas.jurusan;
  const tahunAjaran = kelas.tahun_ajaran ?? kelas.tahunAjaran;

  return (
    <div>
      {/* Header info kelas */}
      <div className="mb-5">
        <h1 className="text-xl font-bold text-slate-800">Kelas Saya</h1>
      </div>

      {/* Card info kelas */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 mb-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
            <School size={20} className="text-emerald-700" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">{namaKelas}</h2>
            <p className="text-sm text-slate-500">
              {tingkat && `Tingkat ${tingkat}`}
              {jurusan && ` · ${jurusan}`}
              {tahunAjaran && ` · ${tahunAjaran.nama ?? tahunAjaran} ${tahunAjaran.semester ?? ""}`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
          <div>
            <p className="text-xs text-slate-400 mb-0.5">Wali Kelas</p>
            <p className="text-sm font-medium text-slate-800">{user?.nama ?? "-"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400 mb-0.5">Jumlah Siswa</p>
            <p className="text-sm font-medium text-slate-800">
              {siswaList.length} siswa
            </p>
          </div>
        </div>
      </div>

      {/* Daftar siswa */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
          <Users size={16} className="text-emerald-600" />
          <h3 className="font-semibold text-slate-800">Daftar Siswa</h3>
          <span className="ml-auto text-xs text-slate-400">{siswaList.length} siswa aktif</span>
        </div>

        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 text-left font-medium w-10">No</th>
              <th className="px-4 py-3 text-left font-medium">NIS</th>
              <th className="px-4 py-3 text-left font-medium">Nama Lengkap</th>
              <th className="px-4 py-3 text-left font-medium">Jenis Kelamin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {siswaList.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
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
                      {jk === "L" ? "Laki-laki" : jk === "P" ? "Perempuan" : "-"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
