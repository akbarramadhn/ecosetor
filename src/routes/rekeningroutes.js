const express = require("express");
const router = express.Router();

const {
    getAllRekening,
    getRekeningById,
    createRekening,
    updateRekening,
    deleteRekening
} = require("../controllers/rekeningcontroller");

const authenticateToken = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");

router.use(authenticateToken);

router.get(
    "/",
    authorizeRole("nasabah", "pengurus", "admin_pusat"),
    getAllRekening
);

router.get(
    "/:id",
    authorizeRole("nasabah", "pengurus", "admin_pusat"),
    getRekeningById
);

router.post(
    "/",
    authorizeRole("nasabah"),
    createRekening
);

router.put(
    "/:id",
    authorizeRole("nasabah"),
    updateRekening
);

router.delete(
    "/:id",
    authorizeRole("nasabah"),
    deleteRekening
);

module.exports = router;