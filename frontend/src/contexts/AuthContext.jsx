import { createContext, useContext, useEffect, useState } from "react";
import api from "../utils/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("siakad_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // validasi token ke backend saat pertama kali app dibuka
    const token = localStorage.getItem("siakad_token");
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get("/auth/me")
      .then((res) => {
        setUser(res.data);
        localStorage.setItem("siakad_user", JSON.stringify(res.data));
      })
      .catch(() => {
        localStorage.removeItem("siakad_token");
        localStorage.removeItem("siakad_user");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const res = await api.post("/auth/login", { email, password });
    const { token, user: userData } = res.data;
    localStorage.setItem("siakad_token", token);
    localStorage.setItem("siakad_user", JSON.stringify(userData));
    setUser(userData);
    return userData;
  }

  function logout() {
    localStorage.removeItem("siakad_token");
    localStorage.removeItem("siakad_user");
    setUser(null);
  }

  async function updateProfile(payload) {
    // payload: { nama?, email?, password_lama?, password_baru? }
    const res = await api.put("/auth/profile", payload);
    setUser(res.data);
    localStorage.setItem("siakad_user", JSON.stringify(res.data));
    return res.data;
  }

  const value = {
    user,
    loading,
    login,
    logout,
    updateProfile,
    isAdmin: user?.role === "admin",
    isGuru: user?.role === "guru",
    isSiswa: user?.role === "siswa",
    isWaliKelas: !!user?.kelas_wali_id, // backend menyertakan field ini pada /auth/me jika guru adalah wali kelas
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}
