const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");
const saldoController = require("../controllers/saldocontroller");

router.use(authenticateToken, authorizeRole("nasabah"));
router.get("/", saldoController.getSaldo);
router.get("/riwayat", saldoController.getRiwayatSaldo);
router.get("/riwayat/:id", saldoController.getDetailMutasi);

module.exports = router;