const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");

const {
  uploadBukti,
  validasiBukti,
} = require("../middleware/uploadbuktipencairan");

const controller = require("../controllers/pencairancontroller");

router.use(authenticateToken);

// Pengajuan dan riwayat pencairan milik nasabah.
router.post("/", authorizeRole("nasabah"), controller.buatPencairan);
router.get("/", authorizeRole("nasabah"), controller.daftar("pencairan"));

// Endpoint khusus pengurus.
router.get("/pengurus", authorizeRole("pengurus"), controller.daftar("pencairan"));
router.get("/pengurus/:id", authorizeRole("pengurus"), controller.daftar("pencairan"));
router.put("/:id/teruskan", authorizeRole("pengurus"), controller.teruskanPencairan);
router.put("/:id/tolak", authorizeRole("pengurus"), controller.tolakPencairan);

// Endpoint khusus admin pusat.
router.get("/admin", authorizeRole("admin_pusat"), controller.daftar("pencairan"));
router.get("/admin/:id", authorizeRole("admin_pusat"), controller.daftar("pencairan"));
router.put("/:id/setujui", authorizeRole("admin_pusat"), controller.setujuiPencairan);

router.post(
  "/:id/bukti",
  authorizeRole("admin_pusat"),
  uploadBukti.single("bukti"),
  validasiBukti,
  controller.uploadBukti
);

router.put("/:id/berhasil", authorizeRole("admin_pusat"), controller.berhasilPencairan);
router.put("/:id/gagal", authorizeRole("admin_pusat"), controller.gagalPencairan);

// Detail pencairan nasabah diletakkan paling akhir.
router.get("/:id", authorizeRole("nasabah"), controller.daftar("pencairan"));

module.exports = router;