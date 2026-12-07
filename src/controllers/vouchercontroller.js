const voucherModel = require("../models/vouchermodel");

// Validasi angka positif
const isPositiveNumber = (value) =>
    Number.isFinite(Number(value)) && Number(value) > 0;

// Validasi angka tidak negatif
const isNonNegativeNumber = (value) =>
    Number.isFinite(Number(value)) && Number(value) >= 0;

// Validasi ID
const isValidId = (id) =>
    Number.isInteger(Number(id)) && Number(id) > 0;

// Membuat kode voucher otomatis berdasarkan nama dan kategori voucher
const generateVoucherCode = ({
    namaVoucher,
    jenisBonus,
    nilaiBonus,
    namaKategori
}) => {
    const nama = namaVoucher.trim().toLowerCase();

    if (nama === "logam akhir tahun") {
        return "VC-LOGAMDES";
    }

    if (nama === "setoran pertama") {
        return "VC-PERTAMA";
    }

    if (nama === "target 20 kg sebulan") {
        return "VC-TARGET20";
    }

    if (jenisBonus === "persentase" && namaKategori) {
        const kategori = namaKategori
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-zA-Z0-9]/g, "")
            .toUpperCase();

        const persentase = Number(nilaiBonus)
            .toString()
            .replace(/\./g, "");

        return `VC-${kategori}${persentase}`;
    }

    const kodeNama = namaVoucher
        .replace(/^bonus\s+/i, "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]/g, "")
        .toUpperCase();

    return `VC-${kodeNama}`;
};

