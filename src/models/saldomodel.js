const pool = require("../config/db");

const getNasabahId = async (client, userId) => {
    const result = await client.query(
        "SELECT id_nasabah FROM nasabah WHERE user_id = $1",
        [userId]
    );
    return result.rows[0]?.id_nasabah || null;
};

const getRingkasanSaldo = async (userId) => {
    const client = await pool.connect();
    try {
        const nasabahId = await getNasabahId(client, userId);
        if (!nasabahId) return null;

        const result = await client.query(
            `SELECT
                COALESCE(SUM(CASE WHEN m.jenis_mutasi = 'masuk' THEN m.nominal ELSE -m.nominal END), 0) AS saldo_buku_besar,
                COALESCE((
                    SELECT SUM(t.nominal)
                    FROM transaksi t
                    WHERE t.nasabah_id = $1
                      AND t.jenis_transaksi = 'tarik_tunai'
                      AND t.status = 'diajukan'
                ), 0) AS saldo_tertahan
             FROM mutasi_saldo m
             WHERE m.nasabah_id = $1`,
            [nasabahId]
        );

        const saldoBukuBesar = Number(result.rows[0].saldo_buku_besar);
        const saldoTertahan = Number(result.rows[0].saldo_tertahan);
        return {
            nasabah_id: nasabahId,
            saldo_buku_besar: saldoBukuBesar,
            saldo_tertahan: saldoTertahan,
            saldo_tersedia: saldoBukuBesar - saldoTertahan
        };
    } finally {
        client.release();
    }
};

const getRiwayatSaldo = async (userId, limit = 20, offset = 0) => {
    const nasabahId = await getNasabahId(pool, userId);
    if (!nasabahId) return null;
    const result = await pool.query(
        `SELECT m.id_mutasi, m.transaksi_id, t.nomor_transaksi,
                t.jenis_transaksi, t.status AS status_transaksi,
                t.total_berat, t.total_nilai_sampah, t.total_bonus,
                m.jenis_mutasi, m.nominal,
                m.saldo_sebelum, m.saldo_sesudah, m.keterangan,
                m.tanggal_mutasi
         FROM mutasi_saldo m
         JOIN transaksi t ON t.id_transaksi = m.transaksi_id
         WHERE m.nasabah_id = $1
         ORDER BY m.tanggal_mutasi DESC, m.id_mutasi DESC
         LIMIT $2 OFFSET $3`,
        [nasabahId, limit, offset]
    );
    return result.rows;
};

const getDetailMutasi = async (userId, id) => {
    const result = await pool.query(
        `SELECT m.id_mutasi, m.transaksi_id, t.nomor_transaksi,
                t.jenis_transaksi, t.status AS status_transaksi,
                t.total_berat, t.total_nilai_sampah, t.total_bonus,
                m.jenis_mutasi, m.nominal,
                m.saldo_sebelum, m.saldo_sesudah, m.keterangan,
                m.tanggal_mutasi
         FROM mutasi_saldo m
         JOIN transaksi t ON t.id_transaksi = m.transaksi_id
         JOIN nasabah n ON n.id_nasabah = m.nasabah_id
         WHERE m.id_mutasi = $1 AND n.user_id = $2`,
        [id, userId]
    );
    return result.rows[0] || null;
};

module.exports = { getNasabahId, getRingkasanSaldo, getRiwayatSaldo, getDetailMutasi };