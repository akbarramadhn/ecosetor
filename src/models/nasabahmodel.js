const pool = require("../config/db");

// GET seluruh nasabah berdasarkan cabang pengurus (beserta saldo & voucher aktif)
const getAll = async (cabangId) => {
    const result = await pool.query(
        `SELECT
            n.id_nasabah,
            n.nomor_nasabah,
            u.nama_lengkap,
            u.username,
            n.nik,
            n.tanggal_lahir,
            n.alamat,
            n.nomor_hp,
            n.tanggal_bergabung,
            u.status,
            COALESCE(ms.saldo, 0) AS saldo,
            COALESCE(tt.saldo_tertahan, 0) AS saldo_tertahan,
            COALESCE(va.vouchers_aktif, '[]'::json) AS vouchers_aktif
        FROM nasabah n
        JOIN users u ON n.user_id = u.id_user
        LEFT JOIN (
            SELECT
                nasabah_id,
                SUM(CASE WHEN jenis_mutasi = 'masuk' THEN nominal ELSE -nominal END) AS saldo
            FROM mutasi_saldo
            GROUP BY nasabah_id
        ) ms ON ms.nasabah_id = n.id_nasabah
        LEFT JOIN (
            SELECT
                nasabah_id,
                SUM(nominal) AS saldo_tertahan
            FROM transaksi
            WHERE jenis_transaksi = 'tarik_tunai' AND status = 'diajukan'
            GROUP BY nasabah_id
        ) tt ON tt.nasabah_id = n.id_nasabah
        LEFT JOIN (
            SELECT
                vn.nasabah_id,
                json_agg(
                    json_build_object(
                        'id_voucher_nasabah', vn.id_voucher_nasabah,
                        'voucher_id', v.id_voucher,
                        'kode_voucher', v.kode_voucher,
                        'nama_voucher', v.nama_voucher,
                        'deskripsi', v.deskripsi,
                        'cara_dapat', v.cara_dapat,
                        'jenis_bonus', v.jenis_bonus,
                        'nilai_bonus', v.nilai_bonus,
                        'maksimal_bonus', v.maksimal_bonus,
                        'minimal_berat', v.minimal_berat,
                        'kategori_id', v.kategori_id,
                        'nama_kategori', ks.nama_kategori,
                        'tanggal_kedaluwarsa', vn.tanggal_kedaluwarsa
                    )
                    ORDER BY vn.tanggal_kedaluwarsa ASC
                ) AS vouchers_aktif
            FROM voucher_nasabah vn
            JOIN voucher v ON vn.voucher_id = v.id_voucher
            LEFT JOIN kategori_sampah ks ON v.kategori_id = ks.id_kategori
            WHERE vn.status = 'aktif'
              AND v.status_aktif = TRUE
              AND (v.cabang_id IS NULL OR v.cabang_id = $1)
              AND (vn.tanggal_kedaluwarsa IS NULL OR vn.tanggal_kedaluwarsa >= CURRENT_DATE)
              AND (v.tanggal_mulai IS NULL OR v.tanggal_mulai <= CURRENT_DATE)
              AND (v.tanggal_selesai IS NULL OR v.tanggal_selesai >= CURRENT_DATE)
            GROUP BY vn.nasabah_id
        ) va ON va.nasabah_id = n.id_nasabah
        WHERE n.cabang_id = $1
        ORDER BY n.id_nasabah ASC`,
        [cabangId]
    );

    return result;
};

// GET detail nasabah berdasarkan ID dan cabang
const getById = async (id, cabangId) => {
    const result = await pool.query(
        `SELECT
            n.id_nasabah,
            n.nomor_nasabah,
            u.nama_lengkap,
            u.username,
            n.nik,
            n.tanggal_lahir,
            n.alamat,
            n.nomor_hp,
            n.tanggal_bergabung,
            u.role,
            u.status
        FROM nasabah n
        JOIN users u ON n.user_id = u.id_user
        WHERE n.id_nasabah = $1
          AND n.cabang_id = $2`,
        [Number(id), cabangId]
    );

    return result;
};

