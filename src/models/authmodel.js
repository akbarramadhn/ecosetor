const pool = require("../config/db");
const bcrypt = require("bcryptjs");

const getUserByUsername = async (username) => {
    return await pool.query(
        `SELECT
            id_user,
            nama_lengkap,
            username,
            password_hash,
            role,
            status,
            wajib_ganti_password,
            cabang_id
        FROM users
        WHERE username = $1`,
        [username]
    );
};

const updateLastLogin = async (userId) => {
    return await pool.query(
        `UPDATE users
         SET terakhir_login = NOW(),
             updated_at = NOW()
         WHERE id_user = $1`,
        [userId]
    );
};

const changePassword = async (userId, passwordLama, passwordBaru) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const userResult = await client.query(
            `SELECT password_hash
             FROM users
             WHERE id_user = $1
             FOR UPDATE`,
            [userId]
        );

        if (userResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return { status: "user_tidak_ditemukan" };
        }

        const passwordValid = await bcrypt.compare(
            passwordLama,
            userResult.rows[0].password_hash
        );

        if (!passwordValid) {
            await client.query("ROLLBACK");
            return { status: "password_salah" };
        }

        const passwordSama = await bcrypt.compare(
            passwordBaru,
            userResult.rows[0].password_hash
        );

        if (passwordSama) {
            await client.query("ROLLBACK");
            return { status: "password_sama" };
        }

        const passwordHash = await bcrypt.hash(passwordBaru, 12);

        await client.query(
            `UPDATE users
             SET password_hash = $1,
                 wajib_ganti_password = FALSE,
                 updated_at = NOW()
             WHERE id_user = $2`,
            [passwordHash, userId]
        );

        await client.query("COMMIT");

        return { status: "berhasil" };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

module.exports = {
    getUserByUsername,
    updateLastLogin,
    changePassword
};