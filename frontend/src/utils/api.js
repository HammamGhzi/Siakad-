import axios from "axios";

// Ganti sesuai alamat backend (Laravel/Express/Node dsb) yang menyediakan REST API
// ke database MySQL siakad_alimadiwerna
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000/api",
});

// Sisipkan token JWT ke setiap request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("siakad_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Jika token kadaluarsa -> paksa logout & redirect ke login
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response && err.response.status === 401) {
      localStorage.removeItem("siakad_token");
      localStorage.removeItem("siakad_user");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export default api;
