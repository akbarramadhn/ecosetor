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
const authorizeRole = require("../middleware/roleMiddleware");

router.use(authMiddleware);
router.use(authorizeRole("admin_pusat"));

router.get("/", getAllSyarat);
router.get("/:id", getSyaratById);
router.post("/", createSyarat);
router.put("/:id", updateSyarat);
router.delete("/:id", deleteSyarat);

module.exports = router;