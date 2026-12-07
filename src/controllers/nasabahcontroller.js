const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const nasabahModel = require("../models/nasabahmodel");

// GET: Mengambil seluruh nasabah berdasarkan cabang pengurus
const getNasabah = async (req, res) => {
    try {
        const cabangId = req.user.cabang_id;

        if (!cabangId) {
            return res.status(400).json({
                success: false,
                message: "ID cabang tidak ditemukan pada akun pengurus."
            });
        }

        const result = await nasabahModel.getAll(cabangId);

        return res.status(200).json({
            success: true,
            message: "Data nasabah berhasil diambil.",
            total: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error("Gagal mengambil data nasabah:", error.message);

        return res.status(500).json({
            success: false,
            message: "Terjadi kesalahan saat mengambil data nasabah."
        });
    }
};

// GET: Mengambil detail nasabah berdasarkan ID
const getNasabahById = async (req, res) => {
    try {
        const { id } = req.params;
        const cabangId = req.user.cabang_id;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "ID nasabah tidak valid."
            });
        }

        if (!cabangId) {
            return res.status(400).json({
                success: false,
                message: "ID cabang tidak ditemukan pada akun pengurus."
            });
        }

        const result = await nasabahModel.getById(id, cabangId);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Nasabah tidak ditemukan."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Detail nasabah berhasil diambil.",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Gagal mengambil detail nasabah:", error.message);

        return res.status(500).json({
            success: false,
            message: "Terjadi kesalahan saat mengambil detail nasabah."
        });
    }
};

// POST: Mendaftarkan nasabah baru
const createNasabah = async (req, res) => {
    const {
        nama_lengkap,
        username,
        nik,
        tanggal_lahir,
        alamat,
        nomor_hp
    } = req.body;

    if (!nama_lengkap || !username || !nik) {
        return res.status(400).json({
            success: false,
            message: "Nama lengkap, username, dan NIK wajib diisi."
        });
    }

    const cabangId = req.user.cabang_id;

    if (!cabangId) {
        return res.status(400).json({
            success: false,
            message: "ID cabang tidak ditemukan pada akun pengurus."
        });
    }

    try {
        const result = await nasabahModel.create(
            {
                nama_lengkap,
                username,
                nik,
                tanggal_lahir,
                alamat,
                nomor_hp,
                cabangId
            },
            async () => {
                const temporaryPassword = crypto.randomBytes(9).toString("base64url");
                const passwordHash = await bcrypt.hash(temporaryPassword, 10);

                const activationToken = crypto.randomBytes(32).toString("hex");

                const tokenHash = crypto
                    .createHash("sha256")
                    .update(activationToken)
                    .digest("hex");

                return {
                    temporaryPassword,
                    passwordHash,
                    activationToken,
                    tokenHash
                };
            }
        );

        if (result.status === "username_exists") {
            return res.status(409).json({
                success: false,
                message: "Username sudah digunakan."
            });
        }

        if (result.status === "nik_exists") {
            return res.status(409).json({
                success: false,
                message: "NIK sudah terdaftar."
            });
        }

        return res.status(201).json({
            success: true,
            message: "Nasabah berhasil didaftarkan.",
            data: {
                id_nasabah: result.data.id_nasabah,
                id_user: result.data.id_user,
                nomor_nasabah: result.data.nomor_nasabah,
                nama_lengkap,
                username,
                status: "menunggu_aktivasi"
            },
            activation: {
                token: result.credentials.activationToken,
                expires_in: "24 jam"
            },
            temporary_password: result.credentials.temporaryPassword
        });
    } catch (error) {
        console.error("Gagal mendaftarkan nasabah:", error.message);

        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Data nasabah sudah terdaftar atau terjadi duplikasi."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Terjadi kesalahan saat mendaftarkan nasabah."
        });
    }
};

// PUT: Memperbarui data nasabah
const updateNasabah = async (req, res) => {
    const { id } = req.params;
    const {
        nama_lengkap,
        tanggal_lahir,
        alamat,
        nomor_hp
    } = req.body;

    const cabangId = req.user.cabang_id;

    if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
        return res.status(400).json({
            success: false,
            message: "ID nasabah tidak valid."
        });
    }

    if (!cabangId) {
        return res.status(400).json({
            success: false,
            message: "ID cabang tidak ditemukan pada akun pengurus."
        });
    }

    const fields = ["nama_lengkap", "tanggal_lahir", "alamat", "nomor_hp"];
    const hasUpdate = fields.some((field) =>
        Object.prototype.hasOwnProperty.call(req.body, field)
    );

    if (!hasUpdate) {
        return res.status(400).json({
            success: false,
            message: "Tidak ada data yang dikirim untuk diperbarui."
        });
    }

    if (nama_lengkap !== undefined && (
        typeof nama_lengkap !== "string" || !nama_lengkap.trim()
    )) {
        return res.status(400).json({
            success: false,
            message: "Nama lengkap tidak boleh kosong."
        });
    }

    try {
        const result = await nasabahModel.update(id, cabangId, {
            nama_lengkap,
            tanggal_lahir,
            alamat,
            nomor_hp,
            updateTanggalLahir: Object.prototype.hasOwnProperty.call(req.body, "tanggal_lahir"),
            updateAlamat: Object.prototype.hasOwnProperty.call(req.body, "alamat"),
            updateNomorHp: Object.prototype.hasOwnProperty.call(req.body, "nomor_hp")
        });

        if (!result) {
            return res.status(404).json({
                success: false,
                message: "Nasabah tidak ditemukan."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Data nasabah berhasil diperbarui.",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Gagal memperbarui data nasabah:", error.message);

        return res.status(500).json({
            success: false,
            message: "Terjadi kesalahan saat memperbarui data nasabah."
        });
    }
};

// DELETE: Menonaktifkan akun nasabah (soft delete)
const deleteNasabah = async (req, res) => {
    try {
        const { id } = req.params;
        const cabangId = req.user.cabang_id;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "ID nasabah tidak valid."
            });
        }

        if (!cabangId) {
            return res.status(400).json({
                success: false,
                message: "ID cabang tidak ditemukan pada akun pengurus."
            });
        }

        const result = await nasabahModel.remove(id, cabangId);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Nasabah tidak ditemukan atau akun sudah nonaktif."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Akun nasabah berhasil dinonaktifkan.",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Gagal menonaktifkan nasabah:", error.message);

        return res.status(500).json({
            success: false,
            message: "Terjadi kesalahan saat menonaktifkan akun nasabah."
        });
    }
};

module.exports = {
    getNasabah,
    getNasabahById,
    createNasabah,
    updateNasabah,
    deleteNasabah
};