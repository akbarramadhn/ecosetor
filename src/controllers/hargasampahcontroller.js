const hargaSampahModel = require("../models/hargasampahmodel");

// GET seluruh riwayat harga
const getAllHarga = async (req, res) => {
    try {
        const result = await hargaSampahModel.getAll();

        res.status(200).json({
            message: "Riwayat harga sampah berhasil diambil",
            data: result.rows
        });
    } catch (error) {
        console.error("Get All Harga Error:", error);

        res.status(500).json({
            message: "Gagal mengambil data harga sampah"
        });
    }
};

// GET harga berdasarkan ID
const getHargaById = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await hargaSampahModel.getById(id);

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Data harga sampah tidak ditemukan"
            });
        }

        res.status(200).json({
            message: "Detail harga sampah berhasil diambil",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Get Harga By ID Error:", error);

        res.status(500).json({
            message: "Gagal mengambil detail harga sampah"
        });
    }
};

// POST menambahkan harga baru dan mengakhiri harga sebelumnya
const createHarga = async (req, res) => {
    try {
        const {
            jenis_sampah_id,
            harga_per_kg,
            berlaku_mulai
        } = req.body;

        if (
            !jenis_sampah_id ||
            harga_per_kg === undefined ||
            !berlaku_mulai
        ) {
            return res.status(400).json({
                message: "Jenis sampah, harga, dan tanggal mulai wajib diisi"
            });
        }

        if (!Number.isFinite(Number(harga_per_kg)) || Number(harga_per_kg) <= 0) {
            return res.status(400).json({
                message: "Harga per kg harus lebih besar dari 0"
            });
        }

        const result = await hargaSampahModel.create({
            jenis_sampah_id,
            harga_per_kg,
            berlaku_mulai
        });

        if (result.status === "jenis_not_found") {
            return res.status(404).json({
                message: "Jenis sampah tidak ditemukan"
            });
        }

        if (result.status === "invalid_start_date") {
            return res.status(400).json({
                message: "Tanggal mulai harga baru harus setelah tanggal mulai harga sebelumnya"
            });
        }

        res.status(201).json({
            message: "Harga sampah berhasil ditambahkan",
            data: result.data
        });
    } catch (error) {
        if (error.code === "23503") {
            return res.status(400).json({
                message: "Jenis sampah tidak ditemukan"
            });
        }

        if (error.code === "23514" || error.code === "22007") {
            return res.status(400).json({
                message: "Data harga atau tanggal tidak valid"
            });
        }

        console.error("Create Harga Error:", error);

        res.status(500).json({
            message: "Gagal menambahkan harga sampah"
        });
    }
};

// PUT memperbarui data harga
const updateHarga = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            harga_per_kg,
            berlaku_mulai,
            berlaku_sampai
        } = req.body;

        if (
            harga_per_kg === undefined ||
            !berlaku_mulai
        ) {
            return res.status(400).json({
                message: "Harga dan tanggal mulai wajib diisi"
            });
        }

        if (!Number.isFinite(Number(harga_per_kg)) || Number(harga_per_kg) <= 0) {
            return res.status(400).json({
                message: "Harga per kg harus lebih besar dari 0"
            });
        }

        const result = await hargaSampahModel.update(id, {
            harga_per_kg,
            berlaku_mulai,
            berlaku_sampai
        });

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Data harga sampah tidak ditemukan"
            });
        }

        res.status(200).json({
            message: "Data harga sampah berhasil diperbarui",
            data: result.rows[0]
        });
    } catch (error) {
        if (error.code === "23514" || error.code === "22007") {
            return res.status(400).json({
                message: "Data harga atau tanggal tidak valid"
            });
        }

        console.error("Update Harga Error:", error);

        res.status(500).json({
            message: "Gagal memperbarui harga sampah"
        });
    }
};

// DELETE mengakhiri masa berlaku harga aktif
const deleteHarga = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await hargaSampahModel.remove(id);

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Harga tidak ditemukan atau masa berlakunya sudah berakhir"
            });
        }

        res.status(200).json({
            message: "Masa berlaku harga berhasil diakhiri",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Delete Harga Error:", error);

        res.status(500).json({
            message: "Gagal mengakhiri masa berlaku harga"
        });
    }
};

module.exports = {
    getAllHarga,
    getHargaById,
    createHarga,
    updateHarga,
    deleteHarga
};