import { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { CheckCircle2 } from "lucide-react";

export default function Pengaturan() {
  const { user, updateProfile } = useAuth();

  const [profileForm, setProfileForm] = useState({
    nama: user?.nama || "",
    email: user?.email || "",
  });
  const [passwordForm, setPasswordForm] = useState({
    password_lama: "",
    password_baru: "",
    konfirmasi_password: "",
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [msgProfile, setMsgProfile] = useState(null);
  const [msgPassword, setMsgPassword] = useState(null);

  async function handleProfileSubmit(e) {
    e.preventDefault();
    setSavingProfile(true);
    setMsgProfile(null);
    try {
      await updateProfile(profileForm);
      setMsgProfile({ type: "success", text: "Profil berhasil diperbarui." });
    } catch (err) {
      setMsgProfile({
        type: "error",
        text: err.response?.data?.message || "Gagal memperbarui profil.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    setMsgPassword(null);

    if (passwordForm.password_baru !== passwordForm.konfirmasi_password) {
      setMsgPassword({ type: "error", text: "Konfirmasi kata sandi tidak cocok." });
      return;
    }

    setSavingPassword(true);
    try {
      await updateProfile({
        password_lama: passwordForm.password_lama,
        password_baru: passwordForm.password_baru,
      });
      setMsgPassword({ type: "success", text: "Kata sandi berhasil diubah." });
      setPasswordForm({
        password_lama: "",
        password_baru: "",
        konfirmasi_password: "",
      });
    } catch (err) {
      setMsgPassword({
        type: "error",
        text: err.response?.data?.message || "Gagal mengubah kata sandi.",
      });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="max-w-lg">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Pengaturan Akun</h1>
        <p className="text-sm text-slate-500">
          Ubah nama, email, dan kata sandi akun Anda.
        </p>
      </div>

      {/* Form Profil / Email */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 mb-6">
        <h2 className="font-semibold text-slate-800 mb-4">Informasi Akun</h2>
        <form onSubmit={handleProfileSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nama
            </label>
            <input
              required
              value={profileForm.nama}
              onChange={(e) =>
                setProfileForm({ ...profileForm, nama: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={profileForm.email}
              onChange={(e) =>
                setProfileForm({ ...profileForm, email: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {msgProfile && (
            <p
              className={`flex items-center gap-2 text-sm rounded-lg px-3 py-2 ${
                msgProfile.type === "success"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {msgProfile.type === "success" && <CheckCircle2 size={15} />}
              {msgProfile.text}
            </p>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {savingProfile ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </form>
      </div>

      {/* Form Ganti Password */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-800 mb-4">Ubah Kata Sandi</h2>
        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Kata Sandi Lama
            </label>
            <input
              type="password"
              required
              value={passwordForm.password_lama}
              onChange={(e) =>
                setPasswordForm({ ...passwordForm, password_lama: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Kata Sandi Baru
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={passwordForm.password_baru}
              onChange={(e) =>
                setPasswordForm({ ...passwordForm, password_baru: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Konfirmasi Kata Sandi Baru
            </label>
            <input
              type="password"
              required
              value={passwordForm.konfirmasi_password}
              onChange={(e) =>
                setPasswordForm({
                  ...passwordForm,
                  konfirmasi_password: e.target.value,
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {msgPassword && (
            <p
              className={`flex items-center gap-2 text-sm rounded-lg px-3 py-2 ${
                msgPassword.type === "success"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {msgPassword.type === "success" && <CheckCircle2 size={15} />}
              {msgPassword.text}
            </p>
          )}

          <button
            type="submit"
            disabled={savingPassword}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {savingPassword ? "Menyimpan..." : "Ubah Kata Sandi"}
          </button>
        </form>
      </div>
    </div>
  );
}
