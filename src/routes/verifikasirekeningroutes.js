const express = require("express");
const router = express.Router();

const {
    getAllVerifikasi,
    getVerifikasiById,
    createVerifikasi,
    resetVerifikasi,
    deleteVerifikasi
} = require("../controllers/verifikasirekeningcontroller");

const authenticateToken = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");

router.use(authenticateToken);

router.get(
    "/",
    authorizeRole("pengurus"),
    getAllVerifikasi
);

router.get(
    "/:id",
    authorizeRole("pengurus"),
    getVerifikasiById
);

router.post(
    "/",
    authorizeRole("pengurus"),
    createVerifikasi
);

router.put(
    "/:id",
    authorizeRole("pengurus"),
    resetVerifikasi
);

router.delete(
    "/:id",
    authorizeRole("pengurus"),
    deleteVerifikasi
);

module.exports = router;