const verifikasiModel = require("../models/verifikasirekeningmodel");

// GET /api/verifikasi-rekening
const getAllVerifikasi = async (req, res) => {
  try {
    const result = await verifikasiModel.getAll(req.user.cabang_id);

    res.status(200).json({
      success: true,
      message: "Data rekening untuk verifikasi berhasil diambil",
      data: result.rows
    });
  } catch (error) {
    console.error("Get verifikasi error:", error);

    res.status(500).json({
      success: false,
      message: "Gagal mengambil data verifikasi rekening"
    });
  }
};

// GET /api/verifikasi-rekening/:id
const getVerifikasiById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await verifikasiModel.getById(
      id,
      req.user.cabang_id
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Rekening tidak ditemukan di cabang Anda"
      });
    }

    const history = await verifikasiModel.getHistory(id);

    res.status(200).json({
      success: true,
      message: "Detail verifikasi rekening berhasil diambil",
      data: {
        rekening: result.rows[0],
        riwayat_verifikasi: history.rows
      }
    });
  } catch (error) {
    console.error("Get verifikasi by ID error:", error);

    res.status(500).json({
      success: false,
      message: "Gagal mengambil detail verifikasi rekening"
    });
  }
};

// POST /api/verifikasi-rekening
const createVerifikasi = async (req, res) => {
  const client = await verifikasiModel.connect();

  try {
    const { rekening_id, status, catatan } = req.body;

    if (!rekening_id || !status) {
      return res.status(400).json({
        success: false,
        message: "ID rekening dan status verifikasi wajib diisi"
      });
    }

    if (!["terverifikasi", "ditolak"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status hanya boleh terverifikasi atau ditolak"
      });
    }

    await verifikasiModel.begin(client);

    const rekeningResult = await verifikasiModel.getLockedRekening(
      client,
      rekening_id
    );

    if (rekeningResult.rows.length === 0) {
      await verifikasiModel.rollback(client);

      return res.status(404).json({
        success: false,
        message: "Rekening tidak ditemukan"
      });
    }

    const rekening = rekeningResult.rows[0];

    if (rekening.cabang_id !== req.user.cabang_id) {
      await verifikasiModel.rollback(client);

      return res.status(403).json({
        success: false,
        message: "Rekening berada di luar cabang Anda"
      });
    }

    if (rekening.status_verifikasi === "terverifikasi") {
      await verifikasiModel.rollback(client);

      return res.status(400).json({
        success: false,
        message: "Rekening sudah terverifikasi"
      });
    }

    const verifikasiResult = await verifikasiModel.create(client, {
      rekening_id,
      userId: req.user.id_user,
      status,
      catatan: catatan || null
    });

    const rekeningUpdated = await verifikasiModel.updateRekeningStatus(
      client,
      status,
      rekening_id
    );

    await verifikasiModel.commit(client);

    res.status(201).json({
      success: true,
      message: status === "terverifikasi"
        ? "Rekening berhasil diverifikasi"
        : "Rekening berhasil ditolak",
      data: {
        verifikasi: verifikasiResult.rows[0],
        rekening: rekeningUpdated.rows[0]
      }
    });
  } catch (error) {
    await verifikasiModel.rollback(client);

    console.error("Create verifikasi error:", error);

    res.status(500).json({
      success: false,
      message: "Gagal memproses verifikasi rekening"
    });
  } finally {
    verifikasiModel.release(client);
  }
};

// PUT /api/verifikasi-rekening/:id
// Mengembalikan status rekening menjadi menunggu
const resetVerifikasi = async (req, res) => {
  const client = await verifikasiModel.connect();

  try {
    const { id } = req.params;
    const { catatan } = req.body;

    await verifikasiModel.begin(client);

    const rekeningResult = await verifikasiModel.getLockedRekening(
      client,
      id
    );

    if (rekeningResult.rows.length === 0) {
      await verifikasiModel.rollback(client);

      return res.status(404).json({
        success: false,
        message: "Rekening tidak ditemukan"
      });
    }

    const rekening = rekeningResult.rows[0];

    if (rekening.cabang_id !== req.user.cabang_id) {
      await verifikasiModel.rollback(client);

      return res.status(403).json({
        success: false,
        message: "Rekening berada di luar cabang Anda"
      });
    }

    if (rekening.status_verifikasi === "menunggu") {
      await verifikasiModel.rollback(client);

      return res.status(400).json({
        success: false,
        message: "Rekening sudah berstatus menunggu verifikasi"
      });
    }

    const historyResult = await verifikasiModel.createResetHistory(
      client,
      {
        id,
        userId: req.user.id_user,
        catatan: catatan || "Status dikembalikan ke menunggu verifikasi."
      }
    );

    const rekeningUpdated = await verifikasiModel.resetRekeningStatus(
      client,
      id
    );

    await verifikasiModel.commit(client);

    res.status(200).json({
      success: true,
      message: "Status rekening berhasil dikembalikan ke menunggu verifikasi",
      data: {
        verifikasi: historyResult.rows[0],
        rekening: rekeningUpdated.rows[0]
      }
    });
  } catch (error) {
    await verifikasiModel.rollback(client);

    console.error("Reset verifikasi error:", error);

    res.status(500).json({
      success: false,
      message: "Gagal mengembalikan status verifikasi rekening"
    });
  } finally {
    verifikasiModel.release(client);
  }
};

// DELETE /api/verifikasi-rekening/:id
// Menghapus hanya riwayat verifikasi yang masih menunggu
const deleteVerifikasi = async (req, res) => {
  const client = await verifikasiModel.connect();

  try {
    const { id } = req.params;

    await verifikasiModel.begin(client);

    const historyResult = await verifikasiModel.getLockedHistory(
      client,
      id
    );

    if (historyResult.rows.length === 0) {
      await verifikasiModel.rollback(client);

      return res.status(404).json({
        success: false,
        message: "Riwayat verifikasi tidak ditemukan"
      });
    }

    const history = historyResult.rows[0];

    if (history.cabang_id !== req.user.cabang_id) {
      await verifikasiModel.rollback(client);

      return res.status(403).json({
        success: false,
        message: "Riwayat verifikasi berada di luar cabang Anda"
      });
    }

    if (
      history.status !== "menunggu" ||
      history.status_rekening !== "menunggu"
    ) {
      await verifikasiModel.rollback(client);

      return res.status(400).json({
        success: false,
        message: "Hanya riwayat verifikasi berstatus menunggu yang dapat dihapus"
      });
    }

    await verifikasiModel.remove(client, id);

    await verifikasiModel.commit(client);

    res.status(200).json({
      success: true,
      message: "Riwayat verifikasi menunggu berhasil dihapus"
    });
  } catch (error) {
    await verifikasiModel.rollback(client);

    console.error("Delete verifikasi error:", error);

    res.status(500).json({
      success: false,
      message: "Gagal menghapus riwayat verifikasi"
    });
  } finally {
    verifikasiModel.release(client);
  }
};

module.exports = {
  getAllVerifikasi,
  getVerifikasiById,
  createVerifikasi,
  resetVerifikasi,
  deleteVerifikasi
};