const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");

// Memverifikasi token JWT di header Authorization: Bearer <token>
// Menempelkan req.user = { id, role, nama, email, guruId? }
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ message: "Token tidak ditemukan." });
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ message: "Token tidak valid atau kedaluwarsa." });
    }

    const user = await prisma.user.findUnique({
      where: { id: BigInt(payload.sub) },
      include: { guru: true, siswa: true },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ message: "Akun tidak ditemukan atau nonaktif." });
    }

    req.user = {
      id: user.id,
      nama: user.nama,
      email: user.email,
      role: user.role,
      guruId: user.guru ? user.guru.id : null,
      siswaId: user.siswa ? user.siswa.id : null,
    };

    next();
  } catch (err) {
    next(err);
  }
}

// Middleware pembatas role, dipakai setelah authenticate.
// Contoh: requireRole("admin") atau requireRole("admin", "guru")
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Anda tidak memiliki akses untuk aksi ini." });
    }
    next();
  };
}

module.exports = { authenticate, requireRole };
