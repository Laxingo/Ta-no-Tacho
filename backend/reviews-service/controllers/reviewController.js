const reviewService = require("../services/reviewService");

async function list(req, res, next) {
    try {
        const result = await reviewService.listReviews(req.query.recipeId);
        return res.status(200).json(result);
    } catch (error) {
        return next(error);
    }
}

async function getById(req, res, next) {
    try {
        const review = await reviewService.getReviewById(req.params.id);
        return res.status(200).json(review);
    } catch (error) {
        return next(error);
    }
}

async function create(req, res, next) {
    try {
        const review = await reviewService.createReview(req.userId, req.body);
        return res.status(201).json(review);
    } catch (error) {
        return next(error);
    }
}

async function update(req, res, next) {
    try {
        const review = await reviewService.updateReview(
            req.params.id,
            req.userId,
            req.body
        );
        return res.status(200).json(review);
    } catch (error) {
        return next(error);
    }
}

async function remove(req, res, next) {
    try {
        await reviewService.deleteReview(req.params.id, req.userId);
        return res.status(204).send();
    } catch (error) {
        return next(error);
    }
}

module.exports = { list, getById, create, update, remove };
