const express = require("express");
const router = express.Router();

const {
  getPengurus,
  getPengurusById,
  createPengurus,
  updatePengurus,
  deletePengurus
} = require("../controllers/penguruscontroller");

const authenticateToken = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");

// GET seluruh data pengurus
router.get(
  "/",
  authenticateToken,
  authorizeRole("admin_pusat"),
  getPengurus
);

// GET detail pengurus berdasarkan ID
router.get(
  "/:id",
  authenticateToken,
  authorizeRole("admin_pusat"),
  getPengurusById
);

// POST menambahkan pengurus
router.post(
  "/",
  authenticateToken,
  authorizeRole("admin_pusat"),
  createPengurus
);

// PUT memperbarui data pengurus
router.put(
  "/:id",
  authenticateToken,
  authorizeRole("admin_pusat"),
  updatePengurus
);

// DELETE menonaktifkan pengurus
router.delete(
  "/:id",
  authenticateToken,
  authorizeRole("admin_pusat"),
  deletePengurus
);

module.exports = router;