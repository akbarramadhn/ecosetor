const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// Import routes lama.
const authRoutes = require("./routes/authroutes");
const activationRoutes = require("./routes/activationroutes");
const nasabahRoutes = require("./routes/nasabahroutes");
const pengurusRoutes = require("./routes/pengurusroutes");
const cabangRoutes = require("./routes/cabangroutes");
const kategoriSampahRoutes = require("./routes/kategorisampahroutes");
const jenisSampahRoutes = require("./routes/jenissampahroutes");
const hargaSampahRoutes = require("./routes/hargasampahroutes");
const syaratSampahRoutes = require("./routes/syaratsampahroutes");
const rekeningRoutes = require("./routes/rekeningroutes");
const verifikasiRekeningRoutes = require("./routes/verifikasirekeningroutes");
const transaksiRoutes = require("./routes/transaksiroutes");
const voucherRoutes = require("./routes/voucherroutes");

// Import routes Tahap 12.
const saldoRoutes = require("./routes/saldoroutes");
const pinRoutes = require("./routes/pinroutes");
const pencairanRoutes = require("./routes/pencairanroutes");
const tarikTunaiRoutes = require("./routes/tariktunairoutes");

// Route utama.
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "EcoSetor API is running!"
    });
});

// API Authentication dan Aktivasi.
app.use("/api/auth", authRoutes);
app.use("/api/auth", activationRoutes);

// API Nasabah dan Pengurus.
app.use("/api/nasabah", nasabahRoutes);
app.use("/api/pengurus", pengurusRoutes);

// API Cabang.
app.use("/api/cabang", cabangRoutes);

// API Kategori dan Jenis Sampah.
app.use("/api/kategori-sampah", kategoriSampahRoutes);
app.use("/api/jenis-sampah", jenisSampahRoutes);

// API Harga dan Syarat Sampah.
app.use("/api/harga-sampah", hargaSampahRoutes);
app.use("/api/syarat-sampah", syaratSampahRoutes);

// API Rekening dan Verifikasi Rekening.
app.use("/api/rekening", rekeningRoutes);
app.use("/api/verifikasi-rekening", verifikasiRekeningRoutes);

// API Transaksi Setoran.
app.use("/api/transaksi", transaksiRoutes);

// API Voucher.
app.use("/api/voucher", voucherRoutes);

// API Saldo dan PIN.
app.use("/api/saldo", saldoRoutes);
app.use("/api/pin", pinRoutes);

// API Pencairan dan Tarik Tunai.
app.use("/api/pencairan", pencairanRoutes);
app.use("/api/tarik-tunai", tarikTunaiRoutes);

// Penanganan endpoint yang tidak ditemukan.
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Endpoint tidak ditemukan"
    });
});

// Penanganan error upload.
app.use((error, req, res, next) => {
    if (error && error.name === "MulterError") {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    if (error && error.message === "Format file harus JPG, PNG, atau PDF.") {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    console.error("Server Error:", error);

    return res.status(500).json({
        success: false,
        message: "Terjadi kesalahan pada server."
    });
});

module.exports = app;