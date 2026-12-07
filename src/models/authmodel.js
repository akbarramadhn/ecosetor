const pool = require("../config/db");

// Mengambil data pengguna berdasarkan username
const getUserByUsername = async (username) => {
  return await pool.query(
    `SELECT
      id_user,
      nama_lengkap,
      username,
      password_hash,
      role,
      status,
      wajib_ganti_password,
      cabang_id
    FROM users
    WHERE username = $1`,
    [username]
  );
};

// Memperbarui waktu login terakhir
const updateLastLogin = async (userId) => {
  return await pool.query(
    `UPDATE users
    SET terakhir_login = NOW(),
        updated_at = NOW()
    WHERE id_user = $1`,
    [userId]
  );
};

module.exports = {
  getUserByUsername,
  updateLastLogin
};