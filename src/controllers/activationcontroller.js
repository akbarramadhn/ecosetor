const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const activationModel = require("../models/activationmodel");

const activateAccount = async (req, res) => {
  const { token, password, confirmPassword } = req.body;

  if (!token || !password || !confirmPassword) {
    return res.status(400).json({
      success: false,
      message: "Token dan kedua kolom password wajib diisi."
    });
  }

  if (password !== confirmPassword) {
    return res.status(400).json({
      success: false,
      message: "Konfirmasi password tidak sesuai."
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      message: "Password minimal 8 karakter."
    });
  }

  const tokenHash = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  const client = await activationModel.connect();

  try {
    await activationModel.begin(client);

    const tokenResult = await activationModel.getValidToken(
      client,
      tokenHash
    );

    if (tokenResult.rows.length === 0) {
      await activationModel.rollback(client);

      return res.status(400).json({
        success: false,
        message: "Token aktivasi tidak valid atau sudah kedaluwarsa."
      });
    }

    const activationToken = tokenResult.rows[0];

    const userResult = await activationModel.getUserById(
      client,
      activationToken.user_id
    );

    if (
      userResult.rows.length === 0 ||
      userResult.rows[0].status !== "menunggu_aktivasi"
    ) {
      await activationModel.rollback(client);

      return res.status(400).json({
        success: false,
        message: "Akun tidak dapat diaktivasi."
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await activationModel.activateUser(
      client,
      passwordHash,
      activationToken.user_id
    );

    await activationModel.markTokenAsUsed(
      client,
      activationToken.id_token
    );

    await activationModel.commit(client);

    return res.status(200).json({
      success: true,
      message: "Akun berhasil diaktivasi. Silakan login."
    });
  } catch (error) {
    await activationModel.rollback(client);

    console.error("Activation error:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server."
    });
  } finally {
    activationModel.release(client);
  }
};

module.exports = { activateAccount };