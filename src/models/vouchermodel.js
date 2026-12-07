const pool = require("../config/db");

const getNasabahLogin = async (userId, client = pool) => {
    const result = await client.query(
        `SELECT id_nasabah, cabang_id
         FROM nasabah
         WHERE user_id = $1`,
        [userId]
    );

    return result.rows[0] || null;
};

const getAllVoucher = async (role, cabangId) => {
    let query = `
        SELECT v.*, k.nama_kategori, c.nama_cabang
        FROM voucher v
        LEFT JOIN kategori_sampah k ON v.kategori_id = k.id_kategori
        LEFT JOIN cabang c ON v.cabang_id = c.id_cabang
    `;

    const values = [];

    if (role === "pengurus") {
        query += ` WHERE v.cabang_id IS NULL OR v.cabang_id = $1`;
        values.push(cabangId);
    }

    query += " ORDER BY v.created_at DESC";

    return pool.query(query, values);
};

const getVoucherById = async (id, role, cabangId) => {
    let query = `
        SELECT v.*, k.nama_kategori, c.nama_cabang
        FROM voucher v
        LEFT JOIN kategori_sampah k ON v.kategori_id = k.id_kategori
        LEFT JOIN cabang c ON v.cabang_id = c.id_cabang
        WHERE v.id_voucher = $1
    `;

    const values = [id];

    if (role === "pengurus") {
        query += " AND (v.cabang_id IS NULL OR v.cabang_id = $2)";
        values.push(cabangId);
    }

    return pool.query(query, values);
};

const getKategoriName = async (kategoriId) => {
    const result = await pool.query(
        `SELECT nama_kategori
         FROM kategori_sampah
         WHERE id_kategori = $1`,
        [kategoriId]
    );

    return result.rows[0]?.nama_kategori || null;
};

const createVoucher = async (data) => pool.query(
    `INSERT INTO voucher (
        kode_voucher,
        nama_voucher,
        deskripsi,
        jenis_bonus,
        nilai_bonus,
        maksimal_bonus,
        kategori_id,
        minimal_berat,
        cara_dapat,
        batas_pemakaian_per_nasabah,
        kuota_total,
        anggaran_bonus,
        cabang_id,
        tanggal_mulai,
        tanggal_selesai,
        created_by
    ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, $10, $11, $12, $13, $14, $15, $16
    )
    RETURNING *`,
    data
);

const updateVoucher = async (data) => pool.query(
    `UPDATE voucher SET
        kode_voucher = $1,
        nama_voucher = $2,
        deskripsi = $3,
        jenis_bonus = $4,
        nilai_bonus = $5,
        maksimal_bonus = $6,
        kategori_id = $7,
        minimal_berat = $8,
        cara_dapat = $9,
        batas_pemakaian_per_nasabah = $10,
        kuota_total = $11,
        anggaran_bonus = $12,
        cabang_id = $13,
        tanggal_mulai = $14,
        tanggal_selesai = $15,
        status_aktif = $16
     WHERE id_voucher = $17
     RETURNING *`,
    data
);

const deleteVoucher = async (id) => pool.query(
    `UPDATE voucher
     SET status_aktif = FALSE
     WHERE id_voucher = $1
       AND status_aktif = TRUE
     RETURNING *`,
    [id]
);

