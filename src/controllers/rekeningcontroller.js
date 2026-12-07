const rekeningModel = require("../models/rekeningmodel");

// GET /api/rekening
const getAllRekening = async (req, res) => {
  try {
    const result = await rekeningModel.getAll(
      req.user.role,
      req.user.id_user,
      req.user.cabang_id
    );

    res.status(200).json({
      success: true,
      message: "Data rekening berhasil diambil",
      data: result.rows
    });
  } catch (error) {
    console.error("Get rekening error:", error);

    res.status(500).json({
      success: false,
      message: "Gagal mengambil data rekening"
    });
  }
};

// GET /api/rekening/:id
const getRekeningById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await rekeningModel.getById(id);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Rekening tidak ditemukan"
      });
    }

    const rekening = result.rows[0];

    if (
      req.user.role === "nasabah" &&
      rekening.user_id !== req.user.id_user
    ) {
      return res.status(403).json({
        success: false,
        message: "Tidak memiliki akses ke rekening ini"
      });
    }

    if (
      req.user.role === "pengurus" &&
      rekening.cabang_id !== req.user.cabang_id
    ) {
      return res.status(403).json({
        success: false,
        message: "Rekening berada di luar cabang Anda"
      });
    }

    delete rekening.user_id;
    delete rekening.cabang_id;

    res.status(200).json({
      success: true,
      message: "Detail rekening berhasil diambil",
      data: rekening
    });
  } catch (error) {
    console.error("Get rekening by ID error:", error);

    res.status(500).json({
      success: false,
      message: "Gagal mengambil detail rekening"
    });
  }
};

// POST /api/rekening
const createRekening = async (req, res) => {
  try {
    const {
      jenis_rekening,
      nama_bank_ewallet,
      nomor_rekening,
      nama_pemilik
    } = req.body;

    if (
      !jenis_rekening ||
      !nama_bank_ewallet ||
      !nomor_rekening ||
      !nama_pemilik
    ) {
      return res.status(400).json({
        success: false,
        message: "Semua data rekening wajib diisi"
      });
    }

    if (!["bank", "e_wallet"].includes(jenis_rekening)) {
      return res.status(400).json({
        success: false,
        message: "Jenis rekening harus bank atau e_wallet"
      });
    }

    const nasabahId = await rekeningModel.getNasabahId(
      req.user.id_user
    );

    if (!nasabahId) {
      return res.status(404).json({
        success: false,
        message: "Data nasabah tidak ditemukan"
      });
    }

    const result = await rekeningModel.create({
      nasabahId,
      jenis_rekening,
      nama_bank_ewallet,
      nomor_rekening,
      nama_pemilik
    });

    res.status(201).json({
      success: true,
      message: "Rekening berhasil ditambahkan dan menunggu verifikasi",
      data: result.rows[0]
    });
  } catch (error) {
    console.error("Create rekening error:", error);

    res.status(500).json({
      success: false,
      message: "Gagal menambahkan rekening"
    });
  }
};

// PUT /api/rekening/:id
const updateRekening = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      jenis_rekening,
      nama_bank_ewallet,
      nomor_rekening,
      nama_pemilik
    } = req.body;

    if (
      !jenis_rekening ||
      !nama_bank_ewallet ||
      !nomor_rekening ||
      !nama_pemilik
    ) {
      return res.status(400).json({
        success: false,
        message: "Semua data rekening wajib diisi"
      });
    }

    if (!["bank", "e_wallet"].includes(jenis_rekening)) {
      return res.status(400).json({
        success: false,
        message: "Jenis rekening harus bank atau e_wallet"
      });
    }

    const nasabahId = await rekeningModel.getNasabahId(
      req.user.id_user
    );

    const existing = await rekeningModel.getForUpdate(id);

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Rekening tidak ditemukan"
      });
    }

    const rekening = existing.rows[0];

    if (rekening.nasabah_id !== nasabahId) {
      return res.status(403).json({
        success: false,
        message: "Tidak memiliki akses untuk mengubah rekening ini"
      });
    }

    if (rekening.status_verifikasi === "terverifikasi") {
      return res.status(400).json({
        success: false,
        message: "Rekening yang sudah terverifikasi tidak dapat diubah"
      });
    }

    const result = await rekeningModel.update({
      jenis_rekening,
      nama_bank_ewallet,
      nomor_rekening,
      nama_pemilik,
      id
    });

    res.status(200).json({
      success: true,
      message: "Data rekening berhasil diperbarui dan menunggu verifikasi ulang",
      data: result.rows[0]
    });
  } catch (error) {
    console.error("Update rekening error:", error);

    res.status(500).json({
      success: false,
      message: "Gagal memperbarui rekening"
    });
  }
};

// DELETE /api/rekening/:id
const deleteRekening = async (req, res) => {
  try {
    const { id } = req.params;
    const nasabahId = await rekeningModel.getNasabahId(
      req.user.id_user
    );

    const existing = await rekeningModel.getForDelete(id, nasabahId);

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Rekening tidak ditemukan"
      });
    }

    if (existing.rows[0].status_verifikasi === "terverifikasi") {
      return res.status(400).json({
        success: false,
        message: "Rekening yang sudah terverifikasi tidak dapat dihapus"
      });
    }

    const history = await rekeningModel.getHistory(id);

    if (history.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Rekening memiliki riwayat verifikasi sehingga tidak dapat dihapus"
      });
    }

    await rekeningModel.remove(id);

    res.status(200).json({
      success: true,
      message: "Rekening berhasil dihapus"
    });
  } catch (error) {
    console.error("Delete rekening error:", error);

    res.status(500).json({
      success: false,
      message: "Gagal menghapus rekening"
    });
  }
};

module.exports = {
  getAllRekening,
  getRekeningById,
  createRekening,
  updateRekening,
  deleteRekening
};