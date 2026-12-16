const express = require("express");
const router = express.Router();

const {
    getAllSyarat,
    getSyaratById,
    createSyarat,
    updateSyarat,
    deleteSyarat
} = require("../controllers/syaratsampahcontroller");

const authMiddleware = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");

router.use(authMiddleware);

router.get("/", authorizeRole("admin_pusat", "pengurus", "nasabah"), getAllSyarat);
router.get("/:id", authorizeRole("admin_pusat", "pengurus", "nasabah"), getSyaratById);

router.post("/", authorizeRole("admin_pusat"), createSyarat);
router.put("/:id", authorizeRole("admin_pusat"), updateSyarat);
router.delete("/:id", authorizeRole("admin_pusat"), deleteSyarat);

module.exports = router;