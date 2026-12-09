const pool = require("../config/db");
const bcrypt = require("bcryptjs");

const buatPin = async (userId, pin) => {
    const pinHash = await bcrypt.hash(pin, 12);
    const result = await pool.query(
        `UPDATE users SET pin_hash = $1, updated_at = NOW()
         WHERE id_user = $2 AND pin_hash IS NULL
         RETURNING id_user`,
        [pinHash, userId]
    );
    return result.rowCount > 0;
};

const ubahPin = async (userId, pinLama, pinBaru) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const userResult = await client.query(
            "SELECT pin_hash FROM users WHERE id_user = $1 FOR UPDATE",
            [userId]
        );
        if (!userResult.rows[0]?.pin_hash) {
            await client.query("ROLLBACK");
            return { status: "belum_ada" };
        }
        const valid = await bcrypt.compare(pinLama, userResult.rows[0].pin_hash);
        if (!valid) {
            await client.query("ROLLBACK");
            return { status: "pin_salah" };
        }
        const hashBaru = await bcrypt.hash(pinBaru, 12);
        await client.query(
            "UPDATE users SET pin_hash = $1, updated_at = NOW() WHERE id_user = $2",
            [hashBaru, userId]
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

module.exports = { buatPin, ubahPin };