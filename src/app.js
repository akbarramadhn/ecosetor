const express = require("express");
const cors = require("cors");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Import Routes
const authRoutes = require("./routes/authroutes");
const activationRoutes = require("./routes/activationRoutes");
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

// Route utama
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "EcoSetor API is running!"
    });
});

// API Authentication dan Aktivasi
app.use("/api/auth", authRoutes);
app.use("/api/auth", activationRoutes);

// API Nasabah dan Pengurus
app.use("/api/nasabah", nasabahRoutes);
app.use("/api/pengurus", pengurusRoutes);

// API Cabang
app.use("/api/cabang", cabangRoutes);

// API Kategori dan Jenis Sampah
app.use("/api/kategori-sampah", kategoriSampahRoutes);
app.use("/api/jenis-sampah", jenisSampahRoutes);

// API Harga dan Syarat Sampah
app.use("/api/harga-sampah", hargaSampahRoutes);
app.use("/api/syarat-sampah", syaratSampahRoutes);

// API Rekening dan Verifikasi Rekening
app.use("/api/rekening", rekeningRoutes);
app.use("/api/verifikasi-rekening", verifikasiRekeningRoutes);

// API Transaksi Setoran
app.use("/api/transaksi", transaksiRoutes);

// Penanganan endpoint yang tidak ditemukan
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Endpoint tidak ditemukan"
    });
});

module.exports = app;