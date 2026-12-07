const pool = require("../config/db");

const getAll = async () => {
    const result = await pool.query(
        `SELECT
            k.id_kategori,
            k.nama_kategori,
            k.deskripsi,
            COUNT(j.id_jenis_sampah)::INTEGER AS jumlah_jenis_sampah
        FROM kategori_sampah k
        LEFT JOIN jenis_sampah j
            ON k.id_kategori = j.kategori_id
        GROUP BY k.id_kategori
        ORDER BY k.id_kategori ASC`
    );

    return result.rows;
};

const getById = async (id) => {
    const result = await pool.query(
        `SELECT
            k.id_kategori,
            k.nama_kategori,
            k.deskripsi,
            COUNT(j.id_jenis_sampah)::INTEGER AS jumlah_jenis_sampah
        FROM kategori_sampah k
        LEFT JOIN jenis_sampah j
            ON k.id_kategori = j.kategori_id
        WHERE k.id_kategori = $1
        GROUP BY k.id_kategori`,
        [id]
    );

    return result.rows[0] || null;
};

const create = async (nama_kategori, deskripsi) => {
    const result = await pool.query(
        `INSERT INTO kategori_sampah (
            nama_kategori,
            deskripsi
        )
        VALUES ($1, $2)
        RETURNING *`,
        [nama_kategori, deskripsi]
    );

    return result.rows[0];
};

const update = async (id, nama_kategori, deskripsi) => {
    const result = await pool.query(
        `UPDATE kategori_sampah
        SET
            nama_kategori = $1,
            deskripsi = $2
        WHERE id_kategori = $3
        RETURNING *`,
        [nama_kategori, deskripsi, id]
    );

    return result.rows[0] || null;
};

const remove = async (id) => {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query("BEGIN");
        transactionStarted = true;

        const kategori = await client.query(
            `SELECT id_kategori
            FROM kategori_sampah
            WHERE id_kategori = $1
            FOR UPDATE`,
            [id]
        );

        if (kategori.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return { status: "not_found" };
        }

        const jenis = await client.query(
            `SELECT id_jenis_sampah
            FROM jenis_sampah
            WHERE kategori_id = $1
            LIMIT 1`,
            [id]
        );

        if (jenis.rows.length > 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return { status: "has_types" };
        }

        await client.query(
            `DELETE FROM kategori_sampah
            WHERE id_kategori = $1`,
            [id]
        );

        await client.query("COMMIT");
        transactionStarted = false;

        return { status: "deleted" };
    } catch (error) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
        }

        throw error;
    } finally {
        client.release();
    }
};

module.exports = {
    getAll,
    getById,
    create,
    update,
    remove
};