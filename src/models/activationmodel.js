const pool = require("../config/db");

// Membuat koneksi database
const connect = async () => {
  return await pool.connect();
};

// Memulai transaksi
const begin = async (client) => {
  return await client.query("BEGIN");
};

// Mengambil token aktivasi yang masih berlaku
const getValidToken = async (client, tokenHash) => {
  return await client.query(
    `SELECT id_token, user_id
    FROM token_aktivasi
    WHERE token_hash = $1
      AND used_at IS NULL
      AND expires_at > NOW()
    FOR UPDATE`,
    [tokenHash]
  );
};

// Mengambil data pengguna berdasarkan ID
const getUserById = async (client, userId) => {
  return await client.query(
    `SELECT id_user, status
    FROM users
    WHERE id_user = $1
    FOR UPDATE`,
    [userId]
  );
};

// Mengaktifkan akun dan memperbarui password
const activateUser = async (client, passwordHash, userId) => {
  return await client.query(
    `UPDATE users
    SET password_hash = $1,
        status = 'aktif',
        wajib_ganti_password = FALSE,
        diaktivasi_pada = NOW(),
        updated_at = NOW()
    WHERE id_user = $2`,
    [passwordHash, userId]
  );
};

// Menandai token aktivasi sudah digunakan
const markTokenAsUsed = async (client, tokenId) => {
  return await client.query(
    `UPDATE token_aktivasi
    SET used_at = NOW()
    WHERE id_token = $1`,
    [tokenId]
  );
};

// Menyimpan transaksi
const commit = async (client) => {
  return await client.query("COMMIT");
};

// Membatalkan transaksi
const rollback = async (client) => {
  return await client.query("ROLLBACK");
};

// Melepaskan koneksi
const release = (client) => {
  client.release();
};

module.exports = {
  connect,
  begin,
  getValidToken,
  getUserById,
  activateUser,
  markTokenAsUsed,
  commit,
  rollback,
  release
};