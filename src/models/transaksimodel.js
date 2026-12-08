const pool = require("../config/db");

// Mengambil seluruh transaksi berdasarkan cabang
const getAllTransaksi = async (cabangId) => {
    const result = await pool.query(
        `SELECT
            t.id_transaksi,
            t.nomor_transaksi,
            t.nasabah_id,
            n.nomor_nasabah,
            u.nama_lengkap AS nama_nasabah,
            t.cabang_id,
            c.nama_cabang,
            t.jenis_transaksi,
            t.tanggal_transaksi,
            t.total_berat,
            t.total_nilai_sampah,
            t.total_bonus,
            t.nominal,
            t.saldo_sebelum,
            t.saldo_sesudah,
            t.status,
            t.catatan,
            petugas.nama_lengkap AS nama_petugas
         FROM transaksi t
         JOIN nasabah n ON t.nasabah_id = n.id_nasabah
         JOIN users u ON n.user_id = u.id_user
         JOIN cabang c ON t.cabang_id = c.id_cabang
         JOIN users petugas ON t.dicatat_oleh = petugas.id_user
         WHERE t.cabang_id = $1
           AND t.jenis_transaksi = 'setoran'
         ORDER BY t.tanggal_transaksi DESC`,
        [cabangId]
    );

    return result.rows;
};

// Mengambil detail transaksi berdasarkan ID
const getTransaksiById = async (id, cabangId) => {
    const transaksiResult = await pool.query(
        `SELECT
            t.*,
            n.nomor_nasabah,
            u.nama_lengkap AS nama_nasabah,
            c.nama_cabang,
            petugas.nama_lengkap AS nama_petugas
         FROM transaksi t
         JOIN nasabah n ON t.nasabah_id = n.id_nasabah
         JOIN users u ON n.user_id = u.id_user
         JOIN cabang c ON t.cabang_id = c.id_cabang
         JOIN users petugas ON t.dicatat_oleh = petugas.id_user
         WHERE t.id_transaksi = $1
           AND t.cabang_id = $2
           AND t.jenis_transaksi = 'setoran'`,
        [id, cabangId]
    );

    if (transaksiResult.rows.length === 0) {
        return null;
    }

    const transaksi = transaksiResult.rows[0];

    const detailResult = await pool.query(
        `SELECT
            d.id_detail_setoran,
            d.jenis_sampah_id,
            j.nama_jenis,
            k.nama_kategori,
            d.harga_id,
            d.berat,
            d.harga_per_kg,
            d.subtotal
         FROM detail_setoran d
         JOIN jenis_sampah j
            ON d.jenis_sampah_id = j.id_jenis_sampah
         JOIN kategori_sampah k
            ON j.kategori_id = k.id_kategori
         WHERE d.transaksi_id = $1
         ORDER BY d.id_detail_setoran`,
        [id]
    );

    const voucherResult = await pool.query(
        `SELECT
            pv.id_penggunaan,
            pv.voucher_nasabah_id,
            pv.nilai_dasar_bonus,
            pv.bonus_dibayar,
            vn.status AS status_voucher,
            v.id_voucher,
            v.nama_voucher,
            v.kode_voucher
         FROM penggunaan_voucher pv
         JOIN voucher_nasabah vn
            ON pv.voucher_nasabah_id = vn.id_voucher_nasabah
         JOIN voucher v
            ON vn.voucher_id = v.id_voucher
         WHERE pv.transaksi_id = $1`,
        [id]
    );

    transaksi.detail_setoran = detailResult.rows;
    transaksi.penggunaan_voucher = voucherResult.rows[0] || null;

    return transaksi;
};

