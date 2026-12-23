const reviewService = require("../services/reviewService");

async function list(req, res) {
    return res.json(await reviewService.listByRecipe(req.params.recipeId));
}

async function summary(req, res) {
    return res.json(await reviewService.getSummary(req.params.recipeId));
}

async function create(req, res) {
    const review = await reviewService.create(req.params.recipeId, req.userId, req.body);
    return res.status(201).json(review);
}

async function update(req, res) {
    const review = await reviewService.update(req.params.id, req.userId, req.body);
    return res.json(review);
}

async function remove(req, res) {
    await reviewService.remove(req.params.id, req.userId);
    return res.sendStatus(204);
}

module.exports = { list, summary, create, update, remove };
