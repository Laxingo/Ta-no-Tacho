const express = require("express");
const userController = require("../controllers/userController");
const authMiddleware = require("../middlewares/authMiddleware");

const router = express.Router();

router.get("/me", authMiddleware, userController.getProfile);
router.patch("/me", authMiddleware, userController.updateProfile);
router.delete("/me", authMiddleware, userController.deleteProfile);

module.exports = router;