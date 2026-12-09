const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authmiddleware");
const authorizeRole = require("../middleware/rolemiddleware");
const pinController = require("../controllers/pincontroller");

router.use(authenticateToken, authorizeRole("nasabah"));
router.post("/", pinController.buatPin);
router.put("/", pinController.ubahPin);

module.exports = router;