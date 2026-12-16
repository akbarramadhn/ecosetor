const transaksiModel = require("../models/transaksimodel");

const isValidId = (id) =>
    Number.isInteger(Number(id)) && Number(id) > 0;

// GET seluruh transaksi setoran
const getAllTransaksi = async (req, res) => {
    try {
        const isAdminPusat = req.user.role === "admin_pusat";
        let cabangId = req.user.cabang_id;

        if (isAdminPusat) {
            if (req.query.cabang_id !== undefined && req.query.cabang_id !== "") {
                if (!isValidId(req.query.cabang_id)) {
                    return res.status(400).json({
                        success: false,
                        message: "ID cabang tidak valid."
                    });
                }
                cabangId = Number(req.query.cabang_id);
            } else {
                cabangId = null;
            }
        } else if (!cabangId) {
            return res.status(400).json({
                success: false,
                message: "ID cabang tidak ditemukan pada akun pengurus."
            });
        }

        const data = await transaksiModel.getAllTransaksi(cabangId);

        return res.status(200).json({
            success: true,
            message: "Data transaksi setoran berhasil diambil.",
            total: data.length,
            data
        });
    } catch (error) {
        console.error("Get All Transaksi Error:", error);

        return res.status(500).json({
            success: false,
            message: "Gagal mengambil data transaksi."
        });
    }
};

// GET detail transaksi berdasarkan ID
const getTransaksiById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: "ID transaksi tidak valid."
            });
        }

        const data = await transaksiModel.getTransaksiById(
            Number(id),
            req.user.cabang_id
        );

        if (!data) {
            return res.status(404).json({
                success: false,
                message: "Transaksi tidak ditemukan."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Detail transaksi berhasil diambil.",
            data
        });
    } catch (error) {
        console.error("Get Transaksi By ID Error:", error);

        return res.status(500).json({
            success: false,
            message: "Gagal mengambil detail transaksi."
        });
    }
};

// POST membuat transaksi setoran
const createTransaksi = async (req, res) => {
    const {
        nasabah_id,
        detail_setoran,
        voucher_nasabah_id
    } = req.body;

    if (
        !isValidId(nasabah_id) ||
        !Array.isArray(detail_setoran) ||
        detail_setoran.length === 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Nasabah dan rincian setoran wajib diisi."
        });
    }

    if (
        voucher_nasabah_id !== undefined &&
        voucher_nasabah_id !== null &&
        !isValidId(voucher_nasabah_id)
    ) {
        return res.status(400).json({
            success: false,
            message: "ID voucher nasabah tidak valid."
        });
    }

    for (const item of detail_setoran) {
        if (
            !isValidId(item.jenis_sampah_id) ||
            !Number.isFinite(Number(item.berat)) ||
            Number(item.berat) <= 0 ||
            Number(item.berat) > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Setiap jenis sampah harus memiliki ID valid dan berat antara 0,1 sampai 100 kg."
            });
        }
    }

    if (!req.user.cabang_id) {
        return res.status(400).json({
            success: false,
            message: "ID cabang tidak ditemukan pada akun pengurus."
        });
    }

    try {
        const data = await transaksiModel.createTransaksi({
            nasabah_id: Number(nasabah_id),
            detail_setoran,
            voucher_nasabah_id: voucher_nasabah_id
                ? Number(voucher_nasabah_id)
                : null,
            cabang_id: req.user.cabang_id,
            dicatat_oleh: req.user.id_user
        });

        return res.status(201).json({
            success: true,
            message: "Transaksi setoran berhasil disimpan.",
            data
        });
    } catch (error) {
        const errorMessages = {
            NASABAH_TIDAK_DITEMUKAN: [404, "Data nasabah tidak ditemukan."],
            CABANG_NASABAH_TIDAK_SESUAI: [403, "Nasabah bukan bagian dari cabang Anda."],
            JENIS_SAMPAH_DUPLIKAT: [400, "Jenis sampah yang sama tidak boleh dimasukkan dua kali."],
            HARGA_SAMPAH_TIDAK_DITEMUKAN: [400, "Harga sampah tidak ditemukan atau tidak berlaku."],
            BERAT_TIDAK_VALID: [400, "Berat sampah harus lebih dari 0 dan maksimal 100 kg."],
            NILAI_SETORAN_TIDAK_VALID: [400, "Nilai setoran tidak valid."],
            VOUCHER_TIDAK_DITEMUKAN: [404, "Voucher nasabah tidak ditemukan."],
            VOUCHER_TIDAK_DAPAT_DIGUNAKAN: [400, "Voucher tidak dapat digunakan oleh nasabah ini."],
            VOUCHER_KEDALUWARSA: [400, "Voucher sudah kedaluwarsa."],
            VOUCHER_TIDAK_AKTIF: [400, "Voucher tidak aktif atau belum memasuki masa berlaku."],
            VOUCHER_BEDA_CABANG: [403, "Voucher tidak tersedia untuk cabang nasabah."],
            KATEGORI_VOUCHER_TIDAK_SESUAI: [400, "Kategori sampah tidak sesuai dengan voucher."],
            SYARAT_VOUCHER_TIDAK_TERPENUHI: [400, "Syarat penggunaan voucher belum terpenuhi."],
            KUOTA_VOUCHER_HABIS: [400, "Kuota voucher sudah habis."],
            ANGGARAN_VOUCHER_TIDAK_CUKUP: [400, "Anggaran bonus voucher tidak mencukupi."]
        };

        const mappedError = errorMessages[error.message];

        if (mappedError) {
            return res.status(mappedError[0]).json({
                success: false,
                message: mappedError[1]
            });
        }

        if (error.code === "23503") {
            return res.status(400).json({
                success: false,
                message: "Data nasabah, cabang, petugas, atau jenis sampah tidak valid."
            });
        }

        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Data transaksi memiliki nomor atau penggunaan voucher yang sudah tercatat."
            });
        }

        console.error("Create Transaksi Error:", error);

        return res.status(500).json({
            success: false,
            message: "Gagal menyimpan transaksi setoran."
        });
    }
};