const getKatalogVoucher = async (nasabahId, cabangId) => pool.query(
    `SELECT
        v.*,
        k.nama_kategori,
        CASE
            WHEN v.kuota_total IS NULL THEN NULL
            ELSE v.kuota_total - (
                SELECT COUNT(*)
                FROM voucher_nasabah vn
                WHERE vn.voucher_id = v.id_voucher
            )
        END AS sisa_kuota,
        EXISTS (
            SELECT 1
            FROM voucher_nasabah vn
            WHERE vn.voucher_id = v.id_voucher
              AND vn.nasabah_id = $1
              AND vn.status = 'aktif'
        ) AS sudah_dimiliki,
        CASE
            WHEN v.cara_dapat = 'otomatis'
                 AND v.minimal_berat IS NOT NULL
            THEN COALESCE(progres.berat_terkumpul, 0)
            ELSE NULL
        END AS berat_terkumpul,
        CASE
            WHEN v.cara_dapat = 'otomatis'
                 AND v.minimal_berat IS NOT NULL
            THEN v.minimal_berat
            ELSE NULL
        END AS target_berat,
        CASE
            WHEN v.cara_dapat = 'otomatis'
                 AND v.minimal_berat IS NOT NULL
            THEN GREATEST(
                v.minimal_berat - COALESCE(progres.berat_terkumpul, 0),
                0
            )
            ELSE NULL
        END AS sisa_berat,
        CASE
            WHEN v.cara_dapat = 'otomatis'
                 AND v.minimal_berat IS NOT NULL
            THEN LEAST(
                ROUND(
                    COALESCE(progres.berat_terkumpul, 0)
                    / NULLIF(v.minimal_berat, 0) * 100,
                    2
                ),
                100
            )
            ELSE NULL
        END AS progress_persen
     FROM voucher v
     LEFT JOIN kategori_sampah k
        ON v.kategori_id = k.id_kategori
     LEFT JOIN LATERAL (
        SELECT COALESCE(SUM(ds.berat), 0) AS berat_terkumpul
        FROM transaksi t
        JOIN detail_setoran ds
            ON ds.transaksi_id = t.id_transaksi
        JOIN jenis_sampah js
            ON js.id_jenis_sampah = ds.jenis_sampah_id
        WHERE t.nasabah_id = $1
          AND t.jenis_transaksi = 'setoran'
          AND t.status = 'berhasil'
          AND t.tanggal_transaksi >= DATE_TRUNC('month', CURRENT_DATE)
          AND t.tanggal_transaksi < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month'
          AND (
                v.kategori_id IS NULL
                OR js.kategori_id = v.kategori_id
          )
     ) progres ON TRUE
     WHERE v.status_aktif = TRUE
       AND (
            v.cara_dapat = 'klaim'
            OR (
                v.cara_dapat = 'otomatis'
                AND v.minimal_berat IS NOT NULL
            )
       )
       AND (v.tanggal_mulai IS NULL OR v.tanggal_mulai <= CURRENT_DATE)
       AND (v.tanggal_selesai IS NULL OR v.tanggal_selesai >= CURRENT_DATE)
       AND (v.cabang_id IS NULL OR v.cabang_id = $2)
       AND (
            v.kuota_total IS NULL
            OR (
                SELECT COUNT(*)
                FROM voucher_nasabah vn
                WHERE vn.voucher_id = v.id_voucher
            ) < v.kuota_total
       )
     ORDER BY v.created_at DESC`,
    [nasabahId, cabangId]
);

const getVoucherSaya = async (nasabahId) => pool.query(
    `SELECT
        vn.id_voucher_nasabah,
        vn.voucher_id,
        vn.nasabah_id,
        vn.tanggal_klaim,
        vn.tanggal_kedaluwarsa,
        CASE
            WHEN vn.status = 'aktif'
                 AND vn.tanggal_kedaluwarsa IS NOT NULL
                 AND vn.tanggal_kedaluwarsa < CURRENT_DATE
            THEN 'kedaluwarsa'::status_voucher_nasabah
            ELSE vn.status
        END AS status,
        v.kode_voucher,
        v.nama_voucher,
        v.deskripsi,
        v.jenis_bonus,
        v.nilai_bonus,
        v.maksimal_bonus,
        v.kategori_id,
        k.nama_kategori,
        v.minimal_berat,
        v.cara_dapat
     FROM voucher_nasabah vn
     JOIN voucher v ON vn.voucher_id = v.id_voucher
     LEFT JOIN kategori_sampah k ON v.kategori_id = k.id_kategori
     WHERE vn.nasabah_id = $1
     ORDER BY vn.tanggal_klaim DESC`,
    [nasabahId]
);

const connect = () => pool.connect();

const begin = (client) => client.query("BEGIN");

const rollback = (client) => client.query("ROLLBACK");

const commit = (client) => client.query("COMMIT");

const getVoucherForClaim = (client, id) => client.query(
    `SELECT *
     FROM voucher
     WHERE id_voucher = $1
     FOR UPDATE`,
    [id]
);

const countVoucherClaims = (client, id) => client.query(
    `SELECT COUNT(*) AS total
     FROM voucher_nasabah
     WHERE voucher_id = $1`,
    [id]
);

const countClaimsByNasabah = (client, voucherId, nasabahId) => client.query(
    `SELECT COUNT(*) AS total
     FROM voucher_nasabah
     WHERE voucher_id = $1
       AND nasabah_id = $2`,
    [voucherId, nasabahId]
);

const createVoucherClaim = (client, voucherId, nasabahId, expiryDate) => client.query(
    `INSERT INTO voucher_nasabah (
        voucher_id,
        nasabah_id,
        tanggal_kedaluwarsa
    ) VALUES ($1, $2, $3)
    RETURNING *`,
    [voucherId, nasabahId, expiryDate]
);

module.exports = {
    getNasabahLogin,
    getAllVoucher,
    getVoucherById,
    getKategoriName,
    createVoucher,
    updateVoucher,
    deleteVoucher,
    getKatalogVoucher,
    getVoucherSaya,
    connect,
    begin,
    rollback,
    commit,
    getVoucherForClaim,
    countVoucherClaims,
    countClaimsByNasabah,
    createVoucherClaim
};