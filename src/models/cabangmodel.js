const pool = require("../config/db");

// GET seluruh cabang
const getAll = async () => {
    const result = await pool.query(
        `SELECT
            id_cabang,
            nama_cabang,
            alamat,
            latitude,
            longitude,
            nomor_telepon,
            status_aktif,
            created_at,
            updated_at
        FROM cabang
        ORDER BY id_cabang ASC`
    );

    return result;
};

// GET cabang berdasarkan ID
const getById = async (id) => {
    const result = await pool.query(
        `SELECT
            id_cabang,
            nama_cabang,
            alamat,
            latitude,
            longitude,
            nomor_telepon,
            status_aktif,
            created_at,
            updated_at
        FROM cabang
        WHERE id_cabang = $1`,
        [id]
    );

    return result;
};

// POST menambahkan cabang
const create = async (data) => {
    const {
        nama_cabang,
        alamat,
        latitude,
        longitude,
        nomor_telepon
    } = data;

    const result = await pool.query(
        `INSERT INTO cabang (
            nama_cabang,
            alamat,
            latitude,
            longitude,
            nomor_telepon,
            status_aktif
        )
        VALUES ($1, $2, $3, $4, $5, true)
        RETURNING *`,
        [
            nama_cabang,
            alamat,
            latitude,
            longitude,
            nomor_telepon
        ]
    );

    return result;
};

// PUT memperbarui data cabang
const update = async (id, data) => {
    const {
        nama_cabang,
        alamat,
        latitude,
        longitude,
        nomor_telepon,
        status_aktif
    } = data;

    const result = await pool.query(
        `UPDATE cabang
        SET
            nama_cabang = $1,
            alamat = $2,
            latitude = $3,
            longitude = $4,
            nomor_telepon = $5,
            status_aktif = COALESCE($6, status_aktif),
            updated_at = CURRENT_TIMESTAMP
        WHERE id_cabang = $7
        RETURNING *`,
        [
            nama_cabang,
            alamat,
            latitude,
            longitude,
            nomor_telepon,
            status_aktif,
            id
        ]
    );

    return result;
};

// DELETE menonaktifkan cabang
const remove = async (id) => {
    const result = await pool.query(
        `UPDATE cabang
        SET
            status_aktif = false,
            updated_at = CURRENT_TIMESTAMP
        WHERE id_cabang = $1
          AND status_aktif = true
        RETURNING *`,
        [id]
    );

    return result;
};

module.exports = {
    getAll,
    getById,
    create,
    update,
    remove
};