// PUT memperbarui status dan catatan transaksi
const updateTransaksi = async (req, res) => {
    const { id } = req.params;
    const { status, catatan } = req.body;

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "ID transaksi tidak valid."
        });
    }

    if (status === undefined && catatan === undefined) {
        return res.status(400).json({
            success: false,
            message: "Status atau catatan harus diisi."
        });
    }

    if (
        status !== undefined &&
        !["berhasil", "ditolak"].includes(status)
    ) {
        return res.status(400).json({
            success: false,
            message: "Status transaksi setoran hanya dapat berupa berhasil atau ditolak."
        });
    }

    if (
        catatan !== undefined &&
        catatan !== null &&
        typeof catatan !== "string"
    ) {
        return res.status(400).json({
            success: false,
            message: "Catatan harus berupa teks."
        });
    }

    try {
        const data = await transaksiModel.updateTransaksi(
            Number(id),
            {
                status,
                catatan: catatan === undefined
                    ? undefined
                    : catatan?.trim() || null
            },
            req.user.id_user,
            req.user.cabang_id
        );

        return res.status(200).json({
            success: true,
            message: status === "ditolak"
                ? "Transaksi berhasil dibatalkan. Saldo dikoreksi dan voucher dikembalikan sesuai masa berlakunya."
                : "Transaksi berhasil diperbarui.",
            data
        });
    } catch (error) {
        const errorMessages = {
            TRANSAKSI_TIDAK_DITEMUKAN: [404, "Transaksi tidak ditemukan."],
            TRANSAKSI_SUDAH_DIBATALKAN: [400, "Transaksi sudah dibatalkan."],
            STATUS_SETORAN_TIDAK_VALID: [400, "Status transaksi setoran tidak valid."],
            MUTASI_SETORAN_TIDAK_VALID: [400, "Mutasi saldo transaksi tidak valid."],
            SALDO_TIDAK_CUKUP_UNTUK_PEMBATALAN: [400, "Saldo nasabah tidak mencukupi untuk membatalkan setoran."]
        };

        const mappedError = errorMessages[error.message];

        if (mappedError) {
            return res.status(mappedError[0]).json({
                success: false,
                message: mappedError[1]
            });
        }

        console.error("Update Transaksi Error:", error);

        return res.status(500).json({
            success: false,
            message: "Gagal memperbarui transaksi."
        });
    }
};

// DELETE membatalkan transaksi
const deleteTransaksi = async (req, res) => {
    const { id } = req.params;
    const { catatan } = req.body;

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "ID transaksi tidak valid."
        });
    }

    if (
        catatan !== undefined &&
        catatan !== null &&
        typeof catatan !== "string"
    ) {
        return res.status(400).json({
            success: false,
            message: "Catatan harus berupa teks."
        });
    }

    try {
        const data = await transaksiModel.cancelTransaksi(
            Number(id),
            req.user.id_user,
            req.user.cabang_id,
            catatan?.trim() || null
        );

        return res.status(200).json({
            success: true,
            message: "Transaksi berhasil dibatalkan. Saldo dikoreksi dan voucher dikembalikan sesuai masa berlakunya.",
            data
        });
    } catch (error) {
        const errorMessages = {
            TRANSAKSI_TIDAK_DITEMUKAN: [404, "Transaksi tidak ditemukan."],
            TRANSAKSI_SUDAH_DIBATALKAN: [400, "Transaksi sudah dibatalkan."],
            MUTASI_SETORAN_TIDAK_VALID: [400, "Mutasi saldo transaksi tidak valid."],
            SALDO_TIDAK_CUKUP_UNTUK_PEMBATALAN: [400, "Saldo nasabah tidak mencukupi untuk membatalkan setoran."]
        };

        const mappedError = errorMessages[error.message];

        if (mappedError) {
            return res.status(mappedError[0]).json({
                success: false,
                message: mappedError[1]
            });
        }

        console.error("Cancel Transaksi Error:", error);

        return res.status(500).json({
            success: false,
            message: "Gagal membatalkan transaksi."
        });
    }
};

module.exports = {
    getAllTransaksi,
    getTransaksiById,
    createTransaksi,
    updateTransaksi,
    deleteTransaksi
};