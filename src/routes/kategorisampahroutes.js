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
router.use(authorizeRole("admin_pusat"));

router.get("/", getAllKategori);
router.get("/:id", getKategoriById);
router.post("/", createKategori);
router.put("/:id", updateKategori);
router.delete("/:id", deleteKategori);

module.exports = router;