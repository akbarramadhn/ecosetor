const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const authModel = require("../models/authmodel");

const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    // Validasi input
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username dan password wajib diisi",
      });
    }

    // Cari pengguna berdasarkan username
    const result = await authModel.getUserByUsername(username);

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Username atau password salah",
      });
    }

    const user = result.rows[0];

    // Periksa status akun
    if (user.status !== "aktif") {
      return res.status(403).json({
        success: false,
        message:
          user.status === "menunggu_aktivasi"
            ? "Akun belum diaktivasi"
            : "Akun tidak aktif",
      });
    }

    // Verifikasi password
    const passwordValid = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordValid) {
      return res.status(401).json({
        success: false,
        message: "Username atau password salah",
      });
    }

    // Buat JWT
    const token = jwt.sign(
      {
        id_user: user.id_user,
        username: user.username,
        role: user.role,
        cabang_id: user.cabang_id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || "1d",
      }
    );

    // Perbarui waktu login terakhir
    await authModel.updateLastLogin(user.id_user);

    return res.status(200).json({
      success: true,
      message: "Login berhasil",
      data: {
        token,
        user: {
          id_user: user.id_user,
          nama_lengkap: user.nama_lengkap,
          username: user.username,
          role: user.role,
          cabang_id: user.cabang_id,
          wajib_ganti_password: user.wajib_ganti_password,
        },
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server",
    });
  }
};

module.exports = { login };