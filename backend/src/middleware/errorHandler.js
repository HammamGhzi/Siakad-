function notFound(req, res) {
  res.status(404).json({ message: "Endpoint tidak ditemukan." });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  console.error(err);

  // Prisma unique constraint violation
  if (err.code === "P2002") {
    return res.status(409).json({
      message: `Data duplikat pada field: ${err.meta?.target || "tidak diketahui"}.`,
    });
  }

  // Prisma record not found
  if (err.code === "P2025") {
    return res.status(404).json({ message: "Data tidak ditemukan." });
  }

  if (err.name === "ZodError") {
    return res.status(422).json({
      message: "Data yang dikirim tidak valid.",
      errors: err.errors,
    });
  }

  res.status(err.status || 500).json({
    message: err.message || "Terjadi kesalahan pada server.",
  });
}

module.exports = { notFound, errorHandler };
