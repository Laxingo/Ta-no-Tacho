const Review = require("../models/review");

const {
    HttpError,
    recipeId,
    reviewId,
    validateReviewCreate,
    validateReviewUpdate
} = require("./reviewValidation");

const RECIPES_SERVICE_URL =
    process.env.RECIPES_SERVICE_URL || "http://localhost:3002";

async function listReviews(recipeIdQuery) {
    const where = {};

    if (recipeIdQuery !== undefined) {
        where.recipeId = recipeId(recipeIdQuery);
    }

    const items = await Review.findAll({ where });

    const count = items.length;

    const averageRating = count
        ? Number(
            (items.reduce((sum, r) => sum + r.rating, 0) / count).toFixed(2)
        )
        : null;

    return { count, averageRating, items };
}

async function getReviewById(rawId) {
    const id = reviewId(rawId);
    const review = await Review.findById(id);

    if (!review) {
        throw new HttpError(404, "Avaliação não encontrada.");
    }

    return review;
}

async function verifyRecipeExists(targetRecipeId) {
    let response;

    try {
        response = await fetch(
            `${RECIPES_SERVICE_URL}/recipes/${targetRecipeId}`,
            { signal: AbortSignal.timeout(5000) }
        );
    } catch {
        throw new HttpError(
            503,
            "Serviço de receitas indisponível."
        );
    }

    if (response.status === 404) {
        throw new HttpError(404, "Receita não encontrada.");
    }

    if (!response.ok) {
        throw new HttpError(
            503,
            "Serviço de receitas indisponível."
        );
    }
}

async function createReview(userId, body) {
    const data = validateReviewCreate(body);

    await verifyRecipeExists(data.recipeId);

    return Review.create({
        userId,
        ...data
    });
}

async function updateReview(rawId, userId, body) {
    const id = reviewId(rawId);
    const changes = validateReviewUpdate(body);

    const review = await Review.findById(id);

    if (!review) {
        throw new HttpError(404, "Avaliação não encontrada.");
    }

    if (review.userId !== userId) {
        throw new HttpError(
            403,
            "Não tens permissão para editar esta avaliação."
        );
    }

    return Review.updateById(id, changes);
}

async function deleteReview(rawId, userId) {
    const id = reviewId(rawId);
    const review = await Review.findById(id);

    if (!review) {
        throw new HttpError(404, "Avaliação não encontrada.");
    }

    if (review.userId !== userId) {
        throw new HttpError(
            403,
            "Não tens permissão para apagar esta avaliação."
        );
    }

    await Review.deleteById(id);
}

module.exports = {
    listReviews,
    getReviewById,
    createReview,
    updateReview,
    deleteReview
};