// POST mendaftarkan nasabah baru
const create = async (data, generateCredentials) => {
    const client = await pool.connect();

    try {
        const {
            nama_lengkap,
            username,
            nik,
            tanggal_lahir,
            alamat,
            nomor_hp,
            cabangId
        } = data;

        await client.query("BEGIN");

        const existingUser = await client.query(
            "SELECT id_user FROM users WHERE username = $1",
            [username]
        );

        if (existingUser.rows.length > 0) {
            await client.query("ROLLBACK");

            return { status: "username_exists" };
        }

        const existingNasabah = await client.query(
            "SELECT id_nasabah FROM nasabah WHERE nik = $1",
            [nik]
        );

        if (existingNasabah.rows.length > 0) {
            await client.query("ROLLBACK");

            return { status: "nik_exists" };
        }

        const credentials = await generateCredentials();

        const userResult = await client.query(
            `INSERT INTO users (
                nama_lengkap,
                username,
                password_hash,
                role,
                status,
                wajib_ganti_password,
                cabang_id
            )
            VALUES ($1, $2, $3, 'nasabah', 'menunggu_aktivasi', TRUE, $4)
            RETURNING id_user`,
            [
                nama_lengkap,
                username,
                credentials.passwordHash,
                cabangId
            ]
        );

        const userId = userResult.rows[0].id_user;

        const sequenceResult = await client.query(
            "SELECT nextval('nasabah_nomor_seq') AS nomor"
        );

        const nomorNasabah = `ECS-${String(
            sequenceResult.rows[0].nomor
        ).padStart(3, "0")}`;

        const nasabahResult = await client.query(
            `INSERT INTO nasabah (
                user_id,
                cabang_id,
                nomor_nasabah,
                nik,
                tanggal_lahir,
                alamat,
                nomor_hp,
                tanggal_bergabung
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE)
            RETURNING id_nasabah, nomor_nasabah`,
            [
                userId,
                cabangId,
                nomorNasabah,
                nik,
                tanggal_lahir || null,
                alamat || null,
                nomor_hp || null
            ]
        );

        await client.query(
            `INSERT INTO token_aktivasi (
                user_id,
                token_hash,
                expires_at
            )
            VALUES ($1, $2, NOW() + INTERVAL '3 days')`,
            [userId, credentials.tokenHash]
        );

        await client.query("COMMIT");

        return {
            status: "created",
            data: {
                id_nasabah: nasabahResult.rows[0].id_nasabah,
                id_user: userId,
                nomor_nasabah: nasabahResult.rows[0].nomor_nasabah
            },
            credentials
        };
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

// PUT memperbarui data nasabah
const update = async (id, cabangId, data) => {
    const {
        nama_lengkap,
        tanggal_lahir,
        alamat,
        nomor_hp,
        updateTanggalLahir,
        updateAlamat,
        updateNomorHp
    } = data;

    const result = await pool.query(
        `UPDATE nasabah n
        SET
            tanggal_lahir = CASE WHEN $1 THEN $2::date ELSE n.tanggal_lahir END,
            alamat = CASE WHEN $3 THEN $4::text ELSE n.alamat END,
            nomor_hp = CASE WHEN $5 THEN $6::varchar ELSE n.nomor_hp END
        FROM users u
        WHERE n.user_id = u.id_user
          AND n.id_nasabah = $7
          AND n.cabang_id = $8
        RETURNING
            n.id_nasabah,
            n.nomor_nasabah,
            u.id_user`,
        [
            updateTanggalLahir,
            tanggal_lahir ?? null,
            updateAlamat,
            alamat ?? null,
            updateNomorHp,
            nomor_hp ?? null,
            Number(id),
            cabangId
        ]
    );

    if (result.rows.length === 0) {
        return null;
    }

    if (nama_lengkap !== undefined) {
        await pool.query(
            `UPDATE users
            SET nama_lengkap = $1, updated_at = NOW()
            WHERE id_user = $2`,
            [nama_lengkap.trim(), result.rows[0].id_user]
        );
    }

    const updatedResult = await pool.query(
        `SELECT
            n.id_nasabah,
            n.nomor_nasabah,
            u.nama_lengkap,
            u.username,
            n.nik,
            n.tanggal_lahir,
            n.alamat,
            n.nomor_hp
        FROM nasabah n
        JOIN users u ON n.user_id = u.id_user
        WHERE n.id_nasabah = $1`,
        [Number(id)]
    );

    return updatedResult;
};

// DELETE menonaktifkan akun nasabah (soft delete)
const remove = async (id, cabangId) => {
    const result = await pool.query(
        `UPDATE users u
        SET
            status = 'nonaktif',
            updated_at = NOW()
        FROM nasabah n
        WHERE n.user_id = u.id_user
          AND n.id_nasabah = $1
          AND n.cabang_id = $2
          AND u.status <> 'nonaktif'
        RETURNING
            n.id_nasabah,
            n.nomor_nasabah,
            u.nama_lengkap,
            u.username,
            u.status`,
        [Number(id), cabangId]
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