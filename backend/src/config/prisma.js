const { PrismaClient } = require("@prisma/client");

// Prisma otomatis melakukan parameterized query di balik layar untuk semua
// operasi (findMany, create, update, dst) sehingga aman dari SQL Injection
// selama kita tidak memakai $queryRawUnsafe dengan input mentah dari user.
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
});

module.exports = prisma;
