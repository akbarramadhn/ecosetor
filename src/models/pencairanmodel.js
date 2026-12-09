const pool = require("../config/db");
const bcrypt = require("bcryptjs");

const MIN_PENCAIRAN = 20000;
const BIAYA_ADMIN = { bank: 2500, e_wallet: 1000 };

const saldoNasabah = async (client, nasabahId) => {
    const result = await client.query(
        `SELECT COALESCE(SUM(CASE WHEN jenis_mutasi = 'masuk' THEN nominal ELSE -nominal END), 0) AS saldo
         FROM mutasi_saldo WHERE nasabah_id = $1`,
        [nasabahId]
    );
    return Number(result.rows[0].saldo);
};

const saldoTertahan = async (client, nasabahId) => {
    const result = await client.query(
        `SELECT COALESCE(SUM(nominal), 0) AS total
         FROM transaksi
         WHERE nasabah_id = $1 AND jenis_transaksi = 'tarik_tunai' AND status = 'diajukan'`,
        [nasabahId]
    );
    return Number(result.rows[0].total);
};

const getNasabahTerkunci = async (client, userId) => {
    const result = await client.query(
        `SELECT n.id_nasabah, n.cabang_id, u.pin_hash
         FROM nasabah n
         JOIN users u ON u.id_user = n.user_id
         WHERE n.user_id = $1
         FOR UPDATE OF n, u`,
        [userId]
    );
    return result.rows[0] || null;
};

const verifikasiPin = async (pinHash, pin) => {
    if (!pinHash) return false;
    return bcrypt.compare(pin, pinHash);
};

// Menggunakan format dan urutan nomor transaksi yang sama dengan API setoran.
const generateNomor = async (client) => {
    const tahun = new Date().getFullYear();
    const prefix = `STR-${tahun}-`;

    await client.query(
        "SELECT pg_advisory_xact_lock(hashtext($1))",
        [prefix]
    );

    const result = await client.query(
        `SELECT
            COALESCE(
                MAX(
                    substring(nomor_transaksi FROM length($1) + 1)::INTEGER
                ),
                0
            ) + 1 AS nomor
         FROM transaksi
         WHERE nomor_transaksi LIKE $2`,
        [prefix, `${prefix}%`]
    );

    return `${prefix}${String(result.rows[0].nomor).padStart(4, "0")}`;
};

const insertRiwayat = async (client, transaksiId, sebelumnya, baru, userId, catatan) => {
    await client.query(
        `INSERT INTO riwayat_status_transaksi
         (transaksi_id, status_sebelumnya, status_baru, diubah_oleh, catatan)
         VALUES ($1, $2, $3, $4, $5)`,
        [transaksiId, sebelumnya, baru, userId, catatan]
    );
};

