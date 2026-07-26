const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { z } = require("zod");
const prisma = require("../config/prisma");
const { authenticate, requireRole } = require("../middleware/auth");
const { serialize } = require("../utils/serialize");

const router = express.Router();

// Semua route di file ini hanya untuk admin
router.use(authenticate);

// ============================= TAHUN AJARAN =============================
router.get("/tahun-ajaran", async (req, res, next) => {
  try {
    const list = await prisma.tahunAjaran.findMany({ orderBy: [{ nama: "desc" }, { semester: "asc" }] });
    res.json(serialize(list));
  } catch (err) { next(err); }
});

const tahunAjaranSchema = z.object({
  nama: z.string().min(1, "Nama tahun ajaran wajib diisi"), // cth: "2025/2026"
  semester: z.enum(["Ganjil", "Genap"]),
  tanggal_mulai: z.string().min(1, "Tanggal mulai wajib diisi"),
  tanggal_selesai: z.string().min(1, "Tanggal selesai wajib diisi"),
  is_aktif: z.boolean().optional(),
});

// POST /tahun-ajaran -> buat tahun ajaran baru
router.post("/tahun-ajaran", requireRole("admin"), async (req, res, next) => {
  try {
    const body = tahunAjaranSchema.parse(req.body);
    const ta = await prisma.tahunAjaran.create({
      data: {
        nama: body.nama,
        semester: body.semester,
        tanggalMulai: new Date(body.tanggal_mulai),
        tanggalSelesai: new Date(body.tanggal_selesai),
        isAktif: body.is_aktif ?? false,
      },
    });
    res.status(201).json(serialize(ta));
  } catch (err) { next(err); }
});

// PUT /tahun-ajaran/:id -> edit tahun ajaran
router.put("/tahun-ajaran/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const body = tahunAjaranSchema.partial().parse(req.body);
    const ta = await prisma.tahunAjaran.update({
      where: { id: BigInt(req.params.id) },
      data: {
        ...(body.nama && { nama: body.nama }),
        ...(body.semester && { semester: body.semester }),
        ...(body.tanggal_mulai && { tanggalMulai: new Date(body.tanggal_mulai) }),
        ...(body.tanggal_selesai && { tanggalSelesai: new Date(body.tanggal_selesai) }),
        ...(body.is_aktif !== undefined && { isAktif: body.is_aktif }),
      },
    });
    res.json(serialize(ta));
  } catch (err) { next(err); }
});

// PUT /tahun-ajaran/:id/aktifkan -> aktifkan tahun ajaran ini, nonaktifkan yang lain
router.put("/tahun-ajaran/:id/aktifkan", requireRole("admin"), async (req, res, next) => {
  try {
    const id = BigInt(req.params.id);
    await prisma.$transaction(async (tx) => {
      // Nonaktifkan semua
      await tx.tahunAjaran.updateMany({ data: { isAktif: false } });
      // Aktifkan yang dipilih
      await tx.tahunAjaran.update({ where: { id }, data: { isAktif: true } });
    });
    const ta = await prisma.tahunAjaran.findUnique({ where: { id } });
    res.json(serialize(ta));
  } catch (err) { next(err); }
});

// DELETE /tahun-ajaran/:id -> hapus tahun ajaran (hanya jika tidak aktif dan tidak punya data)
router.delete("/tahun-ajaran/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const id = BigInt(req.params.id);
    const ta = await prisma.tahunAjaran.findUnique({ where: { id } });
    if (!ta) return res.status(404).json({ message: "Tahun ajaran tidak ditemukan." });
    if (ta.isAktif) return res.status(422).json({ message: "Tidak bisa menghapus tahun ajaran yang sedang aktif." });

    // Cek apakah ada data terkait
    const jumlahKelas = await prisma.kelas.count({ where: { tahunAjaranId: id } });
    if (jumlahKelas > 0) {
      return res.status(422).json({ message: `Tidak bisa dihapus. Masih ada ${jumlahKelas} kelas di tahun ajaran ini.` });
    }
    await prisma.tahunAjaran.delete({ where: { id } });
    res.status(204).send();
  } catch (err) { next(err); }
});

