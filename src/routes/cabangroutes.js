const express = require("express");
const router = express.Router();

const {
    getAllCabang,
    getCabangById,
    createCabang,
    updateCabang,
    deleteCabang
} = require("../controllers/cabangcontroller");

const authMiddleware = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");


// GET seluruh cabang
router.get("/", getAllCabang);

// GET cabang berdasarkan ID
router.get("/:id", getCabangById);

// Middleware autentikasi dan otorisasi
router.use(authMiddleware);
router.use(authorizeRole("admin_pusat"));

// POST menambahkan cabang
router.post("/", createCabang);

// PUT memperbarui cabang
router.put("/:id", updateCabang);

// DELETE menonaktifkan cabang
router.delete("/:id", deleteCabang);

module.exports = router;