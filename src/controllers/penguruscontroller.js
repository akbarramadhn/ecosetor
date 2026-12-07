const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const pengurusModel = require("../models/pengurusmodel");

// GET: Mengambil seluruh data pengurus
const getPengurus = async (req, res) => {
  try {
    const result = await pengurusModel.getAll();

    return res.status(200).json({
      success: true,
      message: "Data pengurus berhasil diambil.",
      total: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error("Gagal mengambil data pengurus:", error.message);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat mengambil data pengurus."
    });
  }
};

// GET: Mengambil detail pengurus berdasarkan ID
const getPengurusById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID pengurus tidak valid."
      });
    }

    const result = await pengurusModel.getById(Number(id));

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Pengurus tidak ditemukan."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Detail pengurus berhasil diambil.",
      data: result.rows[0]
    });
  } catch (error) {
    console.error("Gagal mengambil detail pengurus:", error.message);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat mengambil detail pengurus."
    });
  }
};

// POST: Menambahkan akun pengurus
const createPengurus = async (req, res) => {
  const { nama_lengkap, username, cabang_id } = req.body;

  if (
    !nama_lengkap ||
    typeof nama_lengkap !== "string" ||
    !nama_lengkap.trim() ||
    !username ||
    typeof username !== "string" ||
    !username.trim() ||
    cabang_id === undefined ||
    cabang_id === null
  ) {
    return res.status(400).json({
      success: false,
      message: "Nama lengkap, username, dan cabang wajib diisi."
    });
  }

  if (!Number.isInteger(Number(cabang_id)) || Number(cabang_id) <= 0) {
    return res.status(400).json({
      success: false,
      message: "ID cabang tidak valid."
    });
  }

  try {
    const existingUser = await pengurusModel.checkUsername(
      username.trim()
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Username sudah digunakan."
      });
    }

    const existingCabang = await pengurusModel.getCabangById(
      Number(cabang_id)
    );

    if (existingCabang.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Cabang tidak ditemukan."
      });
    }

    const temporaryPassword = crypto.randomBytes(9).toString("base64url");
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);

    const result = await pengurusModel.create({
      nama_lengkap: nama_lengkap.trim(),
      username: username.trim(),
      passwordHash,
      cabang_id: Number(cabang_id)
    });

    return res.status(201).json({
      success: true,
      message: "Akun pengurus berhasil ditambahkan.",
      data: {
        ...result.rows[0],
        nama_cabang: existingCabang.rows[0].nama_cabang
      },
      temporary_password: temporaryPassword
    });
  } catch (error) {
    console.error("Gagal menambahkan pengurus:", error.message);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Username sudah digunakan."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat menambahkan pengurus."
    });
  }
};

// PUT: Memperbarui data pengurus
const updatePengurus = async (req, res) => {
  const { id } = req.params;
  const { nama_lengkap, username, cabang_id } = req.body;

  if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
    return res.status(400).json({
      success: false,
      message: "ID pengurus tidak valid."
    });
  }

  if (
    !nama_lengkap ||
    typeof nama_lengkap !== "string" ||
    !nama_lengkap.trim() ||
    !username ||
    typeof username !== "string" ||
    !username.trim() ||
    cabang_id === undefined ||
    cabang_id === null
  ) {
    return res.status(400).json({
      success: false,
      message: "Nama lengkap, username, dan cabang wajib diisi."
    });
  }

  if (!Number.isInteger(Number(cabang_id)) || Number(cabang_id) <= 0) {
    return res.status(400).json({
      success: false,
      message: "ID cabang tidak valid."
    });
  }

  try {
    const existingPengurus = await pengurusModel.checkPengurus(
      Number(id)
    );

    if (existingPengurus.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Pengurus tidak ditemukan."
      });
    }

    const existingUsername = await pengurusModel.checkUsernameForUpdate(
      username.trim(),
      Number(id)
    );

    if (existingUsername.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Username sudah digunakan oleh pengguna lain."
      });
    }

    const existingCabang = await pengurusModel.getCabangName(
      Number(cabang_id)
    );

    if (existingCabang.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Cabang tidak ditemukan."
      });
    }

    const result = await pengurusModel.update({
      nama_lengkap: nama_lengkap.trim(),
      username: username.trim(),
      cabang_id: Number(cabang_id),
      id: Number(id)
    });

    return res.status(200).json({
      success: true,
      message: "Data pengurus berhasil diperbarui.",
      data: {
        ...result.rows[0],
        nama_cabang: existingCabang.rows[0].nama_cabang
      }
    });
  } catch (error) {
    console.error("Gagal memperbarui pengurus:", error.message);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Username sudah digunakan."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat memperbarui data pengurus."
    });
  }
};

// DELETE: Menonaktifkan akun pengurus (soft delete)
const deletePengurus = async (req, res) => {
  try {
    const { id } = req.params;

    if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID pengurus tidak valid."
      });
    }

    if (Number(id) === Number(req.user.id_user)) {
      return res.status(400).json({
        success: false,
        message: "Admin tidak dapat menonaktifkan akunnya sendiri melalui endpoint ini."
      });
    }

    const result = await pengurusModel.remove(Number(id));

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Pengurus tidak ditemukan atau akun sudah nonaktif."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Akun pengurus berhasil dinonaktifkan.",
      data: result.rows[0]
    });
  } catch (error) {
    console.error("Gagal menonaktifkan pengurus:", error.message);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat menonaktifkan akun pengurus."
    });
  }
};

module.exports = {
  getPengurus,
  getPengurusById,
  createPengurus,
  updatePengurus,
  deletePengurus
};