const insertMutasi = async (client, transaksiId, nasabahId, jenis, nominal, sebelum, sesudah, keterangan) => {
    await client.query(
        `INSERT INTO mutasi_saldo
         (transaksi_id, nasabah_id, jenis_mutasi, nominal, saldo_sebelum, saldo_sesudah, keterangan)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [transaksiId, nasabahId, jenis, nominal, sebelum, sesudah, keterangan]
    );
};

const buatPencairan = async (userId, data) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const nasabah = await getNasabahTerkunci(client, userId);

        if (!nasabah) {
            throw Object.assign(new Error("Data nasabah tidak ditemukan."), { status: 404 });
        }

        if (!(await verifikasiPin(nasabah.pin_hash, data.pin))) {
            throw Object.assign(new Error("PIN transaksi belum dibuat atau tidak sesuai."), { status: 400 });
        }

        const rekeningResult = await client.query(
            `SELECT *
             FROM rekening_nasabah
             WHERE id_rekening = $1 AND nasabah_id = $2
             FOR UPDATE`,
            [data.rekening_id, nasabah.id_nasabah]
        );

        const rekening = rekeningResult.rows[0];

        if (!rekening) {
            throw Object.assign(new Error("Rekening tidak ditemukan atau bukan milik Anda."), { status: 404 });
        }

        if (rekening.status_verifikasi !== "terverifikasi") {
            throw Object.assign(new Error("Rekening belum terverifikasi."), { status: 400 });
        }

        if (!rekening.dapat_digunakan_mulai || new Date(rekening.dapat_digunakan_mulai) > new Date()) {
            throw Object.assign(new Error("Rekening belum dapat digunakan."), { status: 400 });
        }

        const nominal = Number(data.nominal);

        if (!Number.isSafeInteger(nominal) || nominal < MIN_PENCAIRAN) {
            throw Object.assign(new Error("Nominal pencairan minimal Rp20.000 dan harus berupa angka bulat."), { status: 400 });
        }

        const biayaAdmin = BIAYA_ADMIN[rekening.jenis_rekening];

        if (biayaAdmin === undefined) {
            throw Object.assign(new Error("Jenis rekening tidak didukung."), { status: 400 });
        }

        const saldoSebelum = await saldoNasabah(client, nasabah.id_nasabah);
        const tertahan = await saldoTertahan(client, nasabah.id_nasabah);
        const saldoTersedia = saldoSebelum - tertahan;

        if (saldoTersedia < nominal) {
            throw Object.assign(new Error("Saldo tersedia tidak mencukupi."), { status: 400 });
        }

        const nomor = await generateNomor(client);

        const insert = await client.query(
            `INSERT INTO transaksi
             (nomor_transaksi, nasabah_id, cabang_id, dicatat_oleh, jenis_transaksi,
              rekening_id, nominal, biaya_admin, nominal_diterima, saldo_sebelum,
              saldo_sesudah, status, catatan)
             VALUES ($1, $2, $3, $4, 'pencairan', $5, $6, $7, $8, $9, $10, 'diajukan', $11)
             RETURNING *`,
            [
                nomor,
                nasabah.id_nasabah,
                nasabah.cabang_id,
                userId,
                rekening.id_rekening,
                nominal,
                biayaAdmin,
                nominal - biayaAdmin,
                saldoSebelum,
                saldoSebelum - nominal,
                "Pengajuan pencairan bank/e-wallet."
            ]
        );

        const transaksi = insert.rows[0];

        await insertMutasi(
            client,
            transaksi.id_transaksi,
            nasabah.id_nasabah,
            "keluar",
            nominal,
            saldoSebelum,
            saldoSebelum - nominal,
            `Pengajuan pencairan ${nomor}`
        );

        await insertRiwayat(
            client,
            transaksi.id_transaksi,
            null,
            "diajukan",
            userId,
            "Pengajuan pencairan dibuat."
        );

        await client.query("COMMIT");
        return transaksi;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const refundJikaPerlu = async (client, transaksi, userId, alasan) => {
    const existing = await client.query(
        `SELECT id_mutasi
         FROM mutasi_saldo
         WHERE transaksi_id = $1 AND jenis_mutasi = 'masuk'
         LIMIT 1`,
        [transaksi.id_transaksi]
    );

    if (existing.rowCount > 0) return;

    const saldo = await saldoNasabah(client, transaksi.nasabah_id);

    await insertMutasi(
        client,
        transaksi.id_transaksi,
        transaksi.nasabah_id,
        "masuk",
        Number(transaksi.nominal),
        saldo,
        saldo + Number(transaksi.nominal),
        `Pengembalian dana pencairan ${transaksi.nomor_transaksi}: ${alasan}`
    );
};

const ubahStatusPencairan = async (id, userId, role, aksi, catatan) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        let scope = "";
        const values = [id];

        if (role === "pengurus") {
            scope = " AND t.cabang_id = (SELECT cabang_id FROM users WHERE id_user = $2)";
            values.push(userId);
        }

        const result = await client.query(
            `SELECT t.*, n.cabang_id AS cabang_nasabah
             FROM transaksi t
             JOIN nasabah n ON n.id_nasabah = t.nasabah_id
             WHERE t.id_transaksi = $1
               AND t.jenis_transaksi = 'pencairan'
               ${scope}
             FOR UPDATE OF t`,
            values
        );

        const transaksi = result.rows[0];

        if (!transaksi) {
            throw Object.assign(new Error("Pengajuan pencairan tidak ditemukan atau di luar kewenangan."), { status: 404 });
        }

        if (aksi === "berhasil") {
            const bukti = await client.query(
                "SELECT 1 FROM bukti_pencairan WHERE transaksi_id = $1",
                [id]
            );

            if (bukti.rowCount === 0) {
                throw Object.assign(new Error("Bukti transfer wajib diunggah sebelum pencairan dinyatakan berhasil."), { status: 400 });
            }
        }

        let statusBaru;

        if (aksi === "teruskan" && role === "pengurus" && transaksi.status === "diajukan") {
            statusBaru = "diteruskan";
        } else if (aksi === "tolak" && role === "pengurus" && transaksi.status === "diajukan") {
            statusBaru = "ditolak";
        } else if (aksi === "setujui" && role === "admin_pusat" && transaksi.status === "diteruskan") {
            statusBaru = "menunggu_transfer";
        } else if (
            (aksi === "berhasil" || aksi === "gagal") &&
            role === "admin_pusat" &&
            transaksi.status === "menunggu_transfer"
        ) {
            statusBaru = aksi;
        } else {
            throw Object.assign(new Error("Status transaksi tidak sesuai untuk tindakan ini."), { status: 400 });
        }

        if (aksi === "tolak" || aksi === "gagal") {
            await refundJikaPerlu(client, transaksi, userId, catatan || statusBaru);
        }

        await client.query(
            `UPDATE transaksi
             SET status = $1,
                 catatan = $2,
                 diperiksa_oleh = CASE WHEN $3 = 'pengurus' THEN $4 ELSE diperiksa_oleh END,
                 disetujui_oleh = CASE WHEN $3 = 'admin_pusat' THEN $4 ELSE disetujui_oleh END,
                 updated_at = NOW()
             WHERE id_transaksi = $5`,
            [statusBaru, catatan || null, role, userId, id]
        );

        await insertRiwayat(
            client,
            id,
            transaksi.status,
            statusBaru,
            userId,
            catatan || `Status diubah menjadi ${statusBaru}.`
        );

        const updatedResult = await client.query(
            `SELECT *
             FROM transaksi
             WHERE id_transaksi = $1`,
            [id]
        );

        await client.query("COMMIT");
        return updatedResult.rows[0];
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const simpanBukti = async (id, userId, filePath) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const transaksi = await client.query(
            `SELECT *
             FROM transaksi
             WHERE id_transaksi = $1
               AND jenis_transaksi = 'pencairan'
             FOR UPDATE`,
            [id]
        );

        if (!transaksi.rows[0]) {
            throw Object.assign(new Error("Pencairan tidak ditemukan."), { status: 404 });
        }

        if (transaksi.rows[0].status !== "menunggu_transfer") {
            throw Object.assign(new Error("Bukti hanya dapat diunggah saat menunggu transfer."), { status: 400 });
        }

        await client.query(
            `INSERT INTO bukti_pencairan
             (transaksi_id, file_bukti, diunggah_oleh)
             VALUES ($1, $2, $3)
             ON CONFLICT (transaksi_id)
             DO UPDATE SET
                 file_bukti = EXCLUDED.file_bukti,
                 diunggah_oleh = EXCLUDED.diunggah_oleh,
                 tanggal_upload = NOW()`,
            [id, filePath, userId]
        );

        await client.query("COMMIT");

        return {
            transaksi_id: Number(id),
            file_bukti: filePath
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const buatTarikTunai = async (userId, data) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const nasabah = await getNasabahTerkunci(client, userId);

        if (!nasabah) {
            throw Object.assign(new Error("Data nasabah tidak ditemukan."), { status: 404 });
        }

        if (!(await verifikasiPin(nasabah.pin_hash, data.pin))) {
            throw Object.assign(new Error("PIN transaksi belum dibuat atau tidak sesuai."), { status: 400 });
        }

        const nominal = Number(data.nominal);

        if (!Number.isSafeInteger(nominal) || nominal < MIN_PENCAIRAN) {
            throw Object.assign(new Error("Nominal tarik tunai minimal Rp20.000 dan harus berupa angka bulat."), { status: 400 });
        }

        const saldo = await saldoNasabah(client, nasabah.id_nasabah);
        const tertahan = await saldoTertahan(client, nasabah.id_nasabah);

        if (saldo - tertahan < nominal) {
            throw Object.assign(new Error("Saldo tersedia tidak mencukupi."), { status: 400 });
        }

        const nomor = await generateNomor(client);

        const insert = await client.query(
            `INSERT INTO transaksi
             (nomor_transaksi, nasabah_id, cabang_id, dicatat_oleh, jenis_transaksi,
              nominal, biaya_admin, nominal_diterima, saldo_sebelum, saldo_sesudah, status, catatan)
             VALUES ($1, $2, $3, $4, 'tarik_tunai', $5, 0, $5, $6, $6, 'diajukan', $7)
             RETURNING *`,
            [
                nomor,
                nasabah.id_nasabah,
                nasabah.cabang_id,
                userId,
                nominal,
                saldo,
                "Pengajuan tarik tunai; nominal ditahan sampai penyerahan uang dikonfirmasi."
            ]
        );

        await insertRiwayat(
            client,
            insert.rows[0].id_transaksi,
            null,
            "diajukan",
            userId,
            "Pengajuan tarik tunai dibuat."
        );

        await client.query("COMMIT");

        return {
            ...insert.rows[0],
            saldo_tersedia_setelah_pengajuan: saldo - tertahan - nominal
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const prosesTarikTunai = async (id, userId, cabangId) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const result = await client.query(
            `SELECT t.*, n.cabang_id AS cabang_nasabah
             FROM transaksi t
             JOIN nasabah n ON n.id_nasabah = t.nasabah_id
             WHERE t.id_transaksi = $1
               AND t.jenis_transaksi = 'tarik_tunai'
             FOR UPDATE OF t, n`,
            [id]
        );

        const transaksi = result.rows[0];

        if (!transaksi) {
            throw Object.assign(new Error("Pengajuan tarik tunai tidak ditemukan."), { status: 404 });
        }

        if (!cabangId || Number(transaksi.cabang_nasabah) !== Number(cabangId)) {
            throw Object.assign(new Error("Pengajuan bukan berasal dari cabang Anda."), { status: 403 });
        }

        if (transaksi.status !== "diajukan") {
            throw Object.assign(new Error("Pengajuan sudah diproses."), { status: 400 });
        }

        const saldo = await saldoNasabah(client, transaksi.nasabah_id);
        const tertahan = await saldoTertahan(client, transaksi.nasabah_id);

        if (saldo < Number(transaksi.nominal) || tertahan < Number(transaksi.nominal)) {
            throw Object.assign(new Error("Saldo atau nominal tertahan tidak valid."), { status: 400 });
        }

        await insertMutasi(
            client,
            id,
            transaksi.nasabah_id,
            "keluar",
            Number(transaksi.nominal),
            saldo,
            saldo - Number(transaksi.nominal),
            `Tarik tunai ${transaksi.nomor_transaksi}`
        );

        await client.query(
            `UPDATE transaksi
             SET status = 'berhasil',
                 diperiksa_oleh = $1,
                 saldo_sebelum = $2,
                 saldo_sesudah = $3,
                 catatan = $4,
                 updated_at = NOW()
             WHERE id_transaksi = $5`,
            [
                userId,
                saldo,
                saldo - Number(transaksi.nominal),
                "Uang tunai telah diserahkan oleh pengurus.",
                id
            ]
        );

        await insertRiwayat(
            client,
            id,
            "diajukan",
            "berhasil",
            userId,
            "Pengurus mengonfirmasi penyerahan uang tunai."
        );

        const updatedResult = await client.query(
            "SELECT * FROM transaksi WHERE id_transaksi = $1",
            [id]
        );

        await client.query("COMMIT");
        return updatedResult.rows[0];
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const verifikasiTarikTunaiAdmin = async (id, userId, catatan) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const result = await client.query(
            `SELECT *
             FROM transaksi
             WHERE id_transaksi = $1
               AND jenis_transaksi = 'tarik_tunai'
             FOR UPDATE`,
            [id]
        );

        const transaksi = result.rows[0];

        if (!transaksi) {
            throw Object.assign(new Error("Transaksi tarik tunai tidak ditemukan."), { status: 404 });
        }

        if (transaksi.status !== "berhasil") {
            throw Object.assign(new Error("Hanya tarik tunai berhasil yang dapat diverifikasi."), { status: 400 });
        }

        const sudah = await client.query(
            `SELECT 1
             FROM riwayat_status_transaksi
             WHERE transaksi_id = $1
               AND catatan LIKE 'VERIFIKASI_ADMIN_TARIK_TUNAI:%'
             LIMIT 1`,
            [id]
        );

        if (sudah.rowCount) {
            throw Object.assign(new Error("Transaksi ini sudah diverifikasi admin pusat."), { status: 409 });
        }

        const catatanAudit = `VERIFIKASI_ADMIN_TARIK_TUNAI: ${catatan || "Pemeriksaan administratif selesai."}`;

        await insertRiwayat(
            client,
            id,
            "berhasil",
            "berhasil",
            userId,
            catatanAudit
        );

        await client.query("COMMIT");

        return {
            id_transaksi: Number(id),
            status: "berhasil",
            terverifikasi: true,
            catatan: catatanAudit
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const daftarTransaksi = async ({ userId, role, cabangId, jenis, id }) => {
    const values = [jenis];
    let where = "t.jenis_transaksi = $1";

    if (id) {
        values.push(id);
        where += ` AND t.id_transaksi = $${values.length}`;
    }

    if (role === "nasabah") {
        values.push(userId);
        where += ` AND u.id_user = $${values.length}`;
    }

    if (role === "pengurus") {
        values.push(cabangId);
        where += ` AND n.cabang_id = $${values.length}`;
    }

    if (role === "admin_pusat" && jenis === "tarik_tunai") {
        where += " AND t.status = 'berhasil'";
    }

    const result = await pool.query(
        `SELECT t.*,
                n.nomor_nasabah,
                u.nama_lengkap AS nama_nasabah,
                c.nama_cabang,
                r.jenis_rekening,
                r.nama_bank_ewallet,
                r.nomor_rekening,
                r.nama_pemilik,
                b.file_bukti,
                b.tanggal_upload AS bukti_diunggah_pada
         FROM transaksi t
         JOIN nasabah n ON n.id_nasabah = t.nasabah_id
         JOIN users u ON u.id_user = n.user_id
         JOIN cabang c ON c.id_cabang = n.cabang_id
         LEFT JOIN rekening_nasabah r ON r.id_rekening = t.rekening_id
         LEFT JOIN bukti_pencairan b ON b.transaksi_id = t.id_transaksi
         WHERE ${where}
         ORDER BY t.created_at DESC`,
        values
    );

    return id ? (result.rows[0] || null) : result.rows;
};

module.exports = {
    buatPencairan,
    ubahStatusPencairan,
    simpanBukti,
    buatTarikTunai,
    prosesTarikTunai,
    verifikasiTarikTunaiAdmin,
    daftarTransaksi
};