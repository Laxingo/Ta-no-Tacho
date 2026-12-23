const express = require("express");
const authMiddleware = require("../middlewares/authMiddleware");
const reviewController = require("../controllers/reviewController");

const router = express.Router();

router.get("/", reviewController.list);
router.get("/:id", reviewController.getById);
router.post("/", authMiddleware, reviewController.create);
router.put("/:id", authMiddleware, reviewController.update);
router.delete("/:id", authMiddleware, reviewController.remove);

module.exports = router;
