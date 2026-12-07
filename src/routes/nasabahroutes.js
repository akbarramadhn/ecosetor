const express = require("express");
const router = express.Router();

const {
    getNasabah,
    getNasabahById,
    createNasabah,
    updateNasabah,
    deleteNasabah
} = require("../controllers/nasabahcontroller");

const authenticateToken = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/roleMiddleware");

// GET seluruh data nasabah
router.get(
    "/",
    authenticateToken,
    authorizeRole("pengurus"),
    getNasabah
);

// GET detail nasabah berdasarkan ID
router.get(
    "/:id",
    authenticateToken,
    authorizeRole("pengurus"),
    getNasabahById
);

// POST pendaftaran nasabah
router.post(
    "/",
    authenticateToken,
    authorizeRole("pengurus"),
    createNasabah
);

// PUT memperbarui data nasabah
router.put(
    "/:id",
    authenticateToken,
    authorizeRole("pengurus"),
    updateNasabah
);

// DELETE menonaktifkan akun nasabah
router.delete(
    "/:id",
    authenticateToken,
    authorizeRole("pengurus"),
    deleteNasabah
);

module.exports = router;