// GET /tahun-ajaran/:id/siswa-preview
// Kembalikan daftar kelas (dari TA aktif) beserta siswa-siswanya,
// supaya admin bisa preview dan tandai siswa yang tidak naik / keluar / pindah.
router.get("/tahun-ajaran/:id/siswa-preview", requireRole("admin"), async (req, res, next) => {
  try {
    const targetId = BigInt(req.params.id);
    const targetTA = await prisma.tahunAjaran.findUnique({ where: { id: targetId } });
    if (!targetTA) return res.status(404).json({ message: "Tahun ajaran tidak ditemukan." });

    const sumberTA = await prisma.tahunAjaran.findFirst({ where: { isAktif: true } });
    if (!sumberTA) return res.status(422).json({ message: "Belum ada tahun ajaran aktif." });
    if (sumberTA.id === targetId) return res.status(422).json({ message: "Target tidak boleh sama dengan tahun ajaran aktif." });

    const kelasList = await prisma.kelas.findMany({
      where: { tahunAjaranId: sumberTA.id },
      include: {
        siswa: {
          where: { status: "Aktif" },
          orderBy: { nama: "asc" },
          select: { id: true, nis: true, nama: true, jenisKelamin: true, status: true },
        },
      },
      orderBy: [{ tingkat: "asc" }, { namaKelas: "asc" }],
    });

    res.json(serialize({
      sumberTA: { id: sumberTA.id, nama: sumberTA.nama, semester: sumberTA.semester },
      targetTA: { id: targetTA.id, nama: targetTA.nama, semester: targetTA.semester },
      kelas: kelasList,
    }));
  } catch (err) { next(err); }
});

