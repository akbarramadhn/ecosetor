const voucherModel = require("../models/vouchermodel");

const isPositiveNumber = (value) =>
    Number.isFinite(Number(value)) && Number(value) > 0;

const isNonNegativeNumber = (value) =>
    Number.isFinite(Number(value)) && Number(value) >= 0;

const isValidId = (id) =>
    Number.isInteger(Number(id)) && Number(id) > 0;

const isValidOptionalInteger = (value) =>
    value === undefined ||
    value === null ||
    (Number.isInteger(Number(value)) && Number(value) > 0);

const handleVoucherError = (res, error, action) => {
    if (error.code === "23505") {
        return res.status(409).json({
            success: false,
            message: "Kode voucher sudah digunakan."
        });
    }

    if (error.code === "23503") {
        return res.status(400).json({
            success: false,
            message: "Data kategori, cabang, akun, voucher, atau nasabah tidak ditemukan."
        });
    }

    if (error.code === "23514" || error.code === "22P02") {
        return res.status(400).json({
            success: false,
            message: "Data voucher tidak sesuai dengan ketentuan database."
        });
    }

    console.error(`${action} Error:`, error.message);

    return res.status(500).json({
        success: false,
        message: `Gagal ${action.toLowerCase()}.`
    });
};

const validateVoucherData = (data, isUpdate = false) => {
    const {
        kode_voucher,
        nama_voucher,
        jenis_bonus,
        nilai_bonus,
        maksimal_bonus,
        minimal_berat,
        cara_dapat,
        batas_pemakaian_per_nasabah,
        kuota_total,
        anggaran_bonus,
        tanggal_mulai,
        tanggal_selesai,
        status_aktif
    } = data;

    if (
        !kode_voucher ||
        !nama_voucher ||
        !jenis_bonus ||
        nilai_bonus === undefined ||
        !cara_dapat
    ) {
        return "Kode, nama, jenis bonus, nilai bonus, dan cara mendapatkan voucher wajib diisi.";
    }

    if (!isPositiveNumber(nilai_bonus)) {
        return "Nilai bonus harus lebih besar dari 0.";
    }

    if (
        jenis_bonus === "persentase" &&
        Number(nilai_bonus) > 100
    ) {
        return "Bonus persentase tidak boleh lebih dari 100%.";
    }

    if (!["persentase", "nominal_tetap"].includes(jenis_bonus)) {
        return "Jenis bonus tidak valid.";
    }

    if (!["klaim", "otomatis"].includes(cara_dapat)) {
        return "Cara mendapatkan voucher tidak valid.";
    }

    if (
        maksimal_bonus !== undefined &&
        maksimal_bonus !== null &&
        !isPositiveNumber(maksimal_bonus)
    ) {
        return "Maksimal bonus harus lebih besar dari 0.";
    }

    if (
        minimal_berat !== undefined &&
        minimal_berat !== null &&
        !isNonNegativeNumber(minimal_berat)
    ) {
        return "Minimal berat tidak boleh negatif.";
    }

    if (!isValidOptionalInteger(batas_pemakaian_per_nasabah)) {
        return "Batas pemakaian per nasabah harus berupa bilangan bulat positif.";
    }

    if (!isValidOptionalInteger(kuota_total)) {
        return "Kuota total harus berupa bilangan bulat positif.";
    }

    if (
        anggaran_bonus !== undefined &&
        anggaran_bonus !== null &&
        !isPositiveNumber(anggaran_bonus)
    ) {
        return "Anggaran bonus harus lebih besar dari 0.";
    }

    if (
        tanggal_mulai &&
        tanggal_selesai &&
        new Date(tanggal_selesai) < new Date(tanggal_mulai)
    ) {
        return "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.";
    }

    if (isUpdate && typeof status_aktif !== "boolean") {
        return "Status aktif voucher harus berupa true atau false.";
    }

    return null;
};

