const jenisSampahModel = require("../models/jenissampahmodel");

// GET seluruh jenis sampah
const getAllJenisSampah = async (req, res) => {
    try {
        const data = await jenisSampahModel.getAll();

        return res.status(200).json({
            message: "Data jenis sampah berhasil diambil",
            data
        });
    } catch (error) {
        console.error("Get All Jenis Sampah Error:", error);

        return res.status(500).json({
            message: "Gagal mengambil data jenis sampah"
        });
    }
};

// GET jenis sampah berdasarkan ID
const getJenisSampahById = async (req, res) => {
    try {
        const { id } = req.params;
        const data = await jenisSampahModel.getById(id);

        if (!data) {
            return res.status(404).json({
                message: "Jenis sampah tidak ditemukan"
            });
        }

        return res.status(200).json({
            message: "Detail jenis sampah berhasil diambil",
            data
        });
    } catch (error) {
        console.error("Get Jenis Sampah By ID Error:", error);

        return res.status(500).json({
            message: "Gagal mengambil detail jenis sampah"
        });
    }
};

// POST menambahkan jenis sampah
const createJenisSampah = async (req, res) => {
    try {
        const {
            kategori_id,
            nama_jenis,
            klasifikasi,
            deskripsi
        } = req.body;

        if (!kategori_id || !nama_jenis || !nama_jenis.trim()) {
            return res.status(400).json({
                message: "Kategori dan nama jenis sampah wajib diisi"
            });
        }

        const data = await jenisSampahModel.create({
            kategori_id,
            nama_jenis: nama_jenis.trim(),
            klasifikasi: klasifikasi || null,
            deskripsi: deskripsi || null
        });

        return res.status(201).json({
            message: "Jenis sampah berhasil ditambahkan",
            data
        });
    } catch (error) {
        if (error.code === "23503") {
            return res.status(400).json({
                message: "Kategori sampah tidak ditemukan"
            });
        }

        if (error.code === "22P02") {
            return res.status(400).json({
                message: "Nilai klasifikasi tidak valid"
            });
        }

        console.error("Create Jenis Sampah Error:", error);

        return res.status(500).json({
            message: "Gagal menambahkan jenis sampah"
        });
    }
};

// PUT memperbarui jenis sampah
const updateJenisSampah = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            kategori_id,
            nama_jenis,
            klasifikasi,
            deskripsi,
            status_aktif
        } = req.body;

        if (!kategori_id || !nama_jenis || !nama_jenis.trim()) {
            return res.status(400).json({
                message: "Kategori dan nama jenis sampah wajib diisi"
            });
        }

        const data = await jenisSampahModel.update(id, {
            kategori_id,
            nama_jenis: nama_jenis.trim(),
            klasifikasi: klasifikasi || null,
            deskripsi: deskripsi || null,
            status_aktif: status_aktif ?? null
        });

        if (!data) {
            return res.status(404).json({
                message: "Jenis sampah tidak ditemukan"
            });
        }

        return res.status(200).json({
            message: "Jenis sampah berhasil diperbarui",
            data
        });
    } catch (error) {
        if (error.code === "23503") {
            return res.status(400).json({
                message: "Kategori sampah tidak ditemukan"
            });
        }

        if (error.code === "22P02") {
            return res.status(400).json({
                message: "Nilai klasifikasi tidak valid"
            });
        }

        console.error("Update Jenis Sampah Error:", error);

        return res.status(500).json({
            message: "Gagal memperbarui jenis sampah"
        });
    }
};

// DELETE menonaktifkan jenis sampah
const deleteJenisSampah = async (req, res) => {
    try {
        const { id } = req.params;
        const data = await jenisSampahModel.remove(id);

        if (!data) {
            return res.status(404).json({
                message: "Jenis sampah tidak ditemukan atau sudah nonaktif"
            });
        }

        return res.status(200).json({
            message: "Jenis sampah berhasil dinonaktifkan",
            data
        });
    } catch (error) {
        console.error("Delete Jenis Sampah Error:", error);

        return res.status(500).json({
            message: "Gagal menonaktifkan jenis sampah"
        });
    }
};

module.exports = {
    getAllJenisSampah,
    getJenisSampahById,
    createJenisSampah,
    updateJenisSampah,
    deleteJenisSampah
};