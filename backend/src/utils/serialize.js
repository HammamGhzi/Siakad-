// Prisma mengembalikan kolom BigInt (id) sebagai tipe BigInt JS, yang tidak
// bisa langsung di-JSON.stringify. Fungsi ini mengubahnya jadi Number secara
// rekursif sebelum dikirim sebagai response.
//
// Kolom @db.Time() dari Prisma dikembalikan sebagai Date object dengan tanggal
// epoch (1970-01-01). Kita format jadi string "HH:MM" agar mudah dipakai frontend.
const TIME_KEYS = new Set(["jamMulai", "jamSelesai", "jam_mulai", "jam_selesai"]);

function serialize(data, parentKey) {
  if (data === null || data === undefined) return data;

  if (typeof data === "bigint") {
    return Number(data);
  }

  if (data instanceof Date) {
    // Jika key adalah field jam (Time), format sebagai "HH:MM"
    if (parentKey && TIME_KEYS.has(parentKey)) {
      const h = String(data.getUTCHours()).padStart(2, "0");
      const m = String(data.getUTCMinutes()).padStart(2, "0");
      return `${h}:${m}`;
    }
    return data;
  }

  if (Array.isArray(data)) {
    return data.map((item) => serialize(item, parentKey));
  }

  if (typeof data === "object") {
    const result = {};
    for (const key of Object.keys(data)) {
      result[key] = serialize(data[key], key);
    }
    return result;
  }

  return data;
}

module.exports = { serialize };
