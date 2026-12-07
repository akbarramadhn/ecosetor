const pool = require("../config/db");

// GET: Mengambil seluruh data pengurus
const getAll = async () => {
  return await pool.query(
    `SELECT
      u.id_user,
      u.nama_lengkap,
      u.username,
      u.status,
      u.wajib_ganti_password,
      u.cabang_id,
      c.nama_cabang,
      u.terakhir_login,
      u.created_at
    FROM users u
    LEFT JOIN cabang c ON u.cabang_id = c.id_cabang
    WHERE u.role = 'pengurus'
    ORDER BY u.id_user ASC`
  );
};

// GET: Mengambil detail pengurus berdasarkan ID
const getById = async (id) => {
  return await pool.query(
    `SELECT
      u.id_user,
      u.nama_lengkap,
      u.username,
      u.role,
      u.status,
      u.wajib_ganti_password,
      u.cabang_id,
      c.nama_cabang,
      u.terakhir_login,
      u.created_at
    FROM users u
    LEFT JOIN cabang c ON u.cabang_id = c.id_cabang
    WHERE u.id_user = $1
      AND u.role = 'pengurus'`,
    [id]
  );
};

// GET: Memeriksa username yang sudah digunakan
const checkUsername = async (username) => {
  return await pool.query(
    "SELECT id_user FROM users WHERE username = $1",
    [username]
  );
};

// GET: Memeriksa keberadaan cabang beserta namanya
const getCabangById = async (cabangId) => {
  return await pool.query(
    "SELECT id_cabang, nama_cabang FROM cabang WHERE id_cabang = $1",
    [cabangId]
  );
};

// POST: Menambahkan akun pengurus
const create = async (data) => {
  const { nama_lengkap, username, passwordHash, cabang_id } = data;

  return await pool.query(
    `INSERT INTO users (
      nama_lengkap,
      username,
      password_hash,
      role,
      status,
      wajib_ganti_password,
      cabang_id
    )
    VALUES ($1, $2, $3, 'pengurus', 'aktif', TRUE, $4)
    RETURNING
      id_user,
      nama_lengkap,
      username,
      role,
      status,
      wajib_ganti_password,
      cabang_id,
      created_at`,
    [
      nama_lengkap,
      username,
      passwordHash,
      cabang_id
    ]
  );
};

// GET: Memeriksa keberadaan pengurus berdasarkan ID
const checkPengurus = async (id) => {
  return await pool.query(
    `SELECT id_user
    FROM users
    WHERE id_user = $1 AND role = 'pengurus'`,
    [id]
  );
};

// GET: Memeriksa username milik pengguna lain
const checkUsernameForUpdate = async (username, id) => {
  return await pool.query(
    `SELECT id_user
    FROM users
    WHERE username = $1 AND id_user <> $2`,
    [username, id]
  );
};

// GET: Mengambil nama cabang
const getCabangName = async (cabangId) => {
  return await pool.query(
    "SELECT nama_cabang FROM cabang WHERE id_cabang = $1",
    [cabangId]
  );
};

// PUT: Memperbarui data pengurus
const update = async (data) => {
  const { nama_lengkap, username, cabang_id, id } = data;

  return await pool.query(
    `UPDATE users
    SET
      nama_lengkap = $1,
      username = $2,
      cabang_id = $3,
      updated_at = NOW()
    WHERE id_user = $4
      AND role = 'pengurus'
    RETURNING
      id_user,
      nama_lengkap,
      username,
      role,
      status,
      wajib_ganti_password,
      cabang_id,
      updated_at`,
    [
      nama_lengkap,
      username,
      cabang_id,
      id
    ]
  );
};

// DELETE: Menonaktifkan akun pengurus (soft delete)
const remove = async (id) => {
  return await pool.query(
    `UPDATE users
    SET
      status = 'nonaktif',
      updated_at = NOW()
    WHERE id_user = $1
      AND role = 'pengurus'
      AND status <> 'nonaktif'
    RETURNING
      id_user,
      nama_lengkap,
      username,
      role,
      status,
      cabang_id`,
    [id]
  );
};

module.exports = {
  getAll,
  getById,
  checkUsername,
  getCabangById,
  create,
  checkPengurus,
  checkUsernameForUpdate,
  getCabangName,
  update,
  remove
};