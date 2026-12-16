const express = require("express");
const router = express.Router();

const {
    getAllHarga,
    getHargaById,
    createHarga,
    updateHarga,
    deleteHarga
} = require("../controllers/hargasampahcontroller");

const authMiddleware = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");

router.use(authMiddleware);

router.get("/", authorizeRole("admin_pusat", "pengurus", "nasabah"), getAllHarga);
router.get("/:id", authorizeRole("admin_pusat", "pengurus", "nasabah"), getHargaById);

router.post("/", authorizeRole("admin_pusat"), createHarga);
router.put("/:id", authorizeRole("admin_pusat"), updateHarga);
router.delete("/:id", authorizeRole("admin_pusat"), deleteHarga);

module.exports = router;