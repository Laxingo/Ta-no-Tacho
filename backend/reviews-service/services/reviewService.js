const { col, fn } = require("sequelize");
const Review = require("../models/review");
const {
    HttpError,
    recipeId,
    reviewId,
    userId,
    validateReviewInput,
    validateReviewUpdate
} = require("./reviewValidation");

async function listByRecipe(id) {
    return Review.findAll({
        where: { recipeId: recipeId(id) },
        order: [
            ["createdAt", "DESC"],
            ["id", "DESC"]
        ]
    });
}

async function getSummary(id) {
    const idValue = recipeId(id);
    const result = await Review.findOne({
        attributes: [
            [fn("AVG", col("rating")), "averageRating"],
            [fn("COUNT", col("id")), "reviewCount"]
        ],
        where: { recipeId: idValue },
        raw: true
    });

    const reviewCount = Number(result?.reviewCount || 0);
    const average = result?.averageRating == null ? null : Number(result.averageRating);
    return {
        recipeId: idValue,
        averageRating: average === null ? null : Number(average.toFixed(2)),
        reviewCount
    };
}

async function create(id, authorId, input) {
    return Review.create({
        ...validateReviewInput(input),
        recipeId: recipeId(id),
        userId: userId(authorId)
    });
}

async function getOwnedReview(id, authorId) {
    const review = await Review.findByPk(reviewId(id));
    if (!review) throw new HttpError(404, "Avaliação não encontrada.");
    if (review.userId !== userId(authorId)) {
        throw new HttpError(403, "Só o autor pode alterar ou remover esta avaliação.");
    }
    return review;
}

async function update(id, authorId, input) {
    const changes = validateReviewUpdate(input);
    const review = await getOwnedReview(id, authorId);
    return review.update(changes);
}

async function remove(id, authorId) {
    const review = await getOwnedReview(id, authorId);
    await review.destroy();
}

module.exports = { listByRecipe, getSummary, create, update, remove };
