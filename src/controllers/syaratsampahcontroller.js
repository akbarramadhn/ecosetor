const syaratSampahModel = require("../models/syaratsampahmodel");

// GET seluruh syarat sampah
const getAllSyarat = async (req, res) => {
    try {
        const result = await syaratSampahModel.getAll();

        res.status(200).json({
            message: "Data syarat sampah berhasil diambil",
            data: result.rows
        });
    } catch (error) {
        console.error("Get All Syarat Error:", error);

        res.status(500).json({
            message: "Gagal mengambil data syarat sampah"
        });
    }
};

// GET syarat berdasarkan ID
const getSyaratById = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await syaratSampahModel.getById(id);

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Syarat sampah tidak ditemukan"
            });
        }

        res.status(200).json({
            message: "Detail syarat sampah berhasil diambil",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Get Syarat By ID Error:", error);

        res.status(500).json({
            message: "Gagal mengambil detail syarat sampah"
        });
    }
};

// POST menambahkan syarat sampah
const createSyarat = async (req, res) => {
    try {
        const {
            jenis_sampah_id,
            jenis_syarat,
            deskripsi
        } = req.body;

        const jenisSyaratValid = [
            "diterima",
            "tidak_diterima",
            "persiapan"
        ];

        if (
            !jenis_sampah_id ||
            !jenis_syarat ||
            !deskripsi ||
            !deskripsi.trim()
        ) {
            return res.status(400).json({
                message: "Jenis sampah, jenis syarat, dan deskripsi wajib diisi"
            });
        }

        if (!jenisSyaratValid.includes(jenis_syarat)) {
            return res.status(400).json({
                message: "Jenis syarat harus diterima, tidak_diterima, atau persiapan"
            });
        }

        const result = await syaratSampahModel.create({
            jenis_sampah_id,
            jenis_syarat,
            deskripsi: deskripsi.trim()
        });

        res.status(201).json({
            message: "Syarat sampah berhasil ditambahkan",
            data: result.rows[0]
        });
    } catch (error) {
        if (error.code === "23503") {
            return res.status(400).json({
                message: "Jenis sampah tidak ditemukan"
            });
        }

        if (error.code === "22P02") {
            return res.status(400).json({
                message: "Jenis syarat tidak valid"
            });
        }

        console.error("Create Syarat Error:", error);

        res.status(500).json({
            message: "Gagal menambahkan syarat sampah"
        });
    }
};

// PUT memperbarui syarat sampah
const updateSyarat = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            jenis_sampah_id,
            jenis_syarat,
            deskripsi
        } = req.body;

        const jenisSyaratValid = [
            "diterima",
            "tidak_diterima",
            "persiapan"
        ];

        if (
            !jenis_sampah_id ||
            !jenis_syarat ||
            !deskripsi ||
            !deskripsi.trim()
        ) {
            return res.status(400).json({
                message: "Jenis sampah, jenis syarat, dan deskripsi wajib diisi"
            });
        }

        if (!jenisSyaratValid.includes(jenis_syarat)) {
            return res.status(400).json({
                message: "Jenis syarat tidak valid"
            });
        }

        const result = await syaratSampahModel.update(id, {
            jenis_sampah_id,
            jenis_syarat,
            deskripsi: deskripsi.trim()
        });

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Syarat sampah tidak ditemukan"
            });
        }

        res.status(200).json({
            message: "Syarat sampah berhasil diperbarui",
            data: result.rows[0]
        });
    } catch (error) {
        if (error.code === "23503") {
            return res.status(400).json({
                message: "Jenis sampah tidak ditemukan"
            });
        }

        if (error.code === "22P02") {
            return res.status(400).json({
                message: "Jenis syarat tidak valid"
            });
        }

        console.error("Update Syarat Error:", error);

        res.status(500).json({
            message: "Gagal memperbarui syarat sampah"
        });
    }
};

// DELETE menghapus syarat sampah
const deleteSyarat = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await syaratSampahModel.remove(id);

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Syarat sampah tidak ditemukan"
            });
        }

        res.status(200).json({
            message: "Syarat sampah berhasil dihapus",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Delete Syarat Error:", error);

        res.status(500).json({
            message: "Gagal menghapus syarat sampah"
        });
    }
};

module.exports = {
    getAllSyarat,
    getSyaratById,
    createSyarat,
    updateSyarat,
    deleteSyarat
};