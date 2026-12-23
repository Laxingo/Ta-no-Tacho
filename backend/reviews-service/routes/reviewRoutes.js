const router = require("express").Router();
const controller = require("../controllers/reviewController");
const auth = require("../middlewares/authMiddleware");

router.get("/recipes/:recipeId/reviews", controller.list);
router.get("/recipes/:recipeId/reviews/summary", controller.summary);
router.post("/recipes/:recipeId/reviews", auth, controller.create);
router.patch("/reviews/:id", auth, controller.update);
router.delete("/reviews/:id", auth, controller.remove);

module.exports = router;
