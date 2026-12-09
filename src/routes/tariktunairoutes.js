const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/roleMiddleware");
const controller = require("../controllers/pencairancontroller");

router.use(authenticateToken);
router.post("/", authorizeRole("nasabah"), controller.buatTarikTunai);
router.get("/", authorizeRole("nasabah"), controller.daftar("tarik_tunai"));
router.get("/admin", authorizeRole("admin_pusat"), controller.daftar("tarik_tunai"));
router.get("/admin/:id", authorizeRole("admin_pusat"), controller.daftar("tarik_tunai"));
router.put("/:id/proses", authorizeRole("pengurus"), controller.prosesTarikTunai);
router.put("/:id/verifikasi", authorizeRole("admin_pusat"), controller.verifikasiTarikTunaiAdmin);
router.get("/:id", authorizeRole("nasabah"), controller.daftar("tarik_tunai"));

module.exports = router;