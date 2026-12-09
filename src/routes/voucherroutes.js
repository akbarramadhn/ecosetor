const express = require("express");
const router = express.Router();

const {
    getAllVoucher,
    getVoucherById,
    createVoucher,
    updateVoucher,
    deleteVoucher,
    getKatalogVoucher,
    getVoucherSaya,
    klaimVoucher
} = require("../controllers/vouchercontroller");

const authMiddleware = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");

router.use(authMiddleware);

// Endpoint khusus nasabah
router.get(
    "/katalog",
    authorizeRole("nasabah"),
    getKatalogVoucher
);

router.get(
    "/saya",
    authorizeRole("nasabah"),
    getVoucherSaya
);

router.post(
    "/:id/klaim",
    authorizeRole("nasabah"),
    klaimVoucher
);

// Melihat data voucher
router.get(
    "/",
    authorizeRole("admin_pusat", "pengurus"),
    getAllVoucher
);

router.get(
    "/:id",
    authorizeRole("admin_pusat", "pengurus"),
    getVoucherById
);

// Pengelolaan voucher oleh admin pusat
router.post(
    "/",
    authorizeRole("admin_pusat"),
    createVoucher
);

router.put(
    "/:id",
    authorizeRole("admin_pusat"),
    updateVoucher
);

router.delete(
    "/:id",
    authorizeRole("admin_pusat"),
    deleteVoucher
);

module.exports = router;