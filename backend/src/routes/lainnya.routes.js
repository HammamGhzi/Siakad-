const express = require("express");
const { z } = require("zod");
const prisma = require("../config/prisma");
const { authenticate, requireRole } = require("../middleware/auth");
const { serialize } = require("../utils/serialize");

const router = express.Router();
router.use(authenticate);

// ========================= WALI KELAS =========================
router.get("/kelas-saya", requireRole("guru"), async (req, res, next) => {
  try {
    const kelas = await prisma.kelas.findFirst({
      where: { waliKelasId: req.user.guruId },
      include: { tahunAjaran: true },
    });
    if (!kelas) return res.status(404).json({ message: "Anda belum menjadi wali kelas." });
    res.json(serialize(kelas));
  } catch (err) { next(err); }
});

router.get("/kelas-saya/siswa", requireRole("guru"), async (req, res, next) => {
  try {
    const kelas = await prisma.kelas.findFirst({ where: { waliKelasId: req.user.guruId } });
    if (!kelas) return res.status(404).json({ message: "Anda belum menjadi wali kelas." });

    const list = await prisma.siswa.findMany({
      where: { kelasId: kelas.id },
      orderBy: { nama: "asc" },
    });
    res.json(serialize(list));
  } catch (err) { next(err); }
});

router.get("/kelas-saya/rekap-kehadiran", requireRole("guru"), async (req, res, next) => {
  try {
    const kelas = await prisma.kelas.findFirst({ where: { waliKelasId: req.user.guruId } });
    if (!kelas) return res.status(404).json({ message: "Anda belum menjadi wali kelas." });

    const siswaList = await prisma.siswa.findMany({ where: { kelasId: kelas.id } });
    const siswaIds = siswaList.map((s) => s.id);

    const rekap = await prisma.presensiSiswa.groupBy({
      by: ["siswaId", "status"],
      where: { siswaId: { in: siswaIds } },
      _count: { status: true },
    });

    const hasil = {};
    for (const s of siswaList) {
      hasil[s.id.toString()] = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0 };
    }
    for (const r of rekap) {
      hasil[r.siswaId.toString()][r.status] = r._count.status;
    }

    res.json(hasil);
  } catch (err) { next(err); }
});

// ========================= KALENDER AKADEMIK =========================
const kalenderSchema = z.object({
  judul: z.string().min(1),
  deskripsi: z.string().optional(),
  tanggal_mulai: z.string(),
  tanggal_selesai: z.string(),
  kategori: z.enum(["Libur", "Ujian", "Kegiatan", "Rapat", "Lainnya"]).optional(),
  tahun_ajaran_id: z.union([z.string(), z.number()]).optional(),
});

router.get("/kalender-akademik", async (req, res, next) => {
  try {
    const list = await prisma.kalenderAkademik.findMany({ orderBy: { tanggalMulai: "asc" } });
    res.json(serialize(list));
  } catch (err) { next(err); }
});

router.post("/kalender-akademik", requireRole("admin"), async (req, res, next) => {
  try {
    const body = kalenderSchema.parse(req.body);

    // Gunakan tahun_ajaran_id dari body jika ada, fallback ke tahun ajaran aktif
    let tahunAjaranId = body.tahun_ajaran_id ? BigInt(body.tahun_ajaran_id) : null;
    if (!tahunAjaranId) {
      const ta = await prisma.tahunAjaran.findFirst({ where: { isAktif: true } });
      if (!ta) return res.status(422).json({ message: "Belum ada tahun ajaran aktif. Silakan atur tahun ajaran terlebih dahulu." });
      tahunAjaranId = ta.id;
    }

    const item = await prisma.kalenderAkademik.create({
      data: {
        judul: body.judul,
        deskripsi: body.deskripsi,
        tanggalMulai: new Date(body.tanggal_mulai),
        tanggalSelesai: new Date(body.tanggal_selesai),
        kategori: body.kategori,
        tahunAjaranId,
        dibuatOleh: req.user.id,
      },
    });
    res.status(201).json(serialize(item));
  } catch (err) { next(err); }
});

router.put("/kalender-akademik/:id", requireRole("admin"), async (req, res, next) => {
  try {
    const body = kalenderSchema.partial().parse(req.body);
    const item = await prisma.kalenderAkademik.update({
      where: { id: BigInt(req.params.id) },
      data: {
        ...(body.judul && { judul: body.judul }),
        ...(body.deskripsi !== undefined && { deskripsi: body.deskripsi }),
        ...(body.tanggal_mulai && { tanggalMulai: new Date(body.tanggal_mulai) }),
        ...(body.tanggal_selesai && { tanggalSelesai: new Date(body.tanggal_selesai) }),
        ...(body.kategori && { kategori: body.kategori }),
        ...(body.tahun_ajaran_id && { tahunAjaranId: BigInt(body.tahun_ajaran_id) }),
      },
    });
    res.json(serialize(item));
  } catch (err) { next(err); }
});

router.delete("/kalender-akademik/:id", requireRole("admin"), async (req, res, next) => {
  try {
    await prisma.kalenderAkademik.delete({ where: { id: BigInt(req.params.id) } });
    res.status(204).send();
  } catch (err) { next(err); }
});

// ========================= DASHBOARD =========================
router.get("/dashboard/statistik", async (req, res, next) => {
  try {
    if (req.user.role === "admin") {
      const [totalSiswa, totalGuru, totalKelas, totalMapel, sesiHariIni, agendaTerdekat] = await Promise.all([
        prisma.siswa.count({ where: { status: "Aktif" } }),
        prisma.guru.count(),
        prisma.kelas.count(),
        prisma.mapel.count(),
        prisma.sesiPresensi.count({
          where: { tanggal: { equals: new Date(new Date().toISOString().slice(0, 10)) } },
        }),
        prisma.kalenderAkademik.findMany({
          where: { tanggalMulai: { gte: new Date() } },
          orderBy: { tanggalMulai: "asc" },
          take: 5,
        }),
      ]);
      return res.json({
        totalSiswa, totalGuru, totalKelas, totalMapel, sesiHariIni,
        agendaTerdekat: agendaTerdekat.map((a) => ({
          id: Number(a.id),
          judul: a.judul,
          tanggalMulai: a.tanggalMulai,
          kategori: a.kategori,
        })),
      });
    }

    // Statistik untuk guru
    if (req.user.role === "guru" && req.user.guruId) {
      const guruMapelList = await prisma.guruMapel.findMany({
        where: { guruId: req.user.guruId },
        include: { kelas: { select: { namaKelas: true } } },
      });

      const kelasIds = [...new Set(guruMapelList.map((gm) => gm.kelasId))];

      const [totalSesi, sesiHariIni, totalSiswaDiampu] = await Promise.all([
        prisma.sesiPresensi.count({ where: { guruMapel: { guruId: req.user.guruId } } }),
        prisma.sesiPresensi.count({
          where: {
            guruMapel: { guruId: req.user.guruId },
            tanggal: { equals: new Date(new Date().toISOString().slice(0, 10)) },
          },
        }),
        prisma.siswa.count({ where: { kelasId: { in: kelasIds }, status: "Aktif" } }),
      ]);

      // Cek apakah guru ini wali kelas
      const kelasWali = await prisma.kelas.findFirst({
        where: { waliKelasId: req.user.guruId },
        select: { namaKelas: true },
      });

      return res.json({
        totalSesi,
        sesiHariIni,
        kelasDiampu: kelasIds.length,
        totalSiswaDiampu,
        kelasWali: kelasWali?.namaKelas ?? null,
      });
    }

    res.json({});
  } catch (err) { next(err); }
});

module.exports = router;
