const pool = require("../config/db");

// GET seluruh jenis sampah
const getAll = async () => {
    const result = await pool.query(
        `SELECT
            j.id_jenis_sampah,
            j.kategori_id,
            k.nama_kategori,
            j.nama_jenis,
            j.klasifikasi,
            j.deskripsi,
            j.status_aktif,
            j.created_at
        FROM jenis_sampah j
        JOIN kategori_sampah k
            ON j.kategori_id = k.id_kategori
        ORDER BY j.id_jenis_sampah ASC`
    );

    return result.rows;
};

// GET jenis sampah berdasarkan ID
const getById = async (id) => {
    const result = await pool.query(
        `SELECT
            j.id_jenis_sampah,
            j.kategori_id,
            k.nama_kategori,
            j.nama_jenis,
            j.klasifikasi,
            j.deskripsi,
            j.status_aktif,
            j.created_at
        FROM jenis_sampah j
        JOIN kategori_sampah k
            ON j.kategori_id = k.id_kategori
        WHERE j.id_jenis_sampah = $1`,
        [id]
    );

    return result.rows[0] || null;
};

// POST menambahkan jenis sampah
const create = async ({
    kategori_id,
    nama_jenis,
    klasifikasi,
    deskripsi
}) => {
    const result = await pool.query(
        `INSERT INTO jenis_sampah (
            kategori_id,
            nama_jenis,
            klasifikasi,
            deskripsi,
            status_aktif
        )
        VALUES ($1, $2, $3, $4, true)
        RETURNING *`,
        [
            kategori_id,
            nama_jenis,
            klasifikasi,
            deskripsi
        ]
    );

    return result.rows[0];
};

// PUT memperbarui jenis sampah
const update = async (
    id,
    {
        kategori_id,
        nama_jenis,
        klasifikasi,
        deskripsi,
        status_aktif
    }
) => {
    const result = await pool.query(
        `UPDATE jenis_sampah
        SET
            kategori_id = $1,
            nama_jenis = $2,
            klasifikasi = $3,
            deskripsi = $4,
            status_aktif = COALESCE($5, status_aktif)
        WHERE id_jenis_sampah = $6
        RETURNING *`,
        [
            kategori_id,
            nama_jenis,
            klasifikasi,
            deskripsi,
            status_aktif,
            id
        ]
    );

    return result.rows[0] || null;
};

// DELETE menonaktifkan jenis sampah
const remove = async (id) => {
    const result = await pool.query(
        `UPDATE jenis_sampah
        SET status_aktif = false
        WHERE id_jenis_sampah = $1
          AND status_aktif = true
        RETURNING *`,
        [id]
    );

    return result.rows[0] || null;
};

module.exports = {
    getAll,
    getById,
    create,
    update,
    remove
};