// POST /tahun-ajaran/:id/naik-kelas -> proses kenaikan kelas ke tahun ajaran baru
// Body (opsional):
//   pengecualian: Array<{ siswa_id: string|number, aksi: "tinggal_kelas"|"keluar"|"pindah" }>
// Siswa yang tidak ada di pengecualian -> naik kelas normal.
// Siswa kelas XII yang tidak ada di pengecualian -> Lulus.
router.post("/tahun-ajaran/:id/naik-kelas", requireRole("admin"), async (req, res, next) => {
  try {
    const targetId = BigInt(req.params.id);

    // Validasi body pengecualian (opsional)
    const pengecualianRaw = Array.isArray(req.body.pengecualian) ? req.body.pengecualian : [];
    // Map siswaId -> aksi
    const pengecualianMap = {};
    for (const p of pengecualianRaw) {
      const sid = String(p.siswa_id);
      const aksi = p.aksi; // "tinggal_kelas" | "keluar" | "pindah"
      if (sid && ["tinggal_kelas", "keluar", "pindah"].includes(aksi)) {
        pengecualianMap[sid] = aksi;
      }
    }

    const targetTA = await prisma.tahunAjaran.findUnique({ where: { id: targetId } });
    if (!targetTA) return res.status(404).json({ message: "Tahun ajaran tujuan tidak ditemukan." });

    const sumberTA = await prisma.tahunAjaran.findFirst({ where: { isAktif: true } });
    if (!sumberTA) return res.status(422).json({ message: "Belum ada tahun ajaran aktif sebagai sumber data." });
    if (sumberTA.id === targetId) return res.status(422).json({ message: "Tahun ajaran tujuan tidak boleh sama dengan yang sedang aktif." });

    const kelasSumber = await prisma.kelas.findMany({
      where: { tahunAjaranId: sumberTA.id },
      include: { siswa: { where: { status: "Aktif" } } },
    });

    const naikTingkat = { X: "XI", XI: "XII" };

    let laporan = {
      lulusSiswa: 0,
      naikKelas: 0,
      tinggalKelas: 0,
      keluarSiswa: 0,
      pindahSiswa: 0,
      kelasBaruDibuat: 0,
    };

    await prisma.$transaction(async (tx) => {
      // ── Kelas XII ─────────────────────────────────────────────────────────
      for (const kelas of kelasSumber.filter((k) => k.tingkat === "XII")) {
        for (const siswa of kelas.siswa) {
          const sid = siswa.id.toString();
          const aksi = pengecualianMap[sid];

          if (aksi === "tinggal_kelas") {
            // Tinggal di kelas XII → tetap di kelas yang sama (kelas lama, nanti admin buat kelas XII baru manual jika perlu)
            // Kita cukup tidak ubah kelas, tapi buat kelas XII di TA baru dan pindahkan ke sana
            // (ditangani di blok "buat kelas XII baru" di bawah)
            laporan.tinggalKelas++;
          } else if (aksi === "keluar") {
            await tx.siswa.update({ where: { id: siswa.id }, data: { status: "Keluar", kelasId: null } });
            laporan.keluarSiswa++;
          } else if (aksi === "pindah") {
            await tx.siswa.update({ where: { id: siswa.id }, data: { status: "Pindah", kelasId: null } });
            laporan.pindahSiswa++;
          } else {
            // Default: Lulus
            await tx.siswa.update({ where: { id: siswa.id }, data: { status: "Lulus", kelasId: null } });
            laporan.lulusSiswa++;
          }
        }
      }

      // ── Buat kelas baru di TA target (untuk tingkat XI dan XII) ──────────
      // Termasuk kelas XII baru untuk siswa yang tinggal kelas
      const kelasBaru = {}; // kelasId lama -> kelasId baru

      // Kelas untuk siswa X→XI dan XI→XII (kelas baru dengan tingkat naik)
      for (const kelas of kelasSumber.filter((k) => k.tingkat === "X" || k.tingkat === "XI")) {
        const tingkatBaru = naikTingkat[kelas.tingkat];
        const existing = await tx.kelas.findFirst({
          where: { namaKelas: kelas.namaKelas, tahunAjaranId: targetId },
        });
        let kelasBaruObj;
        if (existing) {
          kelasBaruObj = existing;
        } else {
          kelasBaruObj = await tx.kelas.create({
            data: {
              namaKelas: kelas.namaKelas,
              tingkat: tingkatBaru,
              jurusan: kelas.jurusan,
              waliKelasId: kelas.waliKelasId,
              tahunAjaranId: targetId,
            },
          });
          laporan.kelasBaruDibuat++;
        }
        kelasBaru[kelas.id.toString()] = kelasBaruObj.id;
      }

      // Kelas XII baru di TA target — untuk siswa XII yang tinggal kelas
      const kelasXIITinggal = {};
      for (const kelas of kelasSumber.filter((k) => k.tingkat === "XII")) {
        const siswaTinggal = kelas.siswa.filter((s) => pengecualianMap[s.id.toString()] === "tinggal_kelas");
        if (siswaTinggal.length > 0) {
          const existing = await tx.kelas.findFirst({
            where: { namaKelas: kelas.namaKelas, tahunAjaranId: targetId },
          });
          let kelasBaruObj;
          if (existing) {
            kelasBaruObj = existing;
          } else {
            kelasBaruObj = await tx.kelas.create({
              data: {
                namaKelas: kelas.namaKelas,
                tingkat: "XII",
                jurusan: kelas.jurusan,
                waliKelasId: kelas.waliKelasId,
                tahunAjaranId: targetId,
              },
            });
            laporan.kelasBaruDibuat++;
          }
          kelasXIITinggal[kelas.id.toString()] = kelasBaruObj.id;
        }
      }

      // ── Pindahkan siswa X dan XI ke kelas baru ───────────────────────────
      for (const kelas of kelasSumber.filter((k) => k.tingkat === "X" || k.tingkat === "XI")) {
        const kelasBaruId = kelasBaru[kelas.id.toString()];
        for (const siswa of kelas.siswa) {
          const sid = siswa.id.toString();
          const aksi = pengecualianMap[sid];

          if (aksi === "keluar") {
            await tx.siswa.update({ where: { id: siswa.id }, data: { status: "Keluar", kelasId: null } });
            laporan.keluarSiswa++;
          } else if (aksi === "pindah") {
            await tx.siswa.update({ where: { id: siswa.id }, data: { status: "Pindah", kelasId: null } });
            laporan.pindahSiswa++;
          } else if (aksi === "tinggal_kelas") {
            // Tinggal di kelas yang sama tingkatnya, tapi di TA baru
            // Cari / buat kelas dengan nama dan tingkat yang sama di TA target
            const existing = await tx.kelas.findFirst({
              where: { namaKelas: kelas.namaKelas, tahunAjaranId: targetId, tingkat: kelas.tingkat },
            });
            let tinggalKelasId;
            if (existing) {
              tinggalKelasId = existing.id;
            } else {
              const dibuat = await tx.kelas.create({
                data: {
                  namaKelas: kelas.namaKelas,
                  tingkat: kelas.tingkat, // sama (tidak naik)
                  jurusan: kelas.jurusan,
                  waliKelasId: kelas.waliKelasId,
                  tahunAjaranId: targetId,
                },
              });
              laporan.kelasBaruDibuat++;
              tinggalKelasId = dibuat.id;
            }
            await tx.siswa.update({ where: { id: siswa.id }, data: { kelasId: tinggalKelasId } });
            laporan.tinggalKelas++;
          } else {
            // Normal: naik kelas
            await tx.siswa.update({ where: { id: siswa.id }, data: { kelasId: kelasBaruId } });
            laporan.naikKelas++;
          }
        }
      }

      // ── Pindahkan siswa XII yang tinggal kelas ke kelas XII baru ─────────
      for (const kelas of kelasSumber.filter((k) => k.tingkat === "XII")) {
        const kelasBaruId = kelasXIITinggal[kelas.id.toString()];
        if (!kelasBaruId) continue;
        for (const siswa of kelas.siswa) {
          if (pengecualianMap[siswa.id.toString()] === "tinggal_kelas") {
            await tx.siswa.update({ where: { id: siswa.id }, data: { kelasId: kelasBaruId } });
          }
        }
      }

      // ── Aktifkan TA target ───────────────────────────────────────────────
      await tx.tahunAjaran.updateMany({ data: { isAktif: false } });
      await tx.tahunAjaran.update({ where: { id: targetId }, data: { isAktif: true } });
    });

    res.json({
      message: "Proses kenaikan kelas berhasil.",
      laporan,
      tahunAjaranAktif: serialize(await prisma.tahunAjaran.findUnique({ where: { id: targetId } })),
    });
  } catch (err) { next(err); }
});

