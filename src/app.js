const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// Import routes yang sudah digunakan oleh backend.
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

// Import routes Tahap 12.
const saldoRoutes = require("./routes/saldoroutes");
const pinRoutes = require("./routes/pinroutes");
const pencairanRoutes = require("./routes/pencairanroutes");
const tarikTunaiRoutes = require("./routes/tariktunairoutes");

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "EcoSetor API is running!"
    });
});

app.use("/api/auth", authRoutes);
app.use("/api/auth", activationRoutes);
app.use("/api/nasabah", nasabahRoutes);
app.use("/api/pengurus", pengurusRoutes);
app.use("/api/cabang", cabangRoutes);
app.use("/api/kategori-sampah", kategoriSampahRoutes);
app.use("/api/jenis-sampah", jenisSampahRoutes);
app.use("/api/harga-sampah", hargaSampahRoutes);
app.use("/api/syarat-sampah", syaratSampahRoutes);
app.use("/api/rekening", rekeningRoutes);
app.use("/api/verifikasi-rekening", verifikasiRekeningRoutes);
app.use("/api/transaksi", transaksiRoutes);

// API Saldo, PIN, Pencairan, dan Tarik Tunai.
app.use("/api/saldo", saldoRoutes);
app.use("/api/pin", pinRoutes);
app.use("/api/pencairan", pencairanRoutes);
app.use("/api/tarik-tunai", tarikTunaiRoutes);

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Endpoint tidak ditemukan"
    });
});

// Penanganan error upload Multer.
app.use((error, req, res, next) => {
    if (error && error.name === "MulterError") {
        return res.status(400).json({ success: false, message: error.message });
    }
    if (error && error.message === "Format file harus JPG, PNG, atau PDF.") {
        return res.status(400).json({ success: false, message: error.message });
    }
    return next(error);
});

module.exports = app;