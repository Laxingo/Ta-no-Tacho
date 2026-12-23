const reviewService = require("../services/reviewService");

async function list(req, res) {
    return res.json(await reviewService.listReviews(req.query.recipeId));
}

async function getById(req, res) {
    return res.json(await reviewService.getReviewById(req.params.id));
}

async function create(req, res) {
    const review = await reviewService.createReview(req.userId, req.body);
    return res.status(201).json(review);
}

async function update(req, res) {
    const review = await reviewService.updateReview(req.params.id, req.userId, req.body);
    return res.json(review);
}

async function remove(req, res) {
    await reviewService.deleteReview(req.params.id, req.userId);
    return res.sendStatus(204);
}

module.exports = { list, getById, create, update, remove };
