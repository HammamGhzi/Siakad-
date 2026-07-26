const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  // Tahun ajaran aktif
  const tahunAjaran = await prisma.tahunAjaran.upsert({
    where: { nama_semester: { nama: "2025/2026", semester: "Ganjil" } },
    update: {},
    create: {
      nama: "2025/2026",
      semester: "Ganjil",
      tanggalMulai: new Date("2025-07-14"),
      tanggalSelesai: new Date("2025-12-20"),
      isAktif: true,
    },
  });

  // Admin default — password di-hash beneran pakai bcrypt, bukan placeholder
  const passwordHash = await bcrypt.hash("admin123", 12);
  await prisma.user.upsert({
    where: { email: "admin@maalimadiwerna.sch.id" },
    update: {
      nama: "Administrator",
      password: passwordHash,
      role: "admin",
      isActive: true,
    },
    create: {
      nama: "Administrator",
      email: "admin@maalimadiwerna.sch.id",
      password: passwordHash,
      role: "admin",
      isActive: true,
    },
  });

  // Beberapa mapel contoh
  const mapelList = [
    { kodeMapel: "MTK", namaMapel: "Matematika", kelompok: "Umum" },
    { kodeMapel: "BIN", namaMapel: "Bahasa Indonesia", kelompok: "Umum" },
    { kodeMapel: "BIG", namaMapel: "Bahasa Inggris", kelompok: "Umum" },
    { kodeMapel: "FIQ", namaMapel: "Fiqih", kelompok: "Agama" },
    { kodeMapel: "AA", namaMapel: "Akidah Akhlak", kelompok: "Agama" },
    { kodeMapel: "QH", namaMapel: "Quran Hadits", kelompok: "Agama" },
    { kodeMapel: "SKI", namaMapel: "Sejarah Kebudayaan Islam", kelompok: "Agama" },
    { kodeMapel: "TIK", namaMapel: "Informatika", kelompok: "Umum" },
  ];

  for (const m of mapelList) {
    await prisma.mapel.upsert({
      where: { kodeMapel: m.kodeMapel },
      update: {},
      create: m,
    });
  }

  console.log("Seed selesai.");
  console.log("Login admin -> email: admin@maalimadiwerna.sch.id | password: admin123");
  console.log("SEGERA GANTI password ini setelah login pertama kali.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