// Membuat nomor transaksi dengan format STR-TAHUN-NOMOR
const generateNomorTransaksi = async (client) => {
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

// Menghitung saldo nasabah dari mutasi
const getSaldoNasabah = async (client, nasabahId) => {
    const result = await client.query(
        `SELECT
            COALESCE(
                SUM(
                    CASE
                        WHEN jenis_mutasi = 'masuk' THEN nominal
                        WHEN jenis_mutasi = 'keluar' THEN -nominal
                        ELSE 0
                    END
                ),
                0
            ) AS saldo
         FROM mutasi_saldo
         WHERE nasabah_id = $1`,
        [nasabahId]
    );

    return Number(result.rows[0].saldo);
};

// Menghitung bonus voucher
const hitungBonusVoucher = (voucher, nilaiDasarBonus) => {
    let bonus = 0;

    if (voucher.jenis_bonus === "persentase") {
        bonus = nilaiDasarBonus * Number(voucher.nilai_bonus) / 100;
    } else {
        bonus = Number(voucher.nilai_bonus);
    }

    if (voucher.maksimal_bonus !== null) {
        bonus = Math.min(bonus, Number(voucher.maksimal_bonus));
    }

    return Math.max(0, Math.floor(bonus));
};

// Menerbitkan voucher otomatis setelah setoran berhasil dicatat
const terbitkanVoucherOtomatis = async (
    client,
    nasabahId,
    cabangId,
    tanggalTransaksi,
    transaksiPencapaianId
) => {
    const voucherResult = await client.query(
        `SELECT *
         FROM voucher
         WHERE cara_dapat = 'otomatis'
           AND status_aktif = TRUE
           AND (cabang_id IS NULL OR cabang_id = $1)
           AND (tanggal_mulai IS NULL OR tanggal_mulai <= $2::DATE)
           AND (tanggal_selesai IS NULL OR tanggal_selesai >= $2::DATE)
         ORDER BY nilai_bonus DESC, id_voucher
         FOR UPDATE`,
        [cabangId, tanggalTransaksi]
    );

    const voucherDiterbitkan = [];

    for (const voucher of voucherResult.rows) {
        const targetBerat = voucher.minimal_berat === null
            ? null
            : Number(voucher.minimal_berat);

        // Voucher tanpa target berat merupakan voucher Setoran Pertama.
        const voucherSetoranPertama = targetBerat === null;

        if (
            !voucherSetoranPertama &&
            (!Number.isFinite(targetBerat) || targetBerat <= 0)
        ) {
            continue;
        }

        // Memeriksa batas penerbitan voucher per nasabah.
        const jumlahNasabah = await client.query(
            `SELECT COUNT(*) AS total
             FROM voucher_nasabah
             WHERE voucher_id = $1
               AND nasabah_id = $2`,
            [voucher.id_voucher, nasabahId]
        );

        if (
            voucher.batas_pemakaian_per_nasabah !== null &&
            Number(jumlahNasabah.rows[0].total) >=
                Number(voucher.batas_pemakaian_per_nasabah)
        ) {
            continue;
        }

        // Memeriksa kuota total penerbitan voucher.
        const jumlahDiterbitkan = await client.query(
            `SELECT COUNT(*) AS total
             FROM voucher_nasabah
             WHERE voucher_id = $1`,
            [voucher.id_voucher]
        );

        if (
            voucher.kuota_total !== null &&
            Number(jumlahDiterbitkan.rows[0].total) >=
                Number(voucher.kuota_total)
        ) {
            continue;
        }

        let totalBeratBulanIni = null;

        if (voucherSetoranPertama) {
            // Setoran pertama hanya diberikan jika tidak ada setoran berhasil
            // sebelum transaksi pencapaian saat ini.
            const setoranSebelumnya = await client.query(
                `SELECT COUNT(*) AS total
                 FROM transaksi
                 WHERE nasabah_id = $1
                   AND jenis_transaksi = 'setoran'
                   AND status = 'berhasil'
                   AND id_transaksi <> $2`,
                [nasabahId, transaksiPencapaianId]
            );

            if (Number(setoranSebelumnya.rows[0].total) > 0) {
                continue;
            }
        } else {
            // Satu voucher target berat hanya diterbitkan sekali
            // kepada nasabah yang sama dalam satu bulan kalender.
            const sudahDiterbitkanBulanIni = await client.query(
                `SELECT 1
                 FROM voucher_nasabah
                 WHERE voucher_id = $1
                   AND nasabah_id = $2
                   AND tanggal_klaim >= DATE_TRUNC('month', $3::DATE)
                   AND tanggal_klaim <
                       DATE_TRUNC('month', $3::DATE) + INTERVAL '1 month'
                 LIMIT 1`,
                [voucher.id_voucher, nasabahId, tanggalTransaksi]
            );

            if (sudahDiterbitkanBulanIni.rows.length > 0) {
                continue;
            }

            // Menghitung akumulasi berat setoran berhasil
            // dalam bulan kalender berjalan, termasuk transaksi saat ini.
            const akumulasiResult = await client.query(
                `SELECT COALESCE(SUM(ds.berat), 0) AS total_berat
                 FROM detail_setoran ds
                 JOIN transaksi t
                    ON ds.transaksi_id = t.id_transaksi
                 JOIN jenis_sampah js
                    ON ds.jenis_sampah_id = js.id_jenis_sampah
                 WHERE t.nasabah_id = $1
                   AND t.jenis_transaksi = 'setoran'
                   AND t.status = 'berhasil'
                   AND t.tanggal_transaksi >= DATE_TRUNC('month', $2::DATE)
                   AND t.tanggal_transaksi <
                       DATE_TRUNC('month', $2::DATE) + INTERVAL '1 month'
                   AND ($3::INTEGER IS NULL OR js.kategori_id = $3)`,
                [nasabahId, tanggalTransaksi, voucher.kategori_id]
            );

            totalBeratBulanIni = Number(akumulasiResult.rows[0].total_berat);

            if (totalBeratBulanIni < targetBerat) {
                continue;
            }
        }

        // Memperbarui voucher aktif sebelumnya untuk definisi voucher yang sama.
        // Voucher kedaluwarsa ditandai kedaluwarsa, voucher aktif lainnya dibatalkan.
        await client.query(
            `UPDATE voucher_nasabah
             SET status = CASE
                WHEN tanggal_kedaluwarsa < $3::DATE
                    THEN 'kedaluwarsa'::status_voucher_nasabah
                ELSE 'dibatalkan'::status_voucher_nasabah
             END
             WHERE voucher_id = $1
               AND nasabah_id = $2
               AND status = 'aktif'`,
            [voucher.id_voucher, nasabahId, tanggalTransaksi]
        );

        // Masa berlaku voucher adalah 30 hari sejak tanggal transaksi pencapaian.
        const tanggalKedaluwarsaResult = await client.query(
            `SELECT ($1::DATE + INTERVAL '30 days')::DATE AS tanggal_kedaluwarsa`,
            [tanggalTransaksi]
        );

        // Voucher diterbitkan dengan status aktif dan belum menambah saldo.
        const voucherNasabahResult = await client.query(
            `INSERT INTO voucher_nasabah (
                voucher_id,
                nasabah_id,
                tanggal_kedaluwarsa,
                status,
                transaksi_pencapaian_id
            )
             VALUES ($1, $2, $3, 'aktif', $4)
             RETURNING id_voucher_nasabah,
                       voucher_id,
                       nasabah_id,
                       tanggal_klaim,
                       tanggal_kedaluwarsa,
                       status,
                       transaksi_pencapaian_id`,
            [
                voucher.id_voucher,
                nasabahId,
                tanggalKedaluwarsaResult.rows[0].tanggal_kedaluwarsa,
                transaksiPencapaianId
            ]
        );

        voucherDiterbitkan.push({
            ...voucherNasabahResult.rows[0],
            nama_voucher: voucher.nama_voucher,
            total_berat_bulan_ini: totalBeratBulanIni,
            target_berat: targetBerat
        });
    }

    return voucherDiterbitkan;
};

// Membuat transaksi setoran
const createTransaksi = async (data) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const {
            nasabah_id,
            detail_setoran,
            voucher_nasabah_id
        } = data;

        // Mengunci data nasabah
        const nasabahResult = await client.query(
            `SELECT
                n.id_nasabah,
                n.cabang_id,
                n.nomor_nasabah,
                u.nama_lengkap
             FROM nasabah n
             JOIN users u ON n.user_id = u.id_user
             WHERE n.id_nasabah = $1
             FOR UPDATE OF n`,
            [nasabah_id]
        );

        if (nasabahResult.rows.length === 0) {
            throw new Error("NASABAH_TIDAK_DITEMUKAN");
        }

        const nasabah = nasabahResult.rows[0];

        if (Number(nasabah.cabang_id) !== Number(data.cabang_id)) {
            throw new Error("CABANG_NASABAH_TIDAK_SESUAI");
        }

        // Mengambil harga sampah yang berlaku
        const detailTersimpan = [];
        let totalBerat = 0;
        let totalNilaiSampah = 0;

        const jenisSampahTerpilih = new Set();

        for (const item of detail_setoran) {
            if (jenisSampahTerpilih.has(Number(item.jenis_sampah_id))) {
                throw new Error("JENIS_SAMPAH_DUPLIKAT");
            }

            jenisSampahTerpilih.add(Number(item.jenis_sampah_id));

            const hargaResult = await client.query(
                `SELECT
                    h.id_harga,
                    h.jenis_sampah_id,
                    h.harga_per_kg,
                    j.nama_jenis,
                    j.kategori_id,
                    k.nama_kategori
                 FROM harga_sampah h
                 JOIN jenis_sampah j
                    ON h.jenis_sampah_id = j.id_jenis_sampah
                 JOIN kategori_sampah k
                    ON j.kategori_id = k.id_kategori
                 WHERE h.jenis_sampah_id = $1
                   AND j.status_aktif = TRUE
                   AND h.berlaku_mulai <= CURRENT_DATE
                   AND (
                        h.berlaku_sampai IS NULL
                        OR h.berlaku_sampai >= CURRENT_DATE
                   )
                 ORDER BY h.berlaku_mulai DESC
                 LIMIT 1`,
                [item.jenis_sampah_id]
            );

            if (hargaResult.rows.length === 0) {
                throw new Error("HARGA_SAMPAH_TIDAK_DITEMUKAN");
            }

            const harga = hargaResult.rows[0];
            const berat = Number(item.berat);

            if (!Number.isFinite(berat) || berat <= 0 || berat > 100) {
                throw new Error("BERAT_TIDAK_VALID");
            }

            const hargaPerKg = Number(harga.harga_per_kg);
            const subtotal = Math.round(berat * hargaPerKg);

            totalBerat += berat;
            totalNilaiSampah += subtotal;

            detailTersimpan.push({
                jenis_sampah_id: Number(harga.jenis_sampah_id),
                harga_id: Number(harga.id_harga),
                nama_jenis: harga.nama_jenis,
                kategori_id: Number(harga.kategori_id),
                nama_kategori: harga.nama_kategori,
                berat,
                harga_per_kg: hargaPerKg,
                subtotal
            });
        }

        if (totalNilaiSampah <= 0) {
            throw new Error("NILAI_SETORAN_TIDAK_VALID");
        }

        // Menghitung saldo sebelum setoran
        const saldoSebelum = await getSaldoNasabah(
            client,
            nasabah_id
        );

        let voucherTerpilih = null;
        let bonusVoucher = 0;
        let nilaiDasarBonus = 0;
        let voucherNasabahId = null;

        // Menggunakan voucher yang sudah diterbitkan kepada nasabah.
        if (voucher_nasabah_id) {
            const voucherResult = await client.query(
                `SELECT
                    vn.id_voucher_nasabah,
                    vn.nasabah_id,
                    vn.status,
                    vn.tanggal_kedaluwarsa,
                    (vn.tanggal_kedaluwarsa < CURRENT_DATE) AS sudah_kedaluwarsa,
                    v.*
                 FROM voucher_nasabah vn
                 JOIN voucher v
                    ON vn.voucher_id = v.id_voucher
                 WHERE vn.id_voucher_nasabah = $1
                 FOR UPDATE OF vn, v`,
                [voucher_nasabah_id]
            );

            if (voucherResult.rows.length === 0) {
                throw new Error("VOUCHER_TIDAK_DITEMUKAN");
            }

            const voucher = voucherResult.rows[0];

            // Memastikan voucher dimiliki nasabah yang melakukan setoran.
            if (Number(voucher.nasabah_id) !== Number(nasabah_id)) {
                throw new Error("VOUCHER_TIDAK_DAPAT_DIGUNAKAN");
            }

            // Memeriksa kedaluwarsa.
            if (
                voucher.status === "kedaluwarsa" ||
                voucher.sudah_kedaluwarsa
            ) {
                const error = new Error("VOUCHER_KEDALUWARSA");
                error.voucherNasabahId = voucher.id_voucher_nasabah;
                throw error;
            }

            if (voucher.status !== "aktif") {
                throw new Error("VOUCHER_TIDAK_DAPAT_DIGUNAKAN");
            }

            if (!voucher.status_aktif) {
                throw new Error("VOUCHER_TIDAK_AKTIF");
            }

            // Memeriksa masa berlaku voucher.
            const masaBerlakuResult = await client.query(
                `SELECT
                    (
                        ($1::DATE IS NULL OR $1::DATE <= CURRENT_DATE)
                        AND
                        ($2::DATE IS NULL OR $2::DATE >= CURRENT_DATE)
                    ) AS masih_berlaku`,
                [voucher.tanggal_mulai, voucher.tanggal_selesai]
            );

            if (!masaBerlakuResult.rows[0].masih_berlaku) {
                throw new Error("VOUCHER_TIDAK_AKTIF");
            }

            // Memeriksa kesesuaian cabang.
            if (
                voucher.cabang_id !== null &&
                Number(voucher.cabang_id) !== Number(nasabah.cabang_id)
            ) {
                throw new Error("VOUCHER_BEDA_CABANG");
            }

            // Memeriksa kategori sampah.
            const kategori = detailTersimpan.filter(
                (item) => Number(item.kategori_id) === Number(voucher.kategori_id)
            );

            if (voucher.kategori_id && kategori.length === 0) {
                throw new Error("KATEGORI_VOUCHER_TIDAK_SESUAI");
            }

            const beratKategori = voucher.kategori_id
                ? kategori.reduce((total, item) => total + item.berat, 0)
                : totalBerat;

            nilaiDasarBonus = voucher.kategori_id
                ? kategori.reduce((total, item) => total + item.subtotal, 0)
                : totalNilaiSampah;

            // Target berat hanya diperiksa untuk voucher klaim.
            // Voucher otomatis sudah memenuhi target ketika diterbitkan.
            if (
                voucher.cara_dapat === "klaim" &&
                beratKategori < Number(voucher.minimal_berat || 0)
            ) {
                throw new Error("SYARAT_VOUCHER_TIDAK_TERPENUHI");
            }

            const bonus = hitungBonusVoucher(
                voucher,
                nilaiDasarBonus
            );

            if (bonus <= 0) {
                throw new Error("SYARAT_VOUCHER_TIDAK_TERPENUHI");
            }

            // Memeriksa kuota voucher.
            // Penggunaan dari transaksi yang sudah dibatalkan tidak dihitung.
            const pemakaianResult = await client.query(
                `SELECT COUNT(*) AS total
                 FROM penggunaan_voucher pv
                 JOIN voucher_nasabah vn
                    ON pv.voucher_nasabah_id = vn.id_voucher_nasabah
                 JOIN transaksi t
                    ON pv.transaksi_id = t.id_transaksi
                 WHERE vn.voucher_id = $1
                   AND t.status <> 'ditolak'`,
                [voucher.id_voucher]
            );

            if (
                voucher.kuota_total !== null &&
                Number(pemakaianResult.rows[0].total) >= Number(voucher.kuota_total)
            ) {
                throw new Error("KUOTA_VOUCHER_HABIS");
            }

            // Memeriksa anggaran bonus.
            const sisaAnggaran = voucher.anggaran_bonus === null
                ? null
                : Number(voucher.anggaran_bonus) -
                    Number(voucher.total_bonus_terpakai || 0);

            if (sisaAnggaran !== null && sisaAnggaran < bonus) {
                throw new Error("ANGGARAN_VOUCHER_TIDAK_CUKUP");
            }

            voucherTerpilih = voucher;
            bonusVoucher = bonus;
            voucherNasabahId = Number(voucher.id_voucher_nasabah);
        }

        const totalMasuk = totalNilaiSampah + bonusVoucher;
        const saldoSesudah = saldoSebelum + totalMasuk;

        const nomorTransaksi = await generateNomorTransaksi(client);

        // Menyimpan transaksi utama
        const transaksiResult = await client.query(
            `INSERT INTO transaksi (
                nomor_transaksi,
                nasabah_id,
                cabang_id,
                dicatat_oleh,
                jenis_transaksi,
                tanggal_transaksi,
                total_berat,
                total_nilai_sampah,
                total_bonus,
                nominal,
                saldo_sebelum,
                saldo_sesudah,
                status
             )
             VALUES (
                $1, $2, $3, $4, 'setoran', NOW(),
                $5, $6, $7, $8, $9, $10, 'berhasil'
             )
             RETURNING *`,
            [
                nomorTransaksi,
                nasabah_id,
                nasabah.cabang_id,
                data.dicatat_oleh,
                totalBerat,
                totalNilaiSampah,
                bonusVoucher,
                totalMasuk,
                saldoSebelum,
                saldoSesudah
            ]
        );

        const transaksi = transaksiResult.rows[0];

        // Menyimpan rincian setoran.
        for (const item of detailTersimpan) {
            await client.query(
                `INSERT INTO detail_setoran (
                    transaksi_id,
                    jenis_sampah_id,
                    harga_id,
                    berat,
                    harga_per_kg,
                    subtotal
                 )
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [
                    transaksi.id_transaksi,
                    item.jenis_sampah_id,
                    item.harga_id,
                    item.berat,
                    item.harga_per_kg,
                    item.subtotal
                ]
            );
        }

        // Menerbitkan voucher otomatis berdasarkan syarat voucher.
        const vouchersDiterbitkan = await terbitkanVoucherOtomatis(
            client,
            nasabah_id,
            nasabah.cabang_id,
            transaksi.tanggal_transaksi,
            transaksi.id_transaksi
        );

        // Mencatat penggunaan voucher yang dipilih.
        if (voucherTerpilih && voucherNasabahId) {
            await client.query(
                `INSERT INTO penggunaan_voucher (
                    transaksi_id,
                    voucher_nasabah_id,
                    nilai_dasar_bonus,
                    bonus_dibayar
                 )
                 VALUES ($1, $2, $3, $4)`,
                [
                    transaksi.id_transaksi,
                    voucherNasabahId,
                    nilaiDasarBonus,
                    bonusVoucher
                ]
            );

            // Mengubah status voucher menjadi digunakan.
            await client.query(
                `UPDATE voucher_nasabah
                 SET status = 'digunakan'
                 WHERE id_voucher_nasabah = $1
                   AND status = 'aktif'`,
                [voucherNasabahId]
            );

            // Memperbarui total bonus yang telah digunakan.
            await client.query(
                `UPDATE voucher
                 SET total_bonus_terpakai =
                    COALESCE(total_bonus_terpakai, 0) + $1
                 WHERE id_voucher = $2`,
                [bonusVoucher, voucherTerpilih.id_voucher]
            );
        }

        // Mencatat mutasi saldo.
        await client.query(
            `INSERT INTO mutasi_saldo (
                transaksi_id,
                nasabah_id,
                jenis_mutasi,
                nominal,
                saldo_sebelum,
                saldo_sesudah,
                keterangan
             )
             VALUES ($1, $2, 'masuk', $3, $4, $5, $6)`,
            [
                transaksi.id_transaksi,
                nasabah_id,
                totalMasuk,
                saldoSebelum,
                saldoSesudah,
                `Setoran sampah ${nomorTransaksi}`
            ]
        );

        // Mencatat riwayat status transaksi.
        await client.query(
            `INSERT INTO riwayat_status_transaksi (
                transaksi_id,
                status_sebelumnya,
                status_baru,
                diubah_oleh,
                catatan
             )
             VALUES ($1, NULL, 'berhasil', $2, $3)`,
            [
                transaksi.id_transaksi,
                data.dicatat_oleh,
                "Setoran berhasil disimpan."
            ]
        );

        await client.query("COMMIT");

        return {
            ...transaksi,
            detail_setoran: detailTersimpan,
            penggunaan_voucher: voucherTerpilih
                ? {
                    nama_voucher: voucherTerpilih.nama_voucher,
                    bonus_dibayar: bonusVoucher
                }
                : null,
            voucher_diterbitkan: vouchersDiterbitkan
        };
    } catch (error) {
        await client.query("ROLLBACK");

        // Memperbarui status voucher setelah rollback.
        if (
            error.message === "VOUCHER_KEDALUWARSA" &&
            error.voucherNasabahId
        ) {
            await pool.query(
                `UPDATE voucher_nasabah
                 SET status = 'kedaluwarsa'
                 WHERE id_voucher_nasabah = $1
                   AND status = 'aktif'
                   AND tanggal_kedaluwarsa < CURRENT_DATE`,
                [error.voucherNasabahId]
            );
        }

        throw error;
    } finally {
        client.release();
    }
};

// Memperbarui status dan catatan transaksi
const updateTransaksi = async (id, data, userId, cabangId) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const transaksiResult = await client.query(
            `SELECT *
             FROM transaksi
             WHERE id_transaksi = $1
               AND cabang_id = $2
               AND jenis_transaksi = 'setoran'
             FOR UPDATE`,
            [id, cabangId]
        );

        if (transaksiResult.rows.length === 0) {
            throw new Error("TRANSAKSI_TIDAK_DITEMUKAN");
        }

        const transaksi = transaksiResult.rows[0];

        if (transaksi.status === "ditolak") {
            throw new Error("TRANSAKSI_SUDAH_DIBATALKAN");
        }

        const statusBaru = data.status || transaksi.status;
        const catatanBaru = data.catatan !== undefined
            ? data.catatan
            : transaksi.catatan;

        if (!["berhasil", "ditolak"].includes(statusBaru)) {
            throw new Error("STATUS_SETORAN_TIDAK_VALID");
        }

        if (statusBaru === "ditolak") {
            await client.query("ROLLBACK");

            return cancelTransaksi(id, userId, cabangId, data.catatan);
        }

        const result = await client.query(
            `UPDATE transaksi
             SET
                status = $1,
                catatan = $2,
                diperiksa_oleh = $3,
                updated_at = NOW()
             WHERE id_transaksi = $4
             RETURNING *`,
            [
                statusBaru,
                catatanBaru,
                userId,
                id
            ]
        );

        if (statusBaru !== transaksi.status) {
            await client.query(
                `INSERT INTO riwayat_status_transaksi (
                    transaksi_id,
                    status_sebelumnya,
                    status_baru,
                    diubah_oleh,
                    catatan
                 )
                 VALUES ($1, $2, $3, $4, $5)`,
                [
                    id,
                    transaksi.status,
                    statusBaru,
                    userId,
                    catatanBaru
                ]
            );
        }

        await client.query("COMMIT");

        return result.rows[0];
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

// Membatalkan transaksi tanpa menghapus riwayat
const cancelTransaksi = async (id, userId, cabangId, catatan) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const transaksiResult = await client.query(
            `SELECT *
             FROM transaksi
             WHERE id_transaksi = $1
               AND cabang_id = $2
               AND jenis_transaksi = 'setoran'
             FOR UPDATE`,
            [id, cabangId]
        );

        if (transaksiResult.rows.length === 0) {
            throw new Error("TRANSAKSI_TIDAK_DITEMUKAN");
        }

        const transaksi = transaksiResult.rows[0];

        if (transaksi.status === "ditolak") {
            throw new Error("TRANSAKSI_SUDAH_DIBATALKAN");
        }

        // Memeriksa voucher yang diterbitkan dari transaksi ini.
        // Pembatalan ditolak jika salah satu voucher tersebut sudah digunakan
        // pada transaksi lain agar bonus transaksi berikutnya tidak menjadi
        // tidak valid setelah transaksi pencapaiannya dibatalkan.
        const voucherTerbitResult = await client.query(
            `SELECT
                vn.id_voucher_nasabah,
                vn.status,
                pv.transaksi_id AS transaksi_penggunaan_id
             FROM voucher_nasabah vn
             LEFT JOIN penggunaan_voucher pv
                ON pv.voucher_nasabah_id = vn.id_voucher_nasabah
             WHERE vn.transaksi_pencapaian_id = $1
             FOR UPDATE OF vn`,
            [id]
        );

        const voucherSudahDigunakan = voucherTerbitResult.rows.some(
            (voucher) =>
                voucher.transaksi_penggunaan_id !== null &&
                Number(voucher.transaksi_penggunaan_id) !== Number(id)
        );

        if (voucherSudahDigunakan) {
            throw new Error("VOUCHER_HASIL_TRANSAKSI_SUDAH_DIGUNAKAN");
        }

        // Mengunci data nasabah.
        await client.query(
            `SELECT id_nasabah
             FROM nasabah
             WHERE id_nasabah = $1
             FOR UPDATE`,
            [transaksi.nasabah_id]
        );

        const mutasiResult = await client.query(
            `SELECT COALESCE(
                SUM(
                    CASE
                        WHEN jenis_mutasi = 'masuk' THEN nominal
                        WHEN jenis_mutasi = 'keluar' THEN -nominal
                        ELSE 0
                    END
                ),
                0
             ) AS total
             FROM mutasi_saldo
             WHERE transaksi_id = $1`,
            [id]
        );

        const nilaiPembatalan = Number(mutasiResult.rows[0].total);

        if (nilaiPembatalan <= 0) {
            throw new Error("MUTASI_SETORAN_TIDAK_VALID");
        }

        const saldoSebelum = await getSaldoNasabah(
            client,
            transaksi.nasabah_id
        );

        if (saldoSebelum < nilaiPembatalan) {
            throw new Error("SALDO_TIDAK_CUKUP_UNTUK_PEMBATALAN");
        }

        const saldoSesudah = saldoSebelum - nilaiPembatalan;

        // Mencatat mutasi koreksi.
        await client.query(
            `INSERT INTO mutasi_saldo (
                transaksi_id,
                nasabah_id,
                jenis_mutasi,
                nominal,
                saldo_sebelum,
                saldo_sesudah,
                keterangan
             )
             VALUES ($1, $2, 'keluar', $3, $4, $5, $6)`,
            [
                id,
                transaksi.nasabah_id,
                nilaiPembatalan,
                saldoSebelum,
                saldoSesudah,
                `Pembatalan setoran ${transaksi.nomor_transaksi}`
            ]
        );

        // Mengambil voucher yang digunakan pada transaksi.
        const voucherResult = await client.query(
            `SELECT
                pv.voucher_nasabah_id,
                pv.bonus_dibayar,
                vn.voucher_id
             FROM penggunaan_voucher pv
             JOIN voucher_nasabah vn
                ON pv.voucher_nasabah_id = vn.id_voucher_nasabah
             WHERE pv.transaksi_id = $1
             FOR UPDATE OF vn`,
            [id]
        );

        if (voucherResult.rows.length > 0) {
            const penggunaan = voucherResult.rows[0];

            // Voucher yang digunakan dikembalikan sesuai masa berlakunya.
            await client.query(
                `UPDATE voucher_nasabah
                 SET status = CASE
                    WHEN tanggal_kedaluwarsa < CURRENT_DATE
                        THEN 'kedaluwarsa'::status_voucher_nasabah
                    ELSE 'aktif'::status_voucher_nasabah
                 END
                 WHERE id_voucher_nasabah = $1`,
                [penggunaan.voucher_nasabah_id]
            );

            // Mengembalikan anggaran bonus voucher.
            await client.query(
                `UPDATE voucher
                 SET total_bonus_terpakai = GREATEST(
                    0,
                    COALESCE(total_bonus_terpakai, 0) - $1
                 )
                 WHERE id_voucher = $2`,
                [
                    penggunaan.bonus_dibayar,
                    penggunaan.voucher_id
                ]
            );
        }

        // Voucher yang diterbitkan oleh transaksi yang dibatalkan
        // tidak lagi dapat digunakan. Voucher kedaluwarsa tetap kedaluwarsa.
        await client.query(
            `UPDATE voucher_nasabah
             SET status = CASE
                WHEN tanggal_kedaluwarsa < CURRENT_DATE
                    THEN 'kedaluwarsa'::status_voucher_nasabah
                ELSE 'dibatalkan'::status_voucher_nasabah
             END
             WHERE transaksi_pencapaian_id = $1
               AND status = 'aktif'`,
            [id]
        );

        // Mengubah status transaksi.
        const result = await client.query(
            `UPDATE transaksi
             SET
                status = 'ditolak',
                catatan = $1,
                diperiksa_oleh = $2,
                updated_at = NOW()
             WHERE id_transaksi = $3
             RETURNING *`,
            [
                catatan || "Transaksi dibatalkan.",
                userId,
                id
            ]
        );

        // Mencatat riwayat pembatalan.
        await client.query(
            `INSERT INTO riwayat_status_transaksi (
                transaksi_id,
                status_sebelumnya,
                status_baru,
                diubah_oleh,
                catatan
             )
             VALUES ($1, $2, 'ditolak', $3, $4)`,
            [
                id,
                transaksi.status,
                userId,
                catatan || "Transaksi dibatalkan."
            ]
        );

        await client.query("COMMIT");

        return {
            ...result.rows[0],
            saldo_sebelum_pembatalan: saldoSebelum,
            saldo_sesudah_pembatalan: saldoSesudah
        };
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

module.exports = {
    getAllTransaksi,
    getTransaksiById,
    createTransaksi,
    updateTransaksi,
    cancelTransaksi
};