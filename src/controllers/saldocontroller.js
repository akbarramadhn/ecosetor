const saldoModel = require("../models/saldomodel");

const validId = (value) => Number.isInteger(Number(value)) && Number(value) > 0;

const getSaldo = async (req, res) => {
    try {
        const data = await saldoModel.getRingkasanSaldo(req.user.id_user);
        if (!data) return res.status(404).json({ success: false, message: "Data nasabah tidak ditemukan." });
        return res.status(200).json({ success: true, message: "Ringkasan saldo berhasil diambil.", data });
    } catch (error) {
        console.error("Get Saldo Error:", error);
        return res.status(500).json({ success: false, message: "Gagal mengambil saldo." });
    }
};

const getRiwayatSaldo = async (req, res) => {
    try {
        const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
        const offset = Math.max(Number(req.query.offset) || 0, 0);
        const data = await saldoModel.getRiwayatSaldo(req.user.id_user, limit, offset);
        if (!data) return res.status(404).json({ success: false, message: "Data nasabah tidak ditemukan." });
        return res.status(200).json({ success: true, message: "Riwayat mutasi saldo berhasil diambil.", total: data.length, limit, offset, data });
    } catch (error) {
        console.error("Get Riwayat Saldo Error:", error);
        return res.status(500).json({ success: false, message: "Gagal mengambil riwayat saldo." });
    }
};

const getDetailMutasi = async (req, res) => {
    try {
        if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "ID mutasi tidak valid." });
        const data = await saldoModel.getDetailMutasi(req.user.id_user, Number(req.params.id));
        if (!data) return res.status(404).json({ success: false, message: "Mutasi tidak ditemukan." });
        return res.status(200).json({ success: true, message: "Detail mutasi berhasil diambil.", data });
    } catch (error) {
        console.error("Get Detail Mutasi Error:", error);
        return res.status(500).json({ success: false, message: "Gagal mengambil detail mutasi." });
    }
};

module.exports = { getSaldo, getRiwayatSaldo, getDetailMutasi };