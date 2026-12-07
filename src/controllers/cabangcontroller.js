const cabangModel = require("../models/cabangmodel");

// GET seluruh cabang
const getAllCabang = async (req, res) => {
    try {
        const result = await cabangModel.getAll();

        res.status(200).json({
            message: "Data cabang berhasil diambil",
            data: result.rows
        });
    } catch (error) {
        console.error("Get All Cabang Error:", error);

        res.status(500).json({
            message: "Gagal mengambil data cabang"
        });
    }
};

// GET cabang berdasarkan ID
const getCabangById = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await cabangModel.getById(id);

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Cabang tidak ditemukan"
            });
        }

        res.status(200).json({
            message: "Detail cabang berhasil diambil",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Get Cabang By ID Error:", error);

        res.status(500).json({
            message: "Gagal mengambil detail cabang"
        });
    }
};

// POST menambahkan cabang
const createCabang = async (req, res) => {
    try {
        const {
            nama_cabang,
            alamat,
            latitude,
            longitude,
            nomor_telepon
        } = req.body;

        if (!nama_cabang || !nama_cabang.trim()) {
            return res.status(400).json({
                message: "Nama cabang wajib diisi"
            });
        }

        const result = await cabangModel.create({
            nama_cabang: nama_cabang.trim(),
            alamat: alamat || null,
            latitude: latitude ?? null,
            longitude: longitude ?? null,
            nomor_telepon: nomor_telepon || null
        });

        res.status(201).json({
            message: "Cabang berhasil ditambahkan",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Create Cabang Error:", error);

        res.status(500).json({
            message: "Gagal menambahkan cabang"
        });
    }
};

// PUT memperbarui data cabang
const updateCabang = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            nama_cabang,
            alamat,
            latitude,
            longitude,
            nomor_telepon,
            status_aktif
        } = req.body;

        if (!nama_cabang || !nama_cabang.trim()) {
            return res.status(400).json({
                message: "Nama cabang wajib diisi"
            });
        }

        const result = await cabangModel.update(id, {
            nama_cabang: nama_cabang.trim(),
            alamat: alamat || null,
            latitude: latitude ?? null,
            longitude: longitude ?? null,
            nomor_telepon: nomor_telepon || null,
            status_aktif: status_aktif ?? null
        });

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Cabang tidak ditemukan"
            });
        }

        res.status(200).json({
            message: "Data cabang berhasil diperbarui",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Update Cabang Error:", error);

        res.status(500).json({
            message: "Gagal memperbarui data cabang"
        });
    }
};

// DELETE menonaktifkan cabang
const deleteCabang = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await cabangModel.remove(id);

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Cabang tidak ditemukan atau sudah nonaktif"
            });
        }

        res.status(200).json({
            message: "Cabang berhasil dinonaktifkan",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Delete Cabang Error:", error);

        res.status(500).json({
            message: "Gagal menonaktifkan cabang"
        });
    }
};

module.exports = {
    getAllCabang,
    getCabangById,
    createCabang,
    updateCabang,
    deleteCabang
};