// ============================= MAPEL =============================
const mapelSchema = z.object({
  kode_mapel: z.string().min(1),
  nama_mapel: z.string().min(1),
  kelompok: z.enum(["Umum", "Agama", "Muatan Lokal", "Peminatan"]).optional(),
});

router.get("/mapel", async (req, res, next) => {
  try {
    const list = await prisma.mapel.findMany({ orderBy: { namaMapel: "asc" } });
    res.json(serialize(list));
  } catch (err) { next(err); }
});

router.post("/mapel", requireRole("admin"), async (req, res, next) => {
  try {
    const body = mapelSchema.parse(req.body);
    const mapel = await prisma.mapel.create({
      data: { kodeMapel: body.kode_mapel, namaMapel: body.nama_mapel, kelompok: body.kelompok },
    });
    res.status(201).json(serialize(mapel));
  } catch (err) { next(err); }
});

router.put("/mapel/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const body = mapelSchema.partial().parse(req.body);
    const mapel = await prisma.mapel.update({
      where: { id: BigInt(req.params.id) },
      data: {
        ...(body.kode_mapel && { kodeMapel: body.kode_mapel }),
        ...(body.nama_mapel && { namaMapel: body.nama_mapel }),
        ...(body.kelompok && { kelompok: body.kelompok }),
      },
    });
    res.json(serialize(mapel));
  } catch (err) { next(err); }
});

router.delete("/mapel/:id", requireRole("admin"), async (req, res, next) => {
  try {
    await prisma.mapel.delete({ where: { id: BigInt(req.params.id) } });
    res.status(204).send();
  } catch (err) { next(err); }
});

// ============================= GURU =============================
const guruCreateSchema = z.object({
  nama: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  nip: z.string().optional(),
  jenis_kelamin: z.enum(["L", "P"]),
  no_hp: z.string().optional(),
  alamat: z.string().optional(),
  status_kepegawaian: z.enum(["PNS", "GTY", "Honorer"]).optional(),
});

router.get("/guru", requireRole("admin"), async (req, res, next) => {
  try {
    const list = await prisma.guru.findMany({
      include: { user: { select: { email: true, isActive: true } } },
      orderBy: { nama: "asc" },
    });
    res.json(serialize(list));
  } catch (err) { next(err); }
});

// POST /guru -> otomatis membuat akun users role=guru
router.post("/guru", requireRole("admin"), async (req, res, next) => {
  try {
    const body = guruCreateSchema.parse(req.body);
    const hash = await bcrypt.hash(body.password, 12);

    const hasil = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { nama: body.nama, email: body.email, password: hash, role: "guru" },
      });
      const guru = await tx.guru.create({
        data: {
          userId: user.id,
          nama: body.nama,
          nip: body.nip,
          jenisKelamin: body.jenis_kelamin,
          noHp: body.no_hp,
          alamat: body.alamat,
          statusKepegawaian: body.status_kepegawaian,
        },
      });
      return { user, guru };
    });

    res.status(201).json(serialize(hasil));
  } catch (err) { next(err); }
});

