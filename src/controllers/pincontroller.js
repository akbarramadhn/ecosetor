const pinModel = require("../models/pinmodel");

const validPin = (pin) => typeof pin === "string" && /^\d{6}$/.test(pin);

const buatPin = async (req, res) => {
    try {
        const { pin, konfirmasi_pin } = req.body;
        if (!validPin(pin) || !validPin(konfirmasi_pin)) {
            return res.status(400).json({ success: false, message: "PIN dan konfirmasi harus terdiri dari enam digit angka." });
        }
        if (pin !== konfirmasi_pin) return res.status(400).json({ success: false, message: "Konfirmasi PIN tidak cocok." });
        const berhasil = await pinModel.buatPin(req.user.id_user, pin);
        if (!berhasil) return res.status(409).json({ success: false, message: "PIN sudah pernah dibuat. Gunakan endpoint ubah PIN." });
        return res.status(201).json({ success: true, message: "PIN transaksi berhasil dibuat." });
    } catch (error) {
        console.error("Buat PIN Error:", error);
        return res.status(500).json({ success: false, message: "Gagal membuat PIN transaksi." });
    }
};

const ubahPin = async (req, res) => {
    try {
        const { pin_lama, pin_baru, konfirmasi_pin } = req.body;
        if (!validPin(pin_lama) || !validPin(pin_baru) || !validPin(konfirmasi_pin)) {
            return res.status(400).json({ success: false, message: "Semua PIN harus terdiri dari enam digit angka." });
        }
        if (pin_baru !== konfirmasi_pin) return res.status(400).json({ success: false, message: "Konfirmasi PIN baru tidak cocok." });
        if (pin_lama === pin_baru) return res.status(400).json({ success: false, message: "PIN baru harus berbeda dari PIN lama." });
        const result = await pinModel.ubahPin(req.user.id_user, pin_lama, pin_baru);
        if (result.status === "belum_ada") return res.status(404).json({ success: false, message: "PIN transaksi belum dibuat." });
        if (result.status === "pin_salah") return res.status(401).json({ success: false, message: "PIN lama tidak sesuai." });
        return res.status(200).json({ success: true, message: "PIN transaksi berhasil diubah." });
    } catch (error) {
        console.error("Ubah PIN Error:", error);
        return res.status(500).json({ success: false, message: "Gagal mengubah PIN transaksi." });
    }
};

module.exports = { buatPin, ubahPin };