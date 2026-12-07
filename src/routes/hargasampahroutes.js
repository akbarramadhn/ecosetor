const express = require("express");
const router = express.Router();

const {
    getAllHarga,
    getHargaById,
    createHarga,
    updateHarga,
    deleteHarga
} = require("../controllers/hargasampahcontroller");

const authMiddleware = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/roleMiddleware");

router.use(authMiddleware);
router.use(authorizeRole("admin_pusat"));

router.get("/", getAllHarga);
router.get("/:id", getHargaById);
router.post("/", createHarga);
router.put("/:id", updateHarga);
router.delete("/:id", deleteHarga);

module.exports = router;