router.put("/guru/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const body = guruCreateSchema.partial().parse(req.body);
    const guru = await prisma.guru.update({
      where: { id: BigInt(req.params.id) },
      data: {
        ...(body.nama && { nama: body.nama }),
        ...(body.nip !== undefined && { nip: body.nip }),
        ...(body.jenis_kelamin && { jenisKelamin: body.jenis_kelamin }),
        ...(body.no_hp !== undefined && { noHp: body.no_hp }),
        ...(body.alamat !== undefined && { alamat: body.alamat }),
        ...(body.status_kepegawaian && { statusKepegawaian: body.status_kepegawaian }),
      },
    });

    if (body.nama || body.email) {
      await prisma.user.update({
        where: { id: guru.userId },
        data: {
          ...(body.nama && { nama: body.nama }),
          ...(body.email && { email: body.email }),
        },
      });
    }

    res.json(serialize(guru));
  } catch (err) { next(err); }
});

router.delete("/guru/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const guru = await prisma.guru.findUnique({ where: { id: BigInt(req.params.id) } });
    if (!guru) return res.status(404).json({ message: "Guru tidak ditemukan." });
    // Cascade: hapus user otomatis menghapus baris guru (FK ON DELETE CASCADE)
    await prisma.user.delete({ where: { id: guru.userId } });
    res.status(204).send();
  } catch (err) { next(err); }
});

// ============================= SISWA =============================
const siswaSchema = z.object({
  nis: z.string().min(1),
  nisn: z.string().optional(),
  nama: z.string().min(1),
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  jenis_kelamin: z.enum(["L", "P"]),
  tempat_lahir: z.string().optional(),
  tanggal_lahir: z.string().optional(),
  alamat: z.string().optional(),
  no_hp_ortu: z.string().optional(),
  nama_ortu: z.string().optional(),
  kelas_id: z.union([z.string(), z.number()]).optional(),
  status: z.enum(["Aktif", "Lulus", "Pindah", "Keluar"]).optional(),
});

router.get("/siswa", requireRole("admin"), async (req, res, next) => {
  try {
    const list = await prisma.siswa.findMany({
      include: { kelas: { select: { namaKelas: true } }, user: { select: { email: true, isActive: true } } },
      orderBy: { nama: "asc" },
    });
    res.json(serialize(list));
  } catch (err) { next(err); }
});

// GET /siswa/tanpa-kelas -> daftar siswa aktif yang belum punya kelas (untuk tambah pindahan)
router.get("/siswa/tanpa-kelas", requireRole("admin"), async (req, res, next) => {
  try {
    const list = await prisma.siswa.findMany({
      where: { kelasId: null, status: "Aktif" },
      orderBy: { nama: "asc" },
      select: { id: true, nis: true, nama: true, jenisKelamin: true },
    });
    res.json(serialize(list));
  } catch (err) { next(err); }
});

// PUT /siswa/:id/pindah-kelas -> pindahkan siswa ke kelas lain (atau lepas dari kelas)
router.put("/siswa/:id/pindah-kelas", requireRole("admin"), async (req, res, next) => {
  try {
    const kelasId = req.body.kelas_id;
    const siswa = await prisma.siswa.update({
      where: { id: BigInt(req.params.id) },
      data: { kelasId: kelasId ? BigInt(kelasId) : null },
    });
    res.json(serialize(siswa));
  } catch (err) { next(err); }
});

// GET /siswa/saya -> siswa login lihat info dirinya sendiri
router.get("/siswa/saya", requireRole("siswa"), async (req, res, next) => {
  try {
    if (!req.user.siswaId) {
      return res.status(422).json({ message: "Akun Anda tidak terhubung dengan data siswa." });
    }
    const siswa = await prisma.siswa.findUnique({
      where: { id: req.user.siswaId },
      include: {
        kelas: { select: { namaKelas: true, tingkat: true, jurusan: true } },
        user: { select: { email: true, isActive: true } },
      },
    });
    if (!siswa) return res.status(404).json({ message: "Data siswa tidak ditemukan." });
    res.json(serialize(siswa));
  } catch (err) { next(err); }
});

// GET /siswa/mapel-tersedia -> siswa login lihat daftar guru_mapel berdasarkan kelasnya
router.get("/siswa/mapel-tersedia", requireRole("siswa"), async (req, res, next) => {
  try {
    if (!req.user.siswaId) {
      return res.status(422).json({ message: "Akun Anda tidak terhubung dengan data siswa." });
    }
    const siswa = await prisma.siswa.findUnique({
      where: { id: req.user.siswaId },
    });
    if (!siswa || !siswa.kelasId) {
      return res.status(422).json({ message: "Anda belum terdaftar di kelas mana pun." });
    }
    const guruMapelList = await prisma.guruMapel.findMany({
      where: { kelasId: siswa.kelasId },
      include: { guru: { select: { nama: true } }, mapel: { select: { namaMapel: true, kodeMapel: true } }, kelas: { select: { namaKelas: true } } },
      orderBy: { mapel: { namaMapel: "asc" } },
    });
    res.json(serialize(guruMapelList));
  } catch (err) { next(err); }
});

