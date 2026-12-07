const pool = require("../config/db");

// GET seluruh syarat sampah
const getAll = async () => {
    const result = await pool.query(
        `SELECT
            s.id_syarat,
            s.jenis_sampah_id,
            j.nama_jenis,
            k.nama_kategori,
            s.jenis_syarat,
            s.deskripsi
        FROM syarat_sampah s
        JOIN jenis_sampah j
            ON s.jenis_sampah_id = j.id_jenis_sampah
        JOIN kategori_sampah k
            ON j.kategori_id = k.id_kategori
        ORDER BY s.jenis_sampah_id, s.id_syarat`
    );

    return result;
};

// GET syarat berdasarkan ID
const getById = async (id) => {
    const result = await pool.query(
        `SELECT
            s.id_syarat,
            s.jenis_sampah_id,
            j.nama_jenis,
            k.nama_kategori,
            s.jenis_syarat,
            s.deskripsi
        FROM syarat_sampah s
        JOIN jenis_sampah j
            ON s.jenis_sampah_id = j.id_jenis_sampah
        JOIN kategori_sampah k
            ON j.kategori_id = k.id_kategori
        WHERE s.id_syarat = $1`,
        [id]
    );

    return result;
};

// POST menambahkan syarat sampah
const create = async (data) => {
    const {
        jenis_sampah_id,
        jenis_syarat,
        deskripsi
    } = data;

    const result = await pool.query(
        `INSERT INTO syarat_sampah (
            jenis_sampah_id,
            jenis_syarat,
            deskripsi
        )
        VALUES ($1, $2, $3)
        RETURNING *`,
        [
            jenis_sampah_id,
            jenis_syarat,
            deskripsi
        ]
    );

    return result;
};

// PUT memperbarui syarat sampah
const update = async (id, data) => {
    const {
        jenis_sampah_id,
        jenis_syarat,
        deskripsi
    } = data;

    const result = await pool.query(
        `UPDATE syarat_sampah
        SET
            jenis_sampah_id = $1,
            jenis_syarat = $2,
            deskripsi = $3
        WHERE id_syarat = $4
        RETURNING *`,
        [
            jenis_sampah_id,
            jenis_syarat,
            deskripsi,
            id
        ]
    );

    return result;
};

// DELETE menghapus syarat sampah
const remove = async (id) => {
    const result = await pool.query(
        `DELETE FROM syarat_sampah
        WHERE id_syarat = $1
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