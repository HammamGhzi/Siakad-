const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { z } = require("zod");
const rateLimit = require("express-rate-limit");
const prisma = require("../config/prisma");
const { authenticate } = require("../middleware/auth");
const { serialize } = require("../utils/serialize");

const router = express.Router();

// Batasi percobaan login untuk mencegah brute force
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { message: "Terlalu banyak percobaan login. Coba lagi beberapa menit lagi." },
  standardHeaders: true,
  legacyHeaders: false,
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// POST /auth/login
router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email },
      include: { guru: { include: { kelasWali: true } }, siswa: true },
    });

    // Pesan generik agar penyerang tidak bisa menebak email mana yang terdaftar
    if (!user || !user.isActive) {
      return res.status(401).json({ message: "Email atau password salah." });
    }

    const cocok = await bcrypt.compare(password, user.password);
    if (!cocok) {
      return res.status(401).json({ message: "Email atau password salah." });
    }

    const token = jwt.sign(
      { sub: user.id.toString(), role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "8h" }
    );

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const kelasWaliId = user.guru?.kelasWali?.[0]?.id ?? null;

    res.json(
      serialize({
        token,
        user: {
          id: user.id,
          nama: user.nama,
          email: user.email,
          role: user.role,
          foto: user.foto,
          guruId: user.guru?.id ?? null,
          siswaId: user.siswa?.id ?? null,
          kelas_wali_id: kelasWaliId,
        },
      })
    );
  } catch (err) {
    next(err);
  }
});

// GET /auth/me
router.get("/me", authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { guru: { include: { kelasWali: true } }, siswa: true },
    });

    const kelasWaliId = user.guru?.kelasWali?.[0]?.id ?? null;

    res.json(
      serialize({
        id: user.id,
        nama: user.nama,
        email: user.email,
        role: user.role,
        foto: user.foto,
        guruId: user.guru?.id ?? null,
        siswaId: user.siswa?.id ?? null,
        kelas_wali_id: kelasWaliId,
      })
    );
  } catch (err) {
    next(err);
  }
});

const updateProfileSchema = z.object({
  nama: z.string().min(1).optional(),
  email: z.string().email().optional(),
  password_lama: z.string().optional(),
  password_baru: z.string().min(6).optional(),
});

// PUT /auth/profile
router.put("/profile", authenticate, async (req, res, next) => {
  try {
    const body = updateProfileSchema.parse(req.body);
    const data = {};

    if (body.nama) data.nama = body.nama;
    if (body.email) data.email = body.email;

    if (body.password_baru) {
      if (!body.password_lama) {
        return res.status(422).json({ message: "Password lama wajib diisi untuk mengganti password." });
      }
      const user = await prisma.user.findUnique({ where: { id: req.user.id } });
      const cocok = await bcrypt.compare(body.password_lama, user.password);
      if (!cocok) {
        return res.status(422).json({ message: "Password lama tidak sesuai." });
      }
      data.password = await bcrypt.hash(body.password_baru, 12);
    }

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data,
    });

    res.json(
      serialize({
        id: updated.id,
        nama: updated.nama,
        email: updated.email,
        role: updated.role,
      })
    );
  } catch (err) {
    next(err);
  }
});

module.exports = router;
