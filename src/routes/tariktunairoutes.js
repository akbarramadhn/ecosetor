const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");
const controller = require("../controllers/pencairancontroller");

router.use(authenticateToken);

// Pengajuan dan riwayat tarik tunai milik nasabah.
router.post("/", authorizeRole("nasabah"), controller.buatTarikTunai);
router.get("/", authorizeRole("nasabah"), controller.daftar("tarik_tunai"));

// Endpoint khusus pengurus.
router.get("/pengurus", authorizeRole("pengurus"), controller.daftar("tarik_tunai"));
router.get("/pengurus/:id", authorizeRole("pengurus"), controller.daftar("tarik_tunai"));

// Endpoint khusus admin pusat.
router.get("/admin", authorizeRole("admin_pusat"), controller.daftar("tarik_tunai"));
router.get("/admin/:id", authorizeRole("admin_pusat"), controller.daftar("tarik_tunai"));

// Konfirmasi penyerahan uang oleh pengurus.
router.put("/:id/proses", authorizeRole("pengurus"), controller.prosesTarikTunai);

// Verifikasi administratif oleh admin pusat.
router.put("/:id/verifikasi", authorizeRole("admin_pusat"), controller.verifikasiTarikTunaiAdmin);

// Detail tarik tunai milik nasabah.
router.get("/:id", authorizeRole("nasabah"), controller.daftar("tarik_tunai"));

module.exports = router;