// POST /siswa -> otomatis membuat akun users role=siswa
router.post("/siswa", requireRole("admin"), async (req, res, next) => {
  try {
    const body = siswaSchema.parse(req.body);
    const qrCodeUid = crypto.randomBytes(16).toString("hex");
    const email = body.email || `${body.nis}@siswa.sch.id`;
    const password = body.password || body.nis;
    const hash = await bcrypt.hash(password, 12);

    const hasil = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { nama: body.nama, email, password: hash, role: "siswa" },
      });
      const siswa = await tx.siswa.create({
        data: {
          userId: user.id,
          nis: body.nis,
          nisn: body.nisn,
          nama: body.nama,
          jenisKelamin: body.jenis_kelamin,
          tempatLahir: body.tempat_lahir,
          tanggalLahir: body.tanggal_lahir ? new Date(body.tanggal_lahir) : undefined,
          alamat: body.alamat,
          noHpOrtu: body.no_hp_ortu,
          namaOrtu: body.nama_ortu,
          kelasId: body.kelas_id ? BigInt(body.kelas_id) : undefined,
          status: body.status,
          qrCodeUid,
        },
      });
      return { user: { id: user.id, email: user.email, role: user.role }, siswa };
    });
    res.status(201).json(serialize(hasil));
  } catch (err) { next(err); }
});

router.put("/siswa/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const body = siswaSchema.partial().parse(req.body);
    const siswa = await prisma.siswa.update({
      where: { id: BigInt(req.params.id) },
      data: {
        ...(body.nis && { nis: body.nis }),
        ...(body.nisn !== undefined && { nisn: body.nisn }),
        ...(body.nama && { nama: body.nama }),
        ...(body.jenis_kelamin && { jenisKelamin: body.jenis_kelamin }),
        ...(body.tempat_lahir !== undefined && { tempatLahir: body.tempat_lahir }),
        ...(body.tanggal_lahir && { tanggalLahir: new Date(body.tanggal_lahir) }),
        ...(body.alamat !== undefined && { alamat: body.alamat }),
        ...(body.no_hp_ortu !== undefined && { noHpOrtu: body.no_hp_ortu }),
        ...(body.nama_ortu !== undefined && { namaOrtu: body.nama_ortu }),
        ...(body.kelas_id !== undefined && { kelasId: body.kelas_id ? BigInt(body.kelas_id) : null }),
        ...(body.status && { status: body.status }),
      },
    });
    res.json(serialize(siswa));
  } catch (err) { next(err); }
});

router.delete("/siswa/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const siswa = await prisma.siswa.findUnique({ where: { id: BigInt(req.params.id) } });
    if (!siswa) return res.status(404).json({ message: "Siswa tidak ditemukan." });
    // Hapus user juga jika ada
    if (siswa.userId) {
      await prisma.user.delete({ where: { id: siswa.userId } });
    } else {
      await prisma.siswa.delete({ where: { id: BigInt(req.params.id) } });
    }
    res.status(204).send();
  } catch (err) { next(err); }
});

// ============================= KELAS =============================
const kelasSchema = z.object({
  nama_kelas: z.string().min(1),
  tingkat: z.enum(["X", "XI", "XII"]),
  jurusan: z.string().optional(),
  wali_kelas_id: z.union([z.string(), z.number()]).optional(),
  tahun_ajaran_id: z.union([z.string(), z.number()]),
});

router.get("/kelas", async (req, res, next) => {
  try {
    const list = await prisma.kelas.findMany({
      include: { waliKelas: { select: { nama: true } }, tahunAjaran: true },
      orderBy: { namaKelas: "asc" },
    });
    res.json(serialize(list));
  } catch (err) { next(err); }
});

router.post("/kelas", requireRole("admin"), async (req, res, next) => {
  try {
    const body = kelasSchema.parse(req.body);
    const kelas = await prisma.kelas.create({
      data: {
        namaKelas: body.nama_kelas,
        tingkat: body.tingkat,
        jurusan: body.jurusan,
        waliKelasId: body.wali_kelas_id ? BigInt(body.wali_kelas_id) : undefined,
        tahunAjaranId: BigInt(body.tahun_ajaran_id),
      },
    });
    res.status(201).json(serialize(kelas));
  } catch (err) { next(err); }
});

