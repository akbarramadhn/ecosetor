const pool = require("../config/db");

// GET seluruh riwayat harga
const getAll = async () => {
    const result = await pool.query(
        `SELECT
            h.id_harga,
            h.jenis_sampah_id,
            j.nama_jenis,
            k.nama_kategori,
            h.harga_per_kg,
            h.berlaku_mulai,
            h.berlaku_sampai,
            h.created_at
        FROM harga_sampah h
        JOIN jenis_sampah j
            ON h.jenis_sampah_id = j.id_jenis_sampah
        JOIN kategori_sampah k
            ON j.kategori_id = k.id_kategori
        ORDER BY h.jenis_sampah_id, h.berlaku_mulai DESC`
    );

    return result;
};

// GET harga berdasarkan ID
const getById = async (id) => {
    const result = await pool.query(
        `SELECT
            h.id_harga,
            h.jenis_sampah_id,
            j.nama_jenis,
            k.nama_kategori,
            h.harga_per_kg,
            h.berlaku_mulai,
            h.berlaku_sampai,
            h.created_at
        FROM harga_sampah h
        JOIN jenis_sampah j
            ON h.jenis_sampah_id = j.id_jenis_sampah
        JOIN kategori_sampah k
            ON j.kategori_id = k.id_kategori
        WHERE h.id_harga = $1`,
        [id]
    );

    return result;
};

// POST menambahkan harga baru dan mengakhiri harga sebelumnya
const create = async (data) => {
    const client = await pool.connect();

    try {
        const {
            jenis_sampah_id,
            harga_per_kg,
            berlaku_mulai
        } = data;

        await client.query("BEGIN");

        const jenis = await client.query(
            `SELECT id_jenis_sampah
            FROM jenis_sampah
            WHERE id_jenis_sampah = $1
            FOR UPDATE`,
            [jenis_sampah_id]
        );

        if (jenis.rows.length === 0) {
            await client.query("ROLLBACK");

            return { status: "jenis_not_found" };
        }

        const hargaAktif = await client.query(
            `SELECT id_harga, berlaku_mulai
            FROM harga_sampah
            WHERE jenis_sampah_id = $1
              AND berlaku_sampai IS NULL
            ORDER BY berlaku_mulai DESC
            LIMIT 1
            FOR UPDATE`,
            [jenis_sampah_id]
        );

        if (hargaAktif.rows.length > 0) {
            const tanggalLama = new Date(hargaAktif.rows[0].berlaku_mulai);
            const tanggalBaru = new Date(berlaku_mulai);

            if (tanggalBaru <= tanggalLama) {
                await client.query("ROLLBACK");

                return { status: "invalid_start_date" };
            }

            const tanggalAkhirLama = new Date(tanggalBaru);
            tanggalAkhirLama.setDate(tanggalAkhirLama.getDate() - 1);

            const formatTanggal = (tanggal) => {
                const tahun = tanggal.getFullYear();
                const bulan = String(tanggal.getMonth() + 1).padStart(2, "0");
                const hari = String(tanggal.getDate()).padStart(2, "0");
                return `${tahun}-${bulan}-${hari}`;
            };

            await client.query(
                `UPDATE harga_sampah
                SET berlaku_sampai = $1
                WHERE id_harga = $2`,
                [
                    formatTanggal(tanggalAkhirLama),
                    hargaAktif.rows[0].id_harga
                ]
            );
        }

        const result = await client.query(
            `INSERT INTO harga_sampah (
                jenis_sampah_id,
                harga_per_kg,
                berlaku_mulai
            )
            VALUES ($1, $2, $3)
            RETURNING *`,
            [
                jenis_sampah_id,
                harga_per_kg,
                berlaku_mulai
            ]
        );

        await client.query("COMMIT");

        return {
            status: "created",
            data: result.rows[0]
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// PUT memperbarui data harga
const update = async (id, data) => {
    const {
        harga_per_kg,
        berlaku_mulai,
        berlaku_sampai
    } = data;

    const result = await pool.query(
        `UPDATE harga_sampah
        SET
            harga_per_kg = $1,
            berlaku_mulai = $2,
            berlaku_sampai = $3
        WHERE id_harga = $4
        RETURNING *`,
        [
            harga_per_kg,
            berlaku_mulai,
            berlaku_sampai || null,
            id
        ]
    );

    return result;
};

// DELETE mengakhiri masa berlaku harga aktif
const remove = async (id) => {
    const result = await pool.query(
        `UPDATE harga_sampah
        SET berlaku_sampai = CURRENT_DATE
        WHERE id_harga = $1
          AND berlaku_sampai IS NULL
          AND berlaku_mulai <= CURRENT_DATE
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