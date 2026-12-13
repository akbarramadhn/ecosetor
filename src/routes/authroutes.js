const express = require("express");
const router = express.Router();

const {
    login,
    changePassword
} = require("../controllers/authcontroller");

const authenticateToken = require("../middleware/authmiddleware");

router.post("/login", login);

router.put(
    "/change-password",
    authenticateToken,
    changePassword
);

module.exports = router;