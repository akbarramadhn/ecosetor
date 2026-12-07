const kategoriSampahModel = require("../models/kategorisampahmodel");

// GET seluruh kategori
const getAllKategori = async (req, res) => {
    try {
        const data = await kategoriSampahModel.getAll();

        return res.status(200).json({
            message: "Data kategori sampah berhasil diambil",
            data
        });
    } catch (error) {
        console.error("Get All Kategori Error:", error);

        return res.status(500).json({
            message: "Gagal mengambil data kategori sampah"
        });
    }
};

// GET kategori berdasarkan ID
const getKategoriById = async (req, res) => {
    try {
        const { id } = req.params;
        const data = await kategoriSampahModel.getById(id);

        if (!data) {
            return res.status(404).json({
                message: "Kategori sampah tidak ditemukan"
            });
        }

        return res.status(200).json({
            message: "Detail kategori sampah berhasil diambil",
            data
        });
    } catch (error) {
        console.error("Get Kategori By ID Error:", error);

        return res.status(500).json({
            message: "Gagal mengambil detail kategori sampah"
        });
    }
};

// POST menambahkan kategori
const createKategori = async (req, res) => {
    try {
        const { nama_kategori, deskripsi } = req.body;

        if (!nama_kategori || !nama_kategori.trim()) {
            return res.status(400).json({
                message: "Nama kategori wajib diisi"
            });
        }

        const data = await kategoriSampahModel.create(
            nama_kategori.trim(),
            deskripsi || null
        );

        return res.status(201).json({
            message: "Kategori sampah berhasil ditambahkan",
            data
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Nama kategori sudah digunakan"
            });
        }

        console.error("Create Kategori Error:", error);

        return res.status(500).json({
            message: "Gagal menambahkan kategori sampah"
        });
    }
};

// PUT memperbarui kategori
const updateKategori = async (req, res) => {
    try {
        const { id } = req.params;
        const { nama_kategori, deskripsi } = req.body;

        if (!nama_kategori || !nama_kategori.trim()) {
            return res.status(400).json({
                message: "Nama kategori wajib diisi"
            });
        }

        const data = await kategoriSampahModel.update(
            id,
            nama_kategori.trim(),
            deskripsi || null
        );

        if (!data) {
            return res.status(404).json({
                message: "Kategori sampah tidak ditemukan"
            });
        }

        return res.status(200).json({
            message: "Kategori sampah berhasil diperbarui",
            data
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Nama kategori sudah digunakan"
            });
        }

        console.error("Update Kategori Error:", error);

        return res.status(500).json({
            message: "Gagal memperbarui kategori sampah"
        });
    }
};

// DELETE kategori jika belum memiliki jenis sampah
const deleteKategori = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await kategoriSampahModel.remove(id);

        if (result.status === "not_found") {
            return res.status(404).json({
                message: "Kategori sampah tidak ditemukan"
            });
        }

        if (result.status === "has_types") {
            return res.status(409).json({
                message: "Kategori tidak dapat dihapus karena masih memiliki jenis sampah"
            });
        }

        return res.status(200).json({
            message: "Kategori sampah berhasil dihapus"
        });
    } catch (error) {
        console.error("Delete Kategori Error:", error);

        return res.status(500).json({
            message: "Gagal menghapus kategori sampah"
        });
    }
};

module.exports = {
    getAllKategori,
    getKategoriById,
    createKategori,
    updateKategori,
    deleteKategori
};