const pencairanModel = require("../models/pencairanmodel");

const validId = (value) => Number.isInteger(Number(value)) && Number(value) > 0;

const handleError = (res, error, label) => {
    console.error(`${label}:`, error);
    return res.status(error.status || 500).json({
        success: false,
        message: error.status ? error.message : "Terjadi kesalahan saat memproses permintaan."
    });
};

const buatPencairan = async (req, res) => {
    try {
        const { rekening_id, nominal, pin } = req.body;
        if (!validId(rekening_id) || nominal === undefined || typeof pin !== "string" || !/^\d{6}$/.test(pin)) {
            return res.status(400).json({ success: false, message: "Rekening, nominal, dan PIN enam digit wajib diisi dengan benar." });
        }
        const data = await pencairanModel.buatPencairan(req.user.id_user, { rekening_id: Number(rekening_id), nominal, pin });
        return res.status(201).json({ success: true, message: "Pengajuan pencairan berhasil dibuat.", data });
    } catch (error) { return handleError(res, error, "Buat Pencairan Error"); }
};

const buatTarikTunai = async (req, res) => {
    try {
        const { nominal, pin } = req.body;
        if (nominal === undefined || typeof pin !== "string" || !/^\d{6}$/.test(pin)) {
            return res.status(400).json({ success: false, message: "Nominal dan PIN enam digit wajib diisi." });
        }
        const data = await pencairanModel.buatTarikTunai(req.user.id_user, { nominal, pin });
        return res.status(201).json({ success: true, message: "Pengajuan tarik tunai berhasil dibuat. Saldo telah ditahan.", data });
    } catch (error) { return handleError(res, error, "Buat Tarik Tunai Error"); }
};

const daftar = (jenis) => async (req, res) => {
    try {
        const id = req.params.id ? Number(req.params.id) : null;
        if (id !== null && !validId(id)) return res.status(400).json({ success: false, message: "ID transaksi tidak valid." });
        const data = await pencairanModel.daftarTransaksi({
            userId: req.user.id_user,
            role: req.user.role,
            cabangId: req.user.cabang_id,
            jenis,
            id
        });
        if (id && !data) return res.status(404).json({ success: false, message: "Transaksi tidak ditemukan." });
        return res.status(200).json({ success: true, message: "Data transaksi berhasil diambil.", ...(Array.isArray(data) ? { total: data.length } : {}), data });
    } catch (error) { return handleError(res, error, "Daftar Transaksi Pencairan Error"); }
};

const ubahStatus = (aksi) => async (req, res) => {
    try {
        if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "ID transaksi tidak valid." });
        const { catatan } = req.body;
        if (["tolak"].includes(aksi) && (!catatan || !String(catatan).trim())) {
            return res.status(400).json({ success: false, message: "Catatan penolakan wajib diisi." });
        }
        const data = await pencairanModel.ubahStatusPencairan(
            Number(req.params.id), req.user.id_user, req.user.role, aksi,
            catatan ? String(catatan).trim() : null
        );
        return res.status(200).json({ success: true, message: "Status pencairan berhasil diperbarui.", data });
    } catch (error) { return handleError(res, error, `Ubah Status Pencairan ${aksi} Error`); }
};

const uploadBukti = async (req, res) => {
    try {
        if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "ID transaksi tidak valid." });
        if (!req.file) return res.status(400).json({ success: false, message: "File bukti transfer wajib diunggah." });
        const filePath = `/uploads/bukti-pencairan/${req.file.filename}`;
        const data = await pencairanModel.simpanBukti(Number(req.params.id), req.user.id_user, filePath);
        return res.status(201).json({ success: true, message: "Bukti transfer berhasil diunggah.", data });
    } catch (error) { return handleError(res, error, "Upload Bukti Pencairan Error"); }
};

const prosesTarikTunai = async (req, res) => {
    try {
        if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "ID transaksi tidak valid." });
        const data = await pencairanModel.prosesTarikTunai(Number(req.params.id), req.user.id_user, req.user.cabang_id);
        return res.status(200).json({ success: true, message: "Penyerahan uang tunai berhasil dikonfirmasi dan saldo telah dipotong.", data });
    } catch (error) { return handleError(res, error, "Proses Tarik Tunai Error"); }
};

const verifikasiTarikTunaiAdmin = async (req, res) => {
    try {
        if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "ID transaksi tidak valid." });
        const data = await pencairanModel.verifikasiTarikTunaiAdmin(Number(req.params.id), req.user.id_user, req.body.catatan);
        return res.status(200).json({ success: true, message: "Verifikasi administratif tarik tunai berhasil dicatat.", data });
    } catch (error) { return handleError(res, error, "Verifikasi Tarik Tunai Admin Error"); }
};

module.exports = {
    buatPencairan, buatTarikTunai, daftar,
    teruskanPencairan: ubahStatus("teruskan"),
    tolakPencairan: ubahStatus("tolak"),
    setujuiPencairan: ubahStatus("setujui"),
    berhasilPencairan: ubahStatus("berhasil"),
    gagalPencairan: ubahStatus("gagal"),
    uploadBukti, prosesTarikTunai, verifikasiTarikTunaiAdmin
};