router.put("/kelas/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const body = kelasSchema.partial().parse(req.body);
    const kelas = await prisma.kelas.update({
      where: { id: BigInt(req.params.id) },
      data: {
        ...(body.nama_kelas && { namaKelas: body.nama_kelas }),
        ...(body.tingkat && { tingkat: body.tingkat }),
        ...(body.jurusan !== undefined && { jurusan: body.jurusan }),
        ...(body.wali_kelas_id !== undefined && {
          waliKelasId: body.wali_kelas_id ? BigInt(body.wali_kelas_id) : null,
        }),
        ...(body.tahun_ajaran_id && { tahunAjaranId: BigInt(body.tahun_ajaran_id) }),
      },
    });
    res.json(serialize(kelas));
  } catch (err) { next(err); }
});

router.delete("/kelas/:id", requireRole("admin"), async (req, res, next) => {
  try {
    await prisma.kelas.delete({ where: { id: BigInt(req.params.id) } });
    res.status(204).send();
  } catch (err) { next(err); }
});

router.get("/kelas/:id/siswa", async (req, res, next) => {
  try {
    const list = await prisma.siswa.findMany({
      where: { kelasId: BigInt(req.params.id) },
      orderBy: { nama: "asc" },
    });
    res.json(serialize(list));
  } catch (err) { next(err); }
});

