const express = require("express");
const router = express.Router();

const {
    getAllTransaksi,
    getTransaksiById,
    createTransaksi,
    updateTransaksi,
    deleteTransaksi
} = require("../controllers/transaksicontroller");

const authMiddleware = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/roleMiddleware");

router.use(authMiddleware);

// Melihat transaksi
router.get(
    "/",
    authorizeRole("admin_pusat", "pengurus"),
    getAllTransaksi
);

router.get(
    "/:id",
    authorizeRole("admin_pusat", "pengurus"),
    getTransaksiById
);

// Pengelolaan setoran oleh pengurus
router.post(
    "/",
    authorizeRole("pengurus"),
    createTransaksi
);

router.put(
    "/:id",
    authorizeRole("pengurus"),
    updateTransaksi
);

router.delete(
    "/:id",
    authorizeRole("pengurus"),
    deleteTransaksi
);

module.exports = router;