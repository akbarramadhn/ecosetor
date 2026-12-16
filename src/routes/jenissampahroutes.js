const express = require("express");
const router = express.Router();

const {
    getAllJenisSampah,
    getJenisSampahById,
    createJenisSampah,
    updateJenisSampah,
    deleteJenisSampah
} = require("../controllers/jenissampahcontroller");

const authMiddleware = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");

router.use(authMiddleware);

router.get("/", authorizeRole("admin_pusat", "pengurus", "nasabah"), getAllJenisSampah);
router.get("/:id", authorizeRole("admin_pusat", "pengurus", "nasabah"), getJenisSampahById);

router.post("/", authorizeRole("admin_pusat"), createJenisSampah);
router.put("/:id", authorizeRole("admin_pusat"), updateJenisSampah);
router.delete("/:id", authorizeRole("admin_pusat"), deleteJenisSampah);

module.exports = router;