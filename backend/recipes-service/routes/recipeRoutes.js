const router = require("express").Router();
const controller = require("../controllers/recipeController");
const auth = require("../middlewares/authMiddleware");

router.get("/", controller.list);
router.get("/:id", controller.get);
router.post("/", auth, controller.create);
router.patch("/:id", auth, controller.update);
router.delete("/:id", auth, controller.remove);

module.exports = router;
