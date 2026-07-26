const express = require("express");
const crypto = require("crypto");
const ExcelJS = require("exceljs");
const { z } = require("zod");
const prisma = require("../config/prisma");
const { authenticate, requireRole } = require("../middleware/auth");
const { serialize } = require("../utils/serialize");

const router = express.Router();

// Berapa lama 1 token QR berlaku sebelum kedaluwarsa (default 10 detik).
// Frontend akan memanggil /refresh-qr sebelum waktu ini habis supaya QR
// yang tampil di layar selalu berganti dan screenshot lama tidak bisa dipakai.
const QR_TTL_SECONDS = parseInt(process.env.QR_TOKEN_TTL_SECONDS || "10", 10);

function generateQrToken() {
  // Token acak kriptografis, bukan sekadar Math.random, supaya tidak bisa ditebak
  return crypto.randomBytes(24).toString("base64url");
}

// Memastikan guru yang login memang pemilik sesi (lewat guru_mapel.guru_id),
// kecuali admin yang boleh mengelola semua sesi.
async function assertOwnership(sesiId, user) {
  const sesi = await prisma.sesiPresensi.findUnique({
    where: { id: BigInt(sesiId) },
    include: { guruMapel: true },
  });
  if (!sesi) {
    const err = new Error("Sesi presensi tidak ditemukan.");
    err.status = 404;
    throw err;
  }
  if (user.role !== "admin" && sesi.guruMapel.guruId !== user.guruId) {
    const err = new Error("Anda tidak berhak mengelola sesi ini.");
    err.status = 403;
    throw err;
  }
  return sesi;
}