// ============================= GURU MAPEL (jadwal mengajar) =============================
const guruMapelSchema = z.object({
  guru_id: z.union([z.string(), z.number()]),
  mapel_id: z.union([z.string(), z.number()]),
  kelas_id: z.union([z.string(), z.number()]),
  tahun_ajaran_id: z.union([z.string(), z.number()]),
  hari: z.enum(["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]).optional(),
  jam_mulai: z.string().optional(),
  jam_selesai: z.string().optional(),
});

// POST /guru-mapel/salin-dari-ta -> salin semua jadwal dari satu TA ke TA lain
// Body: { dari_ta_id, ke_ta_id }
// Cara kerja:
// - Ambil semua GuruMapel di dari_ta_id
// - Untuk tiap jadwal, cari kelas di ke_ta_id yang namaKelas-nya sama
// - Jika ketemu → buat GuruMapel baru (skip jika sudah ada)
// - Jika tidak ketemu → catat sebagai gagal (kelas belum dibuat di TA tujuan)
router.post("/guru-mapel/salin-dari-ta", requireRole("admin"), async (req, res, next) => {
  try {
    const { dari_ta_id, ke_ta_id } = req.body;
    if (!dari_ta_id || !ke_ta_id) {
      return res.status(422).json({ message: "dari_ta_id dan ke_ta_id wajib diisi." });
    }
    const dariId = BigInt(dari_ta_id);
    const keId   = BigInt(ke_ta_id);
    if (dariId === keId) {
      return res.status(422).json({ message: "Tahun ajaran sumber dan tujuan tidak boleh sama." });
    }

    // Cek kedua TA ada
    const [dariTA, keTA] = await Promise.all([
      prisma.tahunAjaran.findUnique({ where: { id: dariId } }),
      prisma.tahunAjaran.findUnique({ where: { id: keId } }),
    ]);
    if (!dariTA) return res.status(404).json({ message: "Tahun ajaran sumber tidak ditemukan." });
    if (!keTA)   return res.status(404).json({ message: "Tahun ajaran tujuan tidak ditemukan." });

    // Ambil semua jadwal sumber
    const jadwalSumber = await prisma.guruMapel.findMany({
      where: { tahunAjaranId: dariId },
      include: { kelas: { select: { namaKelas: true } } },
    });

    // Ambil semua kelas di TA tujuan: map namaKelas -> id
    const kelasTujuan = await prisma.kelas.findMany({
      where: { tahunAjaranId: keId },
      select: { id: true, namaKelas: true },
    });
    const kelasMap = {};
    for (const k of kelasTujuan) {
      kelasMap[k.namaKelas.toLowerCase()] = k.id;
    }

    let berhasil = 0, dilewati = 0, gagal = [];

    for (const jadwal of jadwalSumber) {
      const namaKelas = jadwal.kelas?.namaKelas ?? "";
      const kelasBaruId = kelasMap[namaKelas.toLowerCase()];

      if (!kelasBaruId) {
        gagal.push({
          mapelId: Number(jadwal.mapelId),
          namaKelas,
          alasan: `Kelas "${namaKelas}" belum ada di tahun ajaran tujuan.`,
        });
        continue;
      }

      // Skip jika sudah ada kombinasi yang sama
      const existing = await prisma.guruMapel.findFirst({
        where: {
          guruId: jadwal.guruId,
          mapelId: jadwal.mapelId,
          kelasId: kelasBaruId,
          tahunAjaranId: keId,
        },
      });
      if (existing) { dilewati++; continue; }

      await prisma.guruMapel.create({
        data: {
          guruId: jadwal.guruId,
          mapelId: jadwal.mapelId,
          kelasId: kelasBaruId,
          tahunAjaranId: keId,
          hari: jadwal.hari,
          jamMulai: jadwal.jamMulai,
          jamSelesai: jadwal.jamSelesai,
        },
      });
      berhasil++;
    }

    res.json({
      message: `Salin jadwal selesai. ${berhasil} berhasil, ${dilewati} dilewati (sudah ada), ${gagal.length} gagal.`,
      berhasil,
      dilewati,
      gagal,
    });
  } catch (err) { next(err); }
});

// GET /guru-mapel -> admin lihat semua, guru lihat miliknya saja
router.get("/guru-mapel", requireRole("admin", "guru"), async (req, res, next) => {
  try {
    const where = req.user.role === "admin" ? {} : { guruId: req.user.guruId };
    const list = await prisma.guruMapel.findMany({
      where,
      include: { guru: true, mapel: true, kelas: true, tahunAjaran: true },
      orderBy: [{ hari: "asc" }, { jamMulai: "asc" }],
    });
    res.json(serialize(list));
  } catch (err) { next(err); }
});

// GET /guru-mapel/saya -> jadwal guru yang sedang login (tetap dipertahankan)
router.get("/guru-mapel/saya", requireRole("admin", "guru"), async (req, res, next) => {
  try {
    if (!req.user.guruId) return res.json(serialize([]));
    const list = await prisma.guruMapel.findMany({
      where: { guruId: req.user.guruId },
      include: { mapel: true, kelas: true },
      orderBy: { hari: "asc" },
    });
    res.json(serialize(list));
  } catch (err) { next(err); }
});

// POST /guru-mapel -> admin buat jadwal mengajar baru
router.post("/guru-mapel", requireRole("admin"), async (req, res, next) => {
  try {
    const body = guruMapelSchema.parse(req.body);
    const guruMapel = await prisma.guruMapel.create({
      data: {
        guruId: BigInt(body.guru_id),
        mapelId: BigInt(body.mapel_id),
        kelasId: BigInt(body.kelas_id),
        tahunAjaranId: BigInt(body.tahun_ajaran_id),
        hari: body.hari,
        jamMulai: body.jam_mulai,
        jamSelesai: body.jam_selesai,
      },
      include: { guru: true, mapel: true, kelas: true, tahunAjaran: true },
    });
    res.status(201).json(serialize(guruMapel));
  } catch (err) { next(err); }
});

// PUT /guru-mapel/:id -> admin edit jadwal mengajar
router.put("/guru-mapel/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const body = guruMapelSchema.partial().parse(req.body);
    const guruMapel = await prisma.guruMapel.update({
      where: { id: BigInt(req.params.id) },
      data: {
        ...(body.guru_id && { guruId: BigInt(body.guru_id) }),
        ...(body.mapel_id && { mapelId: BigInt(body.mapel_id) }),
        ...(body.kelas_id && { kelasId: BigInt(body.kelas_id) }),
        ...(body.tahun_ajaran_id && { tahunAjaranId: BigInt(body.tahun_ajaran_id) }),
        ...(body.hari !== undefined && { hari: body.hari }),
        ...(body.jam_mulai !== undefined && { jamMulai: body.jam_mulai }),
        ...(body.jam_selesai !== undefined && { jamSelesai: body.jam_selesai }),
      },
      include: { guru: true, mapel: true, kelas: true, tahunAjaran: true },
    });
    res.json(serialize(guruMapel));
  } catch (err) { next(err); }
});

// DELETE /guru-mapel/:id -> admin hapus jadwal mengajar
router.delete("/guru-mapel/:id", requireRole("admin"), async (req, res, next) => {
  try {
    await prisma.guruMapel.delete({ where: { id: BigInt(req.params.id) } });
    res.status(204).send();
  } catch (err) { next(err); }
});

module.exports = router;
