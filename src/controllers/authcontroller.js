const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const authModel = require("../models/authmodel");

const login = async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: "Username dan password wajib diisi."
            });
        }

        const result = await authModel.getUserByUsername(username);

        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Username atau password salah."
            });
        }

        const user = result.rows[0];

        if (user.status !== "aktif") {
            return res.status(403).json({
                success: false,
                message: user.status === "menunggu_aktivasi"
                    ? "Akun belum diaktivasi."
                    : "Akun tidak aktif."
            });
        }

        const passwordValid = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordValid) {
            return res.status(401).json({
                success: false,
                message: "Username atau password salah."
            });
        }

        const token = jwt.sign(
            {
                id_user: user.id_user,
                username: user.username,
                role: user.role,
                cabang_id: user.cabang_id
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || "1d"
            }
        );

        await authModel.updateLastLogin(user.id_user);

        return res.status(200).json({
            success: true,
            message: "Login berhasil.",
            data: {
                token,
                user: {
                    id_user: user.id_user,
                    nama_lengkap: user.nama_lengkap,
                    username: user.username,
                    role: user.role,
                    cabang_id: user.cabang_id,
                    wajib_ganti_password: user.wajib_ganti_password
                }
            }
        });
    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            success: false,
            message: "Terjadi kesalahan pada server."
        });
    }
};

const changePassword = async (req, res) => {
    try {
        const {
            password_lama,
            password_baru,
            konfirmasi_password
        } = req.body;

        if (!password_lama || !password_baru || !konfirmasi_password) {
            return res.status(400).json({
                success: false,
                message: "Password lama, password baru, dan konfirmasi password wajib diisi."
            });
        }

        if (
            typeof password_lama !== "string" ||
            typeof password_baru !== "string" ||
            typeof konfirmasi_password !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Format password tidak valid."
            });
        }

        if (password_baru.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password baru minimal terdiri dari 8 karakter."
            });
        }

        if (password_baru !== konfirmasi_password) {
            return res.status(400).json({
                success: false,
                message: "Konfirmasi password baru tidak cocok."
            });
        }

        if (password_lama === password_baru) {
            return res.status(400).json({
                success: false,
                message: "Password baru harus berbeda dari password lama."
            });
        }

        const result = await authModel.changePassword(
            req.user.id_user,
            password_lama,
            password_baru
        );

        if (result.status === "user_tidak_ditemukan") {
            return res.status(404).json({
                success: false,
                message: "Pengguna tidak ditemukan."
            });
        }

        if (result.status === "password_salah") {
            return res.status(401).json({
                success: false,
                message: "Password lama tidak sesuai."
            });
        }

        if (result.status === "password_sama") {
            return res.status(400).json({
                success: false,
                message: "Password baru tidak boleh sama dengan password yang sedang digunakan."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Password berhasil diubah."
        });
    } catch (error) {
        console.error("Change password error:", error);

        return res.status(500).json({
            success: false,
            message: "Gagal mengubah password."
        });
    }
};

module.exports = {
    login,
    changePassword
};