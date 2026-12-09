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
router.use(authorizeRole("admin_pusat"));

router.get("/", getAllJenisSampah);
router.get("/:id", getJenisSampahById);
router.post("/", createJenisSampah);
router.put("/:id", updateJenisSampah);
router.delete("/:id", deleteJenisSampah);

module.exports = router;