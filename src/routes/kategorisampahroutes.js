const express = require("express");
const router = express.Router();

const {
    getAllKategori,
    getKategoriById,
    createKategori,
    updateKategori,
    deleteKategori
} = require("../controllers/kategorisampahcontroller");

const authMiddleware = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");

router.use(authMiddleware);

router.get("/", authorizeRole("admin_pusat", "pengurus", "nasabah"), getAllKategori);
router.get("/:id", authorizeRole("admin_pusat", "pengurus", "nasabah"), getKategoriById);

router.post("/", authorizeRole("admin_pusat"), createKategori);
router.put("/:id", authorizeRole("admin_pusat"), updateKategori);
router.delete("/:id", authorizeRole("admin_pusat"), deleteKategori);

module.exports = router;