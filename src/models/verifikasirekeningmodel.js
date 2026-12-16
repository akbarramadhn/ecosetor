const pool = require("../config/db");

// Membuat koneksi transaksi
const connect = async () => {
  return await pool.connect();
};

// Memulai transaksi
const begin = async (client) => {
  return await client.query("BEGIN");
};

// Membatalkan transaksi
const rollback = async (client) => {
  return await client.query("ROLLBACK");
};

// Menyimpan transaksi
const commit = async (client) => {
  return await client.query("COMMIT");
};

// Melepaskan koneksi
const release = (client) => {
  client.release();
};

// GET seluruh rekening untuk verifikasi berdasarkan cabang
const getAll = async (cabangId) => {
  return await pool.query(
    `SELECT
      r.id_rekening,
      r.jenis_rekening,
      r.nama_bank_ewallet,
      r.nomor_rekening,
      r.nama_pemilik,
      r.status_verifikasi,
      r.created_at,
      n.id_nasabah,
      n.nomor_nasabah,
      u.nama_lengkap AS nama_nasabah,
      n.cabang_id
    FROM rekening_nasabah r
    JOIN nasabah n ON r.nasabah_id = n.id_nasabah
    JOIN users u ON n.user_id = u.id_user
    WHERE n.cabang_id = $1
    ORDER BY
      CASE
        WHEN r.status_verifikasi = 'menunggu' THEN 0
        ELSE 1
      END,
      r.created_at DESC`,
    [cabangId]
  );
};

// GET detail rekening untuk verifikasi berdasarkan cabang
const getById = async (id, cabangId) => {
  return await pool.query(
    `SELECT
      r.id_rekening,
      r.jenis_rekening,
      r.nama_bank_ewallet,
      r.nomor_rekening,
      r.nama_pemilik,
      r.status_verifikasi,
      r.dapat_digunakan_mulai,
      n.id_nasabah,
      n.nomor_nasabah,
      n.cabang_id,
      u.nama_lengkap AS nama_nasabah
    FROM rekening_nasabah r
    JOIN nasabah n ON r.nasabah_id = n.id_nasabah
    JOIN users u ON n.user_id = u.id_user
    WHERE r.id_rekening = $1
      AND n.cabang_id = $2`,
    [id, cabangId]
  );
};

// GET riwayat verifikasi berdasarkan rekening
const getHistory = async (id) => {
  return await pool.query(
    `SELECT
      v.id_verifikasi,
      v.diverifikasi_oleh,
      u.nama_lengkap AS nama_petugas,
      v.status,
      v.catatan,
      v.tanggal_verifikasi,
      v.created_at
    FROM verifikasi_rekening v
    JOIN users u ON v.diverifikasi_oleh = u.id_user
    WHERE v.rekening_id = $1
    ORDER BY v.created_at DESC`,
    [id]
  );
};

// Mengunci rekening saat proses verifikasi
const getLockedRekening = async (client, id) => {
  return await client.query(
    `SELECT
      r.id_rekening,
      r.status_verifikasi,
      n.cabang_id
    FROM rekening_nasabah r
    JOIN nasabah n ON r.nasabah_id = n.id_nasabah
    WHERE r.id_rekening = $1
    FOR UPDATE OF r`,
    [id]
  );
};

// POST menambahkan riwayat verifikasi
const create = async (client, data) => {
  const {
    rekening_id,
    userId,
    status,
    catatan
  } = data;

  return await client.query(
    `INSERT INTO verifikasi_rekening (
      rekening_id,
      diverifikasi_oleh,
      status,
      catatan,
      tanggal_verifikasi
    )
    VALUES ($1, $2, $3, $4, NOW())
    RETURNING *`,
    [
      rekening_id,
      userId,
      status,
      catatan
    ]
  );
};

// Memperbarui status rekening setelah verifikasi
const updateRekeningStatus = async (client, status, rekening_id) => {
  return await client.query(
    `UPDATE rekening_nasabah
     SET
       status_verifikasi = $1::status_verifikasi,
       dapat_digunakan_mulai = CASE
         WHEN $1::status_verifikasi = 'terverifikasi' THEN NOW()
         ELSE NULL
       END
     WHERE id_rekening = $2
     RETURNING *`,
    [status, rekening_id]
  );
};

// POST riwayat saat status dikembalikan menjadi menunggu
const createResetHistory = async (client, data) => {
  const {
    id,
    userId,
    catatan
  } = data;

  return await client.query(
    `INSERT INTO verifikasi_rekening (
      rekening_id,
      diverifikasi_oleh,
      status,
      catatan,
      tanggal_verifikasi
    )
    VALUES ($1, $2, 'menunggu', $3, NOW())
    RETURNING *`,
    [
      id,
      userId,
      catatan
    ]
  );
};

// Mengembalikan status rekening menjadi menunggu
const resetRekeningStatus = async (client, id) => {
  return await client.query(
    `UPDATE rekening_nasabah
    SET
      status_verifikasi = 'menunggu',
      dapat_digunakan_mulai = NULL
    WHERE id_rekening = $1
    RETURNING *`,
    [id]
  );
};

// Mengunci riwayat verifikasi dan rekening
const getLockedHistory = async (client, id) => {
  return await client.query(
    `SELECT
      v.id_verifikasi,
      v.rekening_id,
      v.status,
      r.status_verifikasi AS status_rekening,
      n.cabang_id
    FROM verifikasi_rekening v
    JOIN rekening_nasabah r ON v.rekening_id = r.id_rekening
    JOIN nasabah n ON r.nasabah_id = n.id_nasabah
    WHERE v.id_verifikasi = $1
    FOR UPDATE OF v, r`,
    [id]
  );
};

// DELETE riwayat verifikasi
const remove = async (client, id) => {
  return await client.query(
    `DELETE FROM verifikasi_rekening
    WHERE id_verifikasi = $1`,
    [id]
  );
};

module.exports = {
  connect,
  begin,
  rollback,
  commit,
  release,
  getAll,
  getById,
  getHistory,
  getLockedRekening,
  create,
  updateRekeningStatus,
  createResetHistory,
  resetRekeningStatus,
  getLockedHistory,
  remove
};