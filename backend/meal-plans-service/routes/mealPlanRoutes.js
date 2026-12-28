const express = require("express");
const authMiddleware = require("../middlewares/authMiddleware");
const mealPlanController = require("../controllers/mealPlanController");

const router = express.Router();

router.use(authMiddleware);

router.get("/", mealPlanController.list);
router.get("/:id", mealPlanController.getById);
router.post("/", mealPlanController.create);
router.put("/:id", mealPlanController.update);
router.delete("/:id", mealPlanController.remove);

router.post("/:id/items", mealPlanController.addItem);
router.put("/:id/items/:itemId", mealPlanController.updateItem);
router.delete("/:id/items/:itemId", mealPlanController.removeItem);
router.get("/:id/shopping-list", mealPlanController.getShoppingList);

module.exports = router;