// ---------------------------------------------------------------------
// GET /sesi-presensi  (list, difilter otomatis untuk guru non-admin)
// ---------------------------------------------------------------------
router.get("/sesi-presensi", authenticate, async (req, res, next) => {
  try {
    const where =
      req.user.role === "admin"
        ? {}
        : { guruMapel: { guruId: req.user.guruId } };

    const list = await prisma.sesiPresensi.findMany({
      where,
      include: {
        guruMapel: { include: { guru: true, mapel: true, kelas: true } },
      },
      orderBy: { tanggal: "desc" },
    });

    res.json(serialize(list));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------
// POST /sesi-presensi  (guru membuat sesi baru untuk jadwalnya sendiri)
// ---------------------------------------------------------------------
const createSesiSchema = z.object({
  guru_mapel_id: z.union([z.string(), z.number()]),
  tanggal: z.string(),
  jam_ke: z.string().optional(),
  materi: z.string().min(1),
  sub_materi: z.string().optional(),
});

router.post("/sesi-presensi", authenticate, requireRole("admin", "guru"), async (req, res, next) => {
  try {
    const body = createSesiSchema.parse(req.body);

    const guruMapel = await prisma.guruMapel.findUnique({
      where: { id: BigInt(body.guru_mapel_id) },
    });
    if (!guruMapel) {
      return res.status(404).json({ message: "Jadwal mengajar tidak ditemukan." });
    }
    if (req.user.role !== "admin" && guruMapel.guruId !== req.user.guruId) {
      return res.status(403).json({ message: "Jadwal ini bukan milik Anda." });
    }

    const sesi = await prisma.sesiPresensi.create({
      data: {
        guruMapelId: guruMapel.id,
        tanggal: new Date(body.tanggal),
        jamKe: body.jam_ke,
        materi: body.materi,
        subMateri: body.sub_materi,
      },
    });

    res.status(201).json(serialize(sesi));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------
// GET /sesi-presensi/siswa -> siswa login lihat sesi aktif di kelasnya berdasarkan guru_mapel_id
// ---------------------------------------------------------------------
router.get("/sesi-presensi/siswa", authenticate, requireRole("siswa"), async (req, res, next) => {
  try {
    const siswa = await prisma.siswa.findUnique({
      where: { id: req.user.siswaId },
    });
    if (!siswa || !siswa.kelasId) {
      return res.status(422).json({ message: "Anda belum terdaftar di kelas mana pun." });
    }

    const guruMapelId = req.query.guru_mapel_id;

    // Bangun kondisi where
    const where = {
      statusSesi: "dibuka",
      guruMapel: {
        kelasId: siswa.kelasId,
      },
    };

    if (guruMapelId) {
      where.guruMapelId = BigInt(guruMapelId);
    }

    const sesiList = await prisma.sesiPresensi.findMany({
      where,
      include: {
        guruMapel: { include: { guru: true, mapel: true, kelas: true } },
      },
      orderBy: { tanggal: "desc" },
    });

    res.json(serialize(sesiList));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------
// GET /sesi-presensi/:id
// ---------------------------------------------------------------------
router.get("/sesi-presensi/:id", authenticate, async (req, res, next) => {
  try {
    const sesi = await prisma.sesiPresensi.findUnique({
      where: { id: BigInt(req.params.id) },
      include: { guruMapel: { include: { guru: true, mapel: true, kelas: true } } },
    });
    if (!sesi) return res.status(404).json({ message: "Sesi tidak ditemukan." });

    if (req.user.role !== "admin" && sesi.guruMapel.guruId !== req.user.guruId) {
      return res.status(403).json({ message: "Anda tidak berhak melihat sesi ini." });
    }

    res.json(serialize(sesi));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------
// PUT /sesi-presensi/:id
// ---------------------------------------------------------------------
router.put("/sesi-presensi/:id", authenticate, requireRole("admin", "guru"), async (req, res, next) => {
  try {
    await assertOwnership(req.params.id, req.user);
    const body = createSesiSchema.partial().parse(req.body);

    const updated = await prisma.sesiPresensi.update({
      where: { id: BigInt(req.params.id) },
      data: {
        ...(body.tanggal && { tanggal: new Date(body.tanggal) }),
        ...(body.jam_ke !== undefined && { jamKe: body.jam_ke }),
        ...(body.materi && { materi: body.materi }),
        ...(body.sub_materi !== undefined && { subMateri: body.sub_materi }),
      },
    });

    res.json(serialize(updated));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------
// DELETE /sesi-presensi/:id
// ---------------------------------------------------------------------
router.delete("/sesi-presensi/:id", authenticate, requireRole("admin", "guru"), async (req, res, next) => {
  try {
    await assertOwnership(req.params.id, req.user);
    await prisma.sesiPresensi.delete({ where: { id: BigInt(req.params.id) } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------
// GET /sesi-presensi/:id/presensi  -> daftar siswa sekelas + status kehadiran
// ---------------------------------------------------------------------
router.get("/sesi-presensi/:id/presensi", authenticate, async (req, res, next) => {
  try {
    const sesi = await assertOwnership(req.params.id, req.user);

    const daftarSiswa = await prisma.siswa.findMany({
      where: { kelasId: sesi.guruMapel.kelasId, status: "Aktif" },
      orderBy: { nama: "asc" },
    });

    const presensiList = await prisma.presensiSiswa.findMany({
      where: { sesiPresensiId: sesi.id },
    });
    const presensiMap = new Map(presensiList.map((p) => [p.siswaId.toString(), p]));

    const hasil = daftarSiswa.map((siswa) => {
      const p = presensiMap.get(siswa.id.toString());
      return {
        siswa_id: siswa.id,
        siswa: { nis: siswa.nis, nama: siswa.nama },
        status: p?.status ?? null,
        metode: p?.metode ?? null,
        waktu_absen: p?.waktuAbsen ?? null,
      };
    });

    res.json(serialize({ data: hasil }));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------
// PUT /sesi-presensi/:id/presensi/:siswaId  -> guru input MANUAL (Sakit/Izin/Alpa/Hadir)
// ---------------------------------------------------------------------
const updateStatusSchema = z.object({
  status: z.enum(["Hadir", "Sakit", "Izin", "Alpa"]),
  metode: z.enum(["QR", "Manual", "Sistem"]).default("Manual"),
  keterangan: z.string().optional(),
});

router.put(
  "/sesi-presensi/:id/presensi/:siswaId",
  authenticate,
  requireRole("admin", "guru"),
  async (req, res, next) => {
    try {
      const sesi = await assertOwnership(req.params.id, req.user);

      if (sesi.statusSesi === "ditutup") {
        return res.status(422).json({ message: "Sesi sudah ditutup, tidak bisa diubah." });
      }

      const body = updateStatusSchema.parse(req.body);
      const siswaId = BigInt(req.params.siswaId);

      // Pastikan siswa memang murid di kelas sesi ini
      const siswa = await prisma.siswa.findUnique({ where: { id: siswaId } });
      if (!siswa || siswa.kelasId !== sesi.guruMapel.kelasId) {
        return res.status(422).json({ message: "Siswa tidak terdaftar di kelas sesi ini." });
      }

      const hasil = await prisma.presensiSiswa.upsert({
        where: { sesiPresensiId_siswaId: { sesiPresensiId: sesi.id, siswaId } },
        create: {
          sesiPresensiId: sesi.id,
          siswaId,
          status: body.status,
          metode: body.metode, // guru selalu "Manual" walau memilih status Hadir
          keterangan: body.keterangan,
          waktuAbsen: new Date(),
          diinputOleh: req.user.id,
        },
        update: {
          status: body.status,
          metode: body.metode,
          keterangan: body.keterangan,
          waktuAbsen: new Date(),
          diinputOleh: req.user.id,
        },
      });

      res.json(serialize(hasil));
    } catch (err) {
      next(err);
    }
  }
);

// ---------------------------------------------------------------------
// POST /sesi-presensi/:id/buka-qr  -> generate token pertama & tandai sesi "dibuka"
// ---------------------------------------------------------------------
router.post("/sesi-presensi/:id/buka-qr", authenticate, requireRole("admin", "guru"), async (req, res, next) => {
  try {
    const sesi = await assertOwnership(req.params.id, req.user);

    if (sesi.statusSesi === "ditutup") {
      return res.status(422).json({ message: "Sesi sudah ditutup." });
    }

    const token = generateQrToken();
    const expiredAt = new Date(Date.now() + QR_TTL_SECONDS * 1000);

    const qrToken = await prisma.$transaction(async (tx) => {
      const created = await tx.qrToken.create({
        data: { sesiPresensiId: sesi.id, token, expiredAt },
      });
      await tx.sesiPresensi.update({
        where: { id: sesi.id },
        data: { statusSesi: "dibuka", qrDibukaPada: new Date() },
      });
      return created;
    });

    res.json(serialize({ token: qrToken.token, expired_at: qrToken.expiredAt }));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------
// POST /sesi-presensi/:id/refresh-qr -> ganti token (dipanggil berkala oleh frontend)
// ---------------------------------------------------------------------
router.post("/sesi-presensi/:id/refresh-qr", authenticate, requireRole("admin", "guru"), async (req, res, next) => {
  try {
    const sesi = await assertOwnership(req.params.id, req.user);

    if (sesi.statusSesi !== "dibuka") {
      return res.status(422).json({ message: "Sesi belum dibuka atau sudah ditutup." });
    }

    const token = generateQrToken();
    const expiredAt = new Date(Date.now() + QR_TTL_SECONDS * 1000);

    const qrToken = await prisma.qrToken.create({
      data: { sesiPresensiId: sesi.id, token, expiredAt },
    });

    res.json(serialize({ token: qrToken.token, expired_at: qrToken.expiredAt }));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------
// POST /sesi-presensi/:id/tutup  -> tutup sesi, siswa belum tercatat -> Alpa otomatis
// ---------------------------------------------------------------------
router.post("/sesi-presensi/:id/tutup", authenticate, requireRole("admin", "guru"), async (req, res, next) => {
  try {
    const sesi = await assertOwnership(req.params.id, req.user);

    if (sesi.statusSesi === "ditutup") {
      return res.status(422).json({ message: "Sesi sudah ditutup." });
    }

    await prisma.$transaction(async (tx) => {
      const daftarSiswa = await tx.siswa.findMany({
        where: { kelasId: sesi.guruMapel.kelasId, status: "Aktif" },
        select: { id: true },
      });

      const sudahTercatat = await tx.presensiSiswa.findMany({
        where: { sesiPresensiId: sesi.id },
        select: { siswaId: true },
      });
      const tercatatSet = new Set(sudahTercatat.map((p) => p.siswaId.toString()));

      const belumTercatat = daftarSiswa.filter((s) => !tercatatSet.has(s.id.toString()));

      if (belumTercatat.length > 0) {
        await tx.presensiSiswa.createMany({
          data: belumTercatat.map((s) => ({
            sesiPresensiId: sesi.id,
            siswaId: s.id,
            status: "Alpa",
            metode: "Sistem",
            waktuAbsen: new Date(),
          })),
        });
      }

      await tx.sesiPresensi.update({
        where: { id: sesi.id },
        data: { statusSesi: "ditutup", qrDitutupPada: new Date() },
      });
    });

    res.json({ message: "Sesi berhasil ditutup." });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------
// POST /presensi/scan  -> siswa scan QR, tervalidasi token & keanggotaan kelas
// Siswa harus login - siswaId diambil dari token JWT, bukan dari body
// ---------------------------------------------------------------------
const scanSchema = z.object({
  sesi_id: z.union([z.string(), z.number()]),
  token: z.string().min(10),
});

router.post("/presensi/scan", authenticate, requireRole("siswa"), async (req, res, next) => {
  try {
    const body = scanSchema.parse(req.body);
    const sesiId = BigInt(body.sesi_id);
    const siswaId = req.user.siswaId; // Diambil dari token JWT

    if (!siswaId) {
      return res.status(422).json({ message: "Akun Anda tidak terhubung dengan data siswa." });
    }

    const sesi = await prisma.sesiPresensi.findUnique({
      where: { id: sesiId },
      include: { guruMapel: true },
    });
    if (!sesi) {
      return res.status(404).json({ message: "Sesi presensi tidak ditemukan." });
    }
    if (sesi.statusSesi !== "dibuka") {
      return res.status(422).json({ message: "Sesi presensi belum/tidak dibuka." });
    }

    // Token harus persis cocok dengan token TERBARU milik sesi ini dan belum expired.
    const qrToken = await prisma.qrToken.findFirst({
      where: { sesiPresensiId: sesiId, token: body.token },
      orderBy: { createdAt: "desc" },
    });

    if (!qrToken) {
      return res.status(422).json({ message: "QR tidak valid." });
    }
    if (qrToken.expiredAt < new Date()) {
      return res.status(422).json({ message: "QR sudah kedaluwarsa, tunggu guru refresh QR." });
    }

    const siswa = await prisma.siswa.findUnique({ where: { id: siswaId } });
    if (!siswa) {
      return res.status(404).json({ message: "Data siswa tidak ditemukan." });
    }
    if (siswa.kelasId !== sesi.guruMapel.kelasId) {
      return res.status(422).json({ message: "Anda bukan siswa di kelas sesi ini." });
    }

    const hasil = await prisma.presensiSiswa.upsert({
      where: { sesiPresensiId_siswaId: { sesiPresensiId: sesiId, siswaId } },
      create: {
        sesiPresensiId: sesiId,
        siswaId,
        status: "Hadir",
        metode: "QR",
        waktuAbsen: new Date(),
      },
      update: {
        status: "Hadir",
        metode: "QR",
        waktuAbsen: new Date(),
      },
    });

    res.json(serialize({ message: "Kehadiran berhasil dicatat: Hadir.", data: hasil }));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------
// GET /presensi/history -> daftar sesi presensi beserta rekap kehadiran
// ---------------------------------------------------------------------
router.get("/presensi/history", authenticate, requireRole("admin", "guru"), async (req, res, next) => {
  try {
    const where =
      req.user.role === "admin"
        ? {}
        : { guruMapel: { guruId: req.user.guruId } };

    const sesiList = await prisma.sesiPresensi.findMany({
      where,
      include: {
        guruMapel: { include: { guru: true, mapel: true, kelas: true } },
        presensi: { include: { siswa: { select: { id: true, nama: true, nis: true } } } },
      },
      orderBy: { tanggal: "desc" },
    });

    const hasil = sesiList.map((sesi) => {
      const rekap = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0 };
      sesi.presensi.forEach((p) => {
        if (rekap[p.status] !== undefined) rekap[p.status]++;
      });
      return {
        id: sesi.id,
        tanggal: sesi.tanggal,
        jam_ke: sesi.jamKe,
        materi: sesi.materi,
        sub_materi: sesi.subMateri,
        status_sesi: sesi.statusSesi,
        guru: sesi.guruMapel?.guru?.nama,
        mapel: sesi.guruMapel?.mapel?.namaMapel,
        kelas: sesi.guruMapel?.kelas?.namaKelas,
        rekap,
        total_siswa: sesi.presensi.length,
      };
    });

    res.json(serialize(hasil));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------
// GET /presensi/history/export -> download Excel dengan rekap per siswa
// ---------------------------------------------------------------------
router.get("/presensi/history/export", authenticate, requireRole("admin", "guru"), async (req, res, next) => {
  try {
    // Filter dasar berdasarkan role
    const baseWhere =
      req.user.role === "admin"
        ? {}
        : { guruMapel: { guruId: req.user.guruId } };

    // Jika ada query ?sesi_id= (bisa multiple, dipisah koma), filter ke sesi tertentu saja
    let where = baseWhere;
    if (req.query.sesi_id) {
      const ids = String(req.query.sesi_id)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => BigInt(s));
      where = { ...baseWhere, id: { in: ids } };
    }

    const sesiList = await prisma.sesiPresensi.findMany({
      where,
      include: {
        guruMapel: { include: { guru: true, mapel: true, kelas: true } },
        presensi: {
          include: { siswa: { select: { id: true, nama: true, nis: true } } },
          orderBy: { siswa: { nama: "asc" } },
        },
      },
      orderBy: { tanggal: "desc" },
    });

    // Kumpulkan semua siswa unik yang ada di sesi
    const allSiswaMap = new Map(); // siswaId -> { nis, nama }
    sesiList.forEach((sesi) => {
      sesi.presensi.forEach((p) => {
        if (p.siswa) {
          allSiswaMap.set(p.siswaId.toString(), { nis: p.siswa.nis, nama: p.siswa.nama });
        }
      });
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "SIAKAD MA Al Iman Adiwerna";
    workbook.created = new Date();

    const headerFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF059669" } };
    const headerFont = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };

    const statusColor = {
      Hadir: "FFD1FAE5",   // hijau muda
      Sakit: "FFFEF3C7",   // kuning muda
      Izin: "FFDBEAFE",    // biru muda
      Alpa: "FFFEE2E2",    // merah muda
    };
    const statusFontColor = {
      Hadir: "FF065F46",
      Sakit: "FF92400E",
      Izin: "FF1E3A8A",
      Alpa: "FF7F1D1D",
    };

    // ================================================================
    // Sheet 1: Rekap per Sesi
    // ================================================================
    const wsRekap = workbook.addWorksheet("Rekap Sesi Presensi");
    wsRekap.columns = [
      { header: "No", key: "no", width: 5 },
      { header: "Tanggal", key: "tanggal", width: 14 },
      { header: "Jam Ke", key: "jam_ke", width: 10 },
      { header: "Guru", key: "guru", width: 22 },
      { header: "Mata Pelajaran", key: "mapel", width: 20 },
      { header: "Kelas", key: "kelas", width: 14 },
      { header: "Materi", key: "materi", width: 28 },
      { header: "Status Sesi", key: "status_sesi", width: 12 },
      { header: "Hadir", key: "hadir", width: 8 },
      { header: "Sakit", key: "sakit", width: 8 },
      { header: "Izin", key: "izin", width: 8 },
      { header: "Alpa", key: "alpa", width: 8 },
      { header: "Total Siswa", key: "total", width: 12 },
    ];

    wsRekap.getRow(1).eachCell((cell) => {
      cell.fill = headerFill;
      cell.font = headerFont;
      cell.alignment = { horizontal: "center" };
    });

    sesiList.forEach((sesi, idx) => {
      const rekap = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0 };
      sesi.presensi.forEach((p) => { if (rekap[p.status] !== undefined) rekap[p.status]++; });
      wsRekap.addRow({
        no: idx + 1,
        tanggal: new Date(sesi.tanggal).toLocaleDateString("id-ID"),
        jam_ke: sesi.jamKe || "-",
        guru: sesi.guruMapel?.guru?.nama || "-",
        mapel: sesi.guruMapel?.mapel?.namaMapel || "-",
        kelas: sesi.guruMapel?.kelas?.namaKelas || "-",
        materi: sesi.materi,
        status_sesi: sesi.statusSesi,
        hadir: rekap.Hadir,
        sakit: rekap.Sakit,
        izin: rekap.Izin,
        alpa: rekap.Alpa,
        total: sesi.presensi.length,
      });
    });

    // ================================================================
    // Sheet 2: Detail Kehadiran per Sesi (tiap baris = 1 siswa di 1 sesi)
    // ================================================================
    const wsDetail = workbook.addWorksheet("Detail Kehadiran");
    wsDetail.columns = [
      { header: "Tanggal", key: "tanggal", width: 14 },
      { header: "Kelas", key: "kelas", width: 14 },
      { header: "Mata Pelajaran", key: "mapel", width: 20 },
      { header: "Guru", key: "guru", width: 22 },
      { header: "Materi", key: "materi", width: 28 },
      { header: "NIS", key: "nis", width: 14 },
      { header: "Nama Siswa", key: "nama", width: 24 },
      { header: "Status", key: "status", width: 10 },
      { header: "Metode", key: "metode", width: 10 },
      { header: "Waktu Absen", key: "waktu", width: 20 },
    ];

    wsDetail.getRow(1).eachCell((cell) => {
      cell.fill = headerFill;
      cell.font = headerFont;
      cell.alignment = { horizontal: "center" };
    });

    sesiList.forEach((sesi) => {
      const kelasNama = sesi.guruMapel?.kelas?.namaKelas || "-";
      const mapelNama = sesi.guruMapel?.mapel?.namaMapel || "-";
      const guruNama = sesi.guruMapel?.guru?.nama || "-";
      const tgl = new Date(sesi.tanggal).toLocaleDateString("id-ID");

      if (sesi.presensi.length === 0) {
        wsDetail.addRow({
          tanggal: tgl, kelas: kelasNama, mapel: mapelNama, guru: guruNama,
          materi: sesi.materi, nis: "-", nama: "(Belum ada data presensi)",
          status: "-", metode: "-", waktu: "-",
        });
      } else {
        sesi.presensi.forEach((p) => {
          const row = wsDetail.addRow({
            tanggal: tgl, kelas: kelasNama, mapel: mapelNama, guru: guruNama,
            materi: sesi.materi,
            nis: p.siswa?.nis || "-",
            nama: p.siswa?.nama || "-",
            status: p.status,
            metode: p.metode,
            waktu: p.waktuAbsen ? new Date(p.waktuAbsen).toLocaleString("id-ID") : "-",
          });
          // Warnai kolom status sesuai nilai
          const statusCell = row.getCell("status");
          if (statusColor[p.status]) {
            statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: statusColor[p.status] } };
            statusCell.font = { bold: true, color: { argb: statusFontColor[p.status] } };
          }
          statusCell.alignment = { horizontal: "center" };
        });
      }
    });

    // ================================================================
    // Sheet 3: Rekap per Siswa (berapa kali Hadir/Sakit/Izin/Alpa)
    // ================================================================
    const wsPerSiswa = workbook.addWorksheet("Rekap per Siswa");

    // Kumpulkan data siswa unik dari semua sesi (siswa yang sudah pernah presensi)
    const siswaRekap = new Map(); // siswaId -> { nis, nama, Hadir, Sakit, Izin, Alpa }
    sesiList.forEach((sesi) => {
      sesi.presensi.forEach((p) => {
        if (!p.siswa) return;
        const key = p.siswaId.toString();
        if (!siswaRekap.has(key)) {
          siswaRekap.set(key, { nis: p.siswa.nis, nama: p.siswa.nama, Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0, total: 0 });
        }
        const entry = siswaRekap.get(key);
        if (entry[p.status] !== undefined) entry[p.status]++;
        entry.total++;
      });
    });

    wsPerSiswa.columns = [
      { header: "No", key: "no", width: 5 },
      { header: "NIS", key: "nis", width: 16 },
      { header: "Nama Siswa", key: "nama", width: 28 },
      { header: "Total Pertemuan", key: "total", width: 16 },
      { header: "Hadir", key: "hadir", width: 8 },
      { header: "Sakit", key: "sakit", width: 8 },
      { header: "Izin", key: "izin", width: 8 },
      { header: "Alpa", key: "alpa", width: 8 },
      { header: "% Kehadiran", key: "persen", width: 14 },
    ];

    wsPerSiswa.getRow(1).eachCell((cell) => {
      cell.fill = headerFill;
      cell.font = headerFont;
      cell.alignment = { horizontal: "center" };
    });

    let noSiswa = 1;
    siswaRekap.forEach((data) => {
      const persen = data.total > 0 ? ((data.Hadir / data.total) * 100).toFixed(1) + "%" : "0%";
      wsPerSiswa.addRow({
        no: noSiswa++,
        nis: data.nis,
        nama: data.nama,
        total: data.total,
        hadir: data.Hadir,
        sakit: data.Sakit,
        izin: data.Izin,
        alpa: data.Alpa,
        persen,
      });
    });

    // Nama file: lebih deskriptif jika hanya 1 sesi
    let fileName = "history_presensi.xlsx";
    if (sesiList.length === 1) {
      const s = sesiList[0];
      const tgl = new Date(s.tanggal).toISOString().slice(0, 10);
      const kls = s.guruMapel?.kelas?.namaKelas?.replace(/\s+/g, "_") || "kelas";
      const mpl = s.guruMapel?.mapel?.namaMapel?.replace(/\s+/g, "_") || "mapel";
      fileName = `presensi_${tgl}_${kls}_${mpl}.xlsx`;
    }

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename=${fileName}`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
