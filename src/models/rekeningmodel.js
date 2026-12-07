const pool = require("../config/db");

// Mengambil ID nasabah berdasarkan akun yang sedang login
const getNasabahId = async (userId) => {
  const result = await pool.query(
    "SELECT id_nasabah FROM nasabah WHERE user_id = $1",
    [userId]
  );

  return result.rows[0]?.id_nasabah;
};

// GET seluruh rekening berdasarkan role pengguna
const getAll = async (role, userId, cabangId) => {
  let query = `
    SELECT
      r.id_rekening,
      r.nasabah_id,
      n.nomor_nasabah,
      u.nama_lengkap,
      r.jenis_rekening,
      r.nama_bank_ewallet,
      r.nomor_rekening,
      r.nama_pemilik,
      r.status_verifikasi,
      r.dapat_digunakan_mulai,
      r.created_at
    FROM rekening_nasabah r
    JOIN nasabah n ON r.nasabah_id = n.id_nasabah
    JOIN users u ON n.user_id = u.id_user
  `;

  const values = [];

  if (role === "nasabah") {
    query += " WHERE n.user_id = $1";
    values.push(userId);
  } else if (role === "pengurus") {
    query += " WHERE n.cabang_id = $1";
    values.push(cabangId);
  }

  query += " ORDER BY r.created_at DESC";

  return await pool.query(query, values);
};

// GET detail rekening berdasarkan ID
const getById = async (id) => {
  return await pool.query(
    `SELECT
      r.id_rekening,
      r.nasabah_id,
      n.nomor_nasabah,
      n.user_id,
      n.cabang_id,
      u.nama_lengkap,
      r.jenis_rekening,
      r.nama_bank_ewallet,
      r.nomor_rekening,
      r.nama_pemilik,
      r.status_verifikasi,
      r.dapat_digunakan_mulai,
      r.created_at
    FROM rekening_nasabah r
    JOIN nasabah n ON r.nasabah_id = n.id_nasabah
    JOIN users u ON n.user_id = u.id_user
    WHERE r.id_rekening = $1`,
    [id]
  );
};

// POST menambahkan rekening
const create = async (data) => {
  const {
    nasabahId,
    jenis_rekening,
    nama_bank_ewallet,
    nomor_rekening,
    nama_pemilik
  } = data;

  return await pool.query(
    `INSERT INTO rekening_nasabah (
      nasabah_id,
      jenis_rekening,
      nama_bank_ewallet,
      nomor_rekening,
      nama_pemilik,
      status_verifikasi
    )
    VALUES ($1, $2, $3, $4, $5, 'menunggu')
    RETURNING *`,
    [
      nasabahId,
      jenis_rekening,
      nama_bank_ewallet,
      nomor_rekening,
      nama_pemilik
    ]
  );
};

// GET rekening untuk pemeriksaan sebelum diperbarui
const getForUpdate = async (id) => {
  return await pool.query(
    `SELECT id_rekening, nasabah_id, status_verifikasi
    FROM rekening_nasabah
    WHERE id_rekening = $1`,
    [id]
  );
};

// PUT memperbarui rekening
const update = async (data) => {
  const {
    jenis_rekening,
    nama_bank_ewallet,
    nomor_rekening,
    nama_pemilik,
    id
  } = data;

  return await pool.query(
    `UPDATE rekening_nasabah
    SET
      jenis_rekening = $1,
      nama_bank_ewallet = $2,
      nomor_rekening = $3,
      nama_pemilik = $4,
      status_verifikasi = 'menunggu',
      dapat_digunakan_mulai = NULL
    WHERE id_rekening = $5
    RETURNING *`,
    [
      jenis_rekening,
      nama_bank_ewallet,
      nomor_rekening,
      nama_pemilik,
      id
    ]
  );
};

// GET rekening untuk pemeriksaan sebelum dihapus
const getForDelete = async (id, nasabahId) => {
  return await pool.query(
    `SELECT id_rekening, status_verifikasi
    FROM rekening_nasabah
    WHERE id_rekening = $1 AND nasabah_id = $2`,
    [id, nasabahId]
  );
};

// GET riwayat verifikasi rekening
const getHistory = async (id) => {
  return await pool.query(
    `SELECT id_verifikasi
    FROM verifikasi_rekening
    WHERE rekening_id = $1`,
    [id]
  );
};

// DELETE rekening
const remove = async (id) => {
  return await pool.query(
    "DELETE FROM rekening_nasabah WHERE id_rekening = $1",
    [id]
  );
};

module.exports = {
  getNasabahId,
  getAll,
  getById,
  create,
  getForUpdate,
  update,
  getForDelete,
  getHistory,
  remove
};