// GET: Mengambil seluruh data voucher
const getAllVoucher = async (req, res) => {
    try {
        if (req.user.role === "pengurus" && !req.user.cabang_id) {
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

        if (req.user.role === "pengurus" && !req.user.cabang_id) {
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
    const {
        nama_voucher,
        deskripsi,
        jenis_bonus,
        nilai_bonus,
        maksimal_bonus,
        kategori_id,
        minimal_berat,
        cara_dapat,
        batas_pemakaian_per_nasabah,
        kuota_total,
        anggaran_bonus,
        cabang_id,
        tanggal_mulai,
        tanggal_selesai
    } = req.body;

    if (
        !nama_voucher ||
        !jenis_bonus ||
        nilai_bonus === undefined ||
        !cara_dapat
    ) {
        return res.status(400).json({
            success: false,
            message: "Nama, jenis bonus, nilai bonus, dan cara mendapatkan voucher wajib diisi."
        });
    }

    if (!isPositiveNumber(nilai_bonus)) {
        return res.status(400).json({
            success: false,
            message: "Nilai bonus harus lebih besar dari 0."
        });
    }

    if (
        jenis_bonus === "persentase" &&
        Number(nilai_bonus) > 100
    ) {
        return res.status(400).json({
            success: false,
            message: "Bonus persentase tidak boleh lebih dari 100%."
        });
    }

    if (!["persentase", "nominal_tetap"].includes(jenis_bonus)) {
        return res.status(400).json({
            success: false,
            message: "Jenis bonus tidak valid."
        });
    }

    if (!["klaim", "otomatis"].includes(cara_dapat)) {
        return res.status(400).json({
            success: false,
            message: "Cara mendapatkan voucher tidak valid."
        });
    }

    if (
        maksimal_bonus !== undefined &&
        maksimal_bonus !== null &&
        !isPositiveNumber(maksimal_bonus)
    ) {
        return res.status(400).json({
            success: false,
            message: "Maksimal bonus harus lebih besar dari 0."
        });
    }

    if (
        minimal_berat !== undefined &&
        minimal_berat !== null &&
        !isNonNegativeNumber(minimal_berat)
    ) {
        return res.status(400).json({
            success: false,
            message: "Minimal berat tidak boleh negatif."
        });
    }

    if (
        batas_pemakaian_per_nasabah !== undefined &&
        batas_pemakaian_per_nasabah !== null &&
        (
            !Number.isInteger(Number(batas_pemakaian_per_nasabah)) ||
            Number(batas_pemakaian_per_nasabah) <= 0
        )
    ) {
        return res.status(400).json({
            success: false,
            message: "Batas pemakaian per nasabah harus berupa bilangan bulat positif."
        });
    }

    if (
        kuota_total !== undefined &&
        kuota_total !== null &&
        (
            !Number.isInteger(Number(kuota_total)) ||
            Number(kuota_total) <= 0
        )
    ) {
        return res.status(400).json({
            success: false,
            message: "Kuota total harus berupa bilangan bulat positif."
        });
    }

    if (
        anggaran_bonus !== undefined &&
        anggaran_bonus !== null &&
        !isPositiveNumber(anggaran_bonus)
    ) {
        return res.status(400).json({
            success: false,
            message: "Anggaran bonus harus lebih besar dari 0."
        });
    }

    if (
        tanggal_mulai &&
        tanggal_selesai &&
        new Date(tanggal_selesai) < new Date(tanggal_mulai)
    ) {
        return res.status(400).json({
            success: false,
            message: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai."
        });
    }

    try {
        const kategori = kategori_id
            ? await voucherModel.getKategoriName(kategori_id)
            : null;

        if (kategori_id && !kategori) {
            return res.status(400).json({
                success: false,
                message: "Kategori sampah tidak ditemukan."
            });
        }

        const kodeVoucher = generateVoucherCode({
            namaVoucher: nama_voucher,
            jenisBonus: jenis_bonus,
            nilaiBonus: nilai_bonus,
            namaKategori: kategori
        });

        const result = await voucherModel.createVoucher([
            kodeVoucher,
            nama_voucher.trim(),
            deskripsi || null,
            jenis_bonus,
            nilai_bonus,
            maksimal_bonus ?? null,
            kategori_id ?? null,
            minimal_berat ?? null,
            cara_dapat,
            batas_pemakaian_per_nasabah ?? null,
            kuota_total ?? null,
            anggaran_bonus ?? null,
            cabang_id ?? null,
            tanggal_mulai || null,
            tanggal_selesai || null,
            req.user.id_user
        ]);

        return res.status(201).json({
            success: true,
            message: "Voucher berhasil ditambahkan.",
            data: result.rows[0]
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Kode voucher sudah digunakan."
            });
        }

        if (error.code === "23503") {
            return res.status(400).json({
                success: false,
                message: "Kategori, cabang, atau akun pembuat voucher tidak ditemukan."
            });
        }

        if (error.code === "23514" || error.code === "22P02") {
            return res.status(400).json({
                success: false,
                message: "Data voucher tidak sesuai dengan ketentuan database."
            });
        }

        console.error("Create Voucher Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Gagal menambahkan voucher."
        });
    }
};

// PUT: Memperbarui voucher
const updateVoucher = async (req, res) => {
    const { id } = req.params;

    const {
        nama_voucher,
        deskripsi,
        jenis_bonus,
        nilai_bonus,
        maksimal_bonus,
        kategori_id,
        minimal_berat,
        cara_dapat,
        batas_pemakaian_per_nasabah,
        kuota_total,
        anggaran_bonus,
        cabang_id,
        tanggal_mulai,
        tanggal_selesai,
        status_aktif
    } = req.body;

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "ID voucher tidak valid."
        });
    }

    if (
        !nama_voucher ||
        !jenis_bonus ||
        nilai_bonus === undefined ||
        !cara_dapat
    ) {
        return res.status(400).json({
            success: false,
            message: "Nama, jenis bonus, nilai bonus, dan cara mendapatkan voucher wajib diisi."
        });
    }

    if (!isPositiveNumber(nilai_bonus)) {
        return res.status(400).json({
            success: false,
            message: "Nilai bonus harus lebih besar dari 0."
        });
    }

    if (
        jenis_bonus === "persentase" &&
        Number(nilai_bonus) > 100
    ) {
        return res.status(400).json({
            success: false,
            message: "Bonus persentase tidak boleh lebih dari 100%."
        });
    }

    if (!["persentase", "nominal_tetap"].includes(jenis_bonus)) {
        return res.status(400).json({
            success: false,
            message: "Jenis bonus tidak valid."
        });
    }

    if (!["klaim", "otomatis"].includes(cara_dapat)) {
        return res.status(400).json({
            success: false,
            message: "Cara mendapatkan voucher tidak valid."
        });
    }

    if (
        maksimal_bonus !== undefined &&
        maksimal_bonus !== null &&
        !isPositiveNumber(maksimal_bonus)
    ) {
        return res.status(400).json({
            success: false,
            message: "Maksimal bonus harus lebih besar dari 0."
        });
    }

    if (
        minimal_berat !== undefined &&
        minimal_berat !== null &&
        !isNonNegativeNumber(minimal_berat)
    ) {
        return res.status(400).json({
            success: false,
            message: "Minimal berat tidak boleh negatif."
        });
    }

    if (
        batas_pemakaian_per_nasabah !== undefined &&
        batas_pemakaian_per_nasabah !== null &&
        (
            !Number.isInteger(Number(batas_pemakaian_per_nasabah)) ||
            Number(batas_pemakaian_per_nasabah) <= 0
        )
    ) {
        return res.status(400).json({
            success: false,
            message: "Batas pemakaian per nasabah harus berupa bilangan bulat positif."
        });
    }

    if (
        kuota_total !== undefined &&
        kuota_total !== null &&
        (
            !Number.isInteger(Number(kuota_total)) ||
            Number(kuota_total) <= 0
        )
    ) {
        return res.status(400).json({
            success: false,
            message: "Kuota total harus berupa bilangan bulat positif."
        });
    }

    if (
        anggaran_bonus !== undefined &&
        anggaran_bonus !== null &&
        !isPositiveNumber(anggaran_bonus)
    ) {
        return res.status(400).json({
            success: false,
            message: "Anggaran bonus harus lebih besar dari 0."
        });
    }

    if (
        tanggal_mulai &&
        tanggal_selesai &&
        new Date(tanggal_selesai) < new Date(tanggal_mulai)
    ) {
        return res.status(400).json({
            success: false,
            message: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai."
        });
    }

    if (typeof status_aktif !== "boolean") {
        return res.status(400).json({
            success: false,
            message: "Status aktif voucher harus berupa true atau false."
        });
    }

    try {
        const kategori = kategori_id
            ? await voucherModel.getKategoriName(kategori_id)
            : null;

        if (kategori_id && !kategori) {
            return res.status(400).json({
                success: false,
                message: "Kategori sampah tidak ditemukan."
            });
        }

        const kodeVoucher = generateVoucherCode({
            namaVoucher: nama_voucher,
            jenisBonus: jenis_bonus,
            nilaiBonus: nilai_bonus,
            namaKategori: kategori
        });

        const result = await voucherModel.updateVoucher([
            kodeVoucher,
            nama_voucher.trim(),
            deskripsi || null,
            jenis_bonus,
            nilai_bonus,
            maksimal_bonus ?? null,
            kategori_id ?? null,
            minimal_berat ?? null,
            cara_dapat,
            batas_pemakaian_per_nasabah ?? null,
            kuota_total ?? null,
            anggaran_bonus ?? null,
            cabang_id ?? null,
            tanggal_mulai || null,
            tanggal_selesai || null,
            status_aktif,
            Number(id)
        ]);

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
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Kode voucher sudah digunakan."
            });
        }

        if (error.code === "23503") {
            return res.status(400).json({
                success: false,
                message: "Kategori atau cabang tidak ditemukan."
            });
        }

        if (error.code === "23514" || error.code === "22P02") {
            return res.status(400).json({
                success: false,
                message: "Data voucher tidak sesuai dengan ketentuan database."
            });
        }

        console.error("Update Voucher Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Gagal memperbarui voucher."
        });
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

// GET: Mengambil katalog voucher yang dapat diklaim nasabah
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
    let client;

    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: "ID voucher tidak valid."
            });
        }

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

        const tanggalKedaluwarsa = voucher.tanggal_selesai || null;

        const result = await voucherModel.createVoucherClaim(
            client,
            Number(id),
            nasabah.id_nasabah,
            tanggalKedaluwarsa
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

        if (error.code === "23503") {
            return res.status(400).json({
                success: false,
                message: "Data voucher atau nasabah tidak valid."
            });
        }

        if (error.code === "23514" || error.code === "22P02") {
            return res.status(400).json({
                success: false,
                message: "Data klaim voucher tidak sesuai dengan ketentuan database."
            });
        }

        console.error("Klaim Voucher Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Gagal mengklaim voucher."
        });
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