// GET: Mengambil seluruh data voucher
const getAllVoucher = async (req, res) => {
    try {
        if (
            req.user.role === "pengurus" &&
            !req.user.cabang_id
        ) {
            return res.status(400).json({
                success: false,
                message: "ID cabang tidak ditemukan pada akun pengurus."
            });
        }

        const result = await voucherModel.getAllVoucher(
            req.user.role,
            req.user.cabang_id
        );

        return res.status(200).json({
            success: true,
            message: "Data voucher berhasil diambil.",
            total: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error("Get All Voucher Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Gagal mengambil data voucher."
        });
    }
};

// GET: Mengambil detail voucher berdasarkan ID
const getVoucherById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: "ID voucher tidak valid."
            });
        }

        if (
            req.user.role === "pengurus" &&
            !req.user.cabang_id
        ) {
            return res.status(400).json({
                success: false,
                message: "ID cabang tidak ditemukan pada akun pengurus."
            });
        }

        const result = await voucherModel.getVoucherById(
            Number(id),
            req.user.role,
            req.user.cabang_id
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Voucher tidak ditemukan."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Detail voucher berhasil diambil.",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Get Voucher By ID Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Gagal mengambil detail voucher."
        });
    }
};

// POST: Membuat voucher baru
const createVoucher = async (req, res) => {
    const data = req.body;
    const validationError = validateVoucherData(data);

    if (validationError) {
        return res.status(400).json({
            success: false,
            message: validationError
        });
    }

    try {
        const values = [
            data.kode_voucher.trim(),
            data.nama_voucher.trim(),
            data.deskripsi || null,
            data.jenis_bonus,
            data.nilai_bonus,
            data.maksimal_bonus ?? null,
            data.kategori_id ?? null,
            data.minimal_berat ?? null,
            data.cara_dapat,
            data.batas_pemakaian_per_nasabah ?? null,
            data.kuota_total ?? null,
            data.anggaran_bonus ?? null,
            data.cabang_id ?? null,
            data.tanggal_mulai || null,
            data.tanggal_selesai || null,
            req.user.id_user
        ];

        const result = await voucherModel.createVoucher(values);

        return res.status(201).json({
            success: true,
            message: "Voucher berhasil ditambahkan.",
            data: result.rows[0]
        });
    } catch (error) {
        return handleVoucherError(res, error, "Menambahkan voucher");
    }
};

// PUT: Memperbarui voucher
const updateVoucher = async (req, res) => {
    const { id } = req.params;
    const data = req.body;

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "ID voucher tidak valid."
        });
    }

    const validationError = validateVoucherData(data, true);

    if (validationError) {
        return res.status(400).json({
            success: false,
            message: validationError
        });
    }

    try {
        const values = [
            data.kode_voucher.trim(),
            data.nama_voucher.trim(),
            data.deskripsi || null,
            data.jenis_bonus,
            data.nilai_bonus,
            data.maksimal_bonus ?? null,
            data.kategori_id ?? null,
            data.minimal_berat ?? null,
            data.cara_dapat,
            data.batas_pemakaian_per_nasabah ?? null,
            data.kuota_total ?? null,
            data.anggaran_bonus ?? null,
            data.cabang_id ?? null,
            data.tanggal_mulai || null,
            data.tanggal_selesai || null,
            data.status_aktif,
            Number(id)
        ];

        const result = await voucherModel.updateVoucher(values);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Voucher tidak ditemukan."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Voucher berhasil diperbarui.",
            data: result.rows[0]
        });
    } catch (error) {
        return handleVoucherError(res, error, "Memperbarui voucher");
    }
};

// DELETE: Menonaktifkan voucher
const deleteVoucher = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: "ID voucher tidak valid."
            });
        }

        const result = await voucherModel.deleteVoucher(Number(id));

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Voucher tidak ditemukan atau sudah nonaktif."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Voucher berhasil dinonaktifkan.",
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Delete Voucher Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Gagal menonaktifkan voucher."
        });
    }
};

// GET: Mengambil katalog voucher nasabah
const getKatalogVoucher = async (req, res) => {
    try {
        const nasabah = await voucherModel.getNasabahLogin(req.user.id_user);

        if (!nasabah) {
            return res.status(404).json({
                success: false,
                message: "Data nasabah tidak ditemukan."
            });
        }

        const result = await voucherModel.getKatalogVoucher(
            nasabah.id_nasabah,
            nasabah.cabang_id
        );

        return res.status(200).json({
            success: true,
            message: "Katalog voucher berhasil diambil.",
            total: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error("Get Katalog Voucher Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Gagal mengambil katalog voucher."
        });
    }
};

// GET: Mengambil voucher milik nasabah
const getVoucherSaya = async (req, res) => {
    try {
        const nasabah = await voucherModel.getNasabahLogin(req.user.id_user);

        if (!nasabah) {
            return res.status(404).json({
                success: false,
                message: "Data nasabah tidak ditemukan."
            });
        }

        const result = await voucherModel.getVoucherSaya(nasabah.id_nasabah);

        return res.status(200).json({
            success: true,
            message: "Voucher milik nasabah berhasil diambil.",
            total: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error("Get Voucher Saya Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Gagal mengambil voucher milik nasabah."
        });
    }
};

// POST: Nasabah mengklaim voucher
const klaimVoucher = async (req, res) => {
    const { id } = req.params;

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "ID voucher tidak valid."
        });
    }

    let client;

    try {
        client = await voucherModel.connect();
        await voucherModel.begin(client);

        const nasabah = await voucherModel.getNasabahLogin(
            req.user.id_user,
            client
        );

        if (!nasabah) {
            await voucherModel.rollback(client);

            return res.status(404).json({
                success: false,
                message: "Data nasabah tidak ditemukan."
            });
        }

        const voucherResult = await voucherModel.getVoucherForClaim(
            client,
            Number(id)
        );

        if (voucherResult.rows.length === 0) {
            await voucherModel.rollback(client);

            return res.status(404).json({
                success: false,
                message: "Voucher tidak ditemukan."
            });
        }

        const voucher = voucherResult.rows[0];

        if (!voucher.status_aktif) {
            await voucherModel.rollback(client);

            return res.status(400).json({
                success: false,
                message: "Voucher sudah tidak aktif."
            });
        }

        if (voucher.cara_dapat !== "klaim") {
            await voucherModel.rollback(client);

            return res.status(400).json({
                success: false,
                message: "Voucher ini diberikan secara otomatis dan tidak dapat diklaim manual."
            });
        }

        if (
            voucher.tanggal_mulai &&
            new Date(voucher.tanggal_mulai) > new Date()
        ) {
            await voucherModel.rollback(client);

            return res.status(400).json({
                success: false,
                message: "Periode klaim voucher belum dimulai."
            });
        }

        if (
            voucher.tanggal_selesai &&
            new Date(voucher.tanggal_selesai) < new Date()
        ) {
            await voucherModel.rollback(client);

            return res.status(400).json({
                success: false,
                message: "Masa berlaku voucher sudah berakhir."
            });
        }

        if (
            voucher.cabang_id !== null &&
            Number(voucher.cabang_id) !== Number(nasabah.cabang_id)
        ) {
            await voucherModel.rollback(client);

            return res.status(403).json({
                success: false,
                message: "Voucher tidak tersedia untuk cabang nasabah."
            });
        }

        const jumlahKlaim = await voucherModel.countVoucherClaims(
            client,
            Number(id)
        );

        if (
            voucher.kuota_total !== null &&
            Number(jumlahKlaim.rows[0].total) >= Number(voucher.kuota_total)
        ) {
            await voucherModel.rollback(client);

            return res.status(400).json({
                success: false,
                message: "Kuota voucher sudah habis."
            });
        }

        const klaimNasabah = await voucherModel.countClaimsByNasabah(
            client,
            Number(id),
            nasabah.id_nasabah
        );

        if (
            voucher.batas_pemakaian_per_nasabah !== null &&
            Number(klaimNasabah.rows[0].total) >=
                Number(voucher.batas_pemakaian_per_nasabah)
        ) {
            await voucherModel.rollback(client);

            return res.status(400).json({
                success: false,
                message: "Batas klaim voucher untuk nasabah ini sudah tercapai."
            });
        }

        const result = await voucherModel.createVoucherClaim(
            client,
            Number(id),
            nasabah.id_nasabah,
            voucher.tanggal_selesai || null
        );

        await voucherModel.commit(client);

        return res.status(201).json({
            success: true,
            message: "Voucher berhasil diklaim.",
            data: result.rows[0]
        });
    } catch (error) {
        if (client) {
            await voucherModel.rollback(client).catch(() => {});
        }

        return handleVoucherError(res, error, "Mengklaim voucher");
    } finally {
        if (client) {
            client.release();
        }
    }
};

module.exports = {
    getAllVoucher,
    getVoucherById,
    createVoucher,
    updateVoucher,
    deleteVoucher,
    getKatalogVoucher,
    getVoucherSaya,
    klaimVoucher
};