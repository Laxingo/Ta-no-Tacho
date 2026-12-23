const Review = require("../models/review");

function createHttpError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function parsePositiveInt(value, fieldName) {
    const validType =
        (typeof value === "number" && Number.isSafeInteger(value)) ||
        (typeof value === "string" && /^[1-9]\d*$/.test(value.trim()));

    if (!validType) {
        throw createHttpError(400, `${fieldName} deve ser um inteiro positivo.`);
    }

    const num = Number(value);
    if (!Number.isSafeInteger(num) || num <= 0) {
        throw createHttpError(400, `${fieldName} deve ser um inteiro positivo.`);
    }
    return num;
}

function parseRating(value) {
    if (!Number.isInteger(value) || value < 1 || value > 5) {
        throw createHttpError(400, "rating deve ser um inteiro entre 1 e 5.");
    }
    return value;
}

function parseComment(value) {
    if (value === undefined || value === null) return null;
    if (typeof value !== "string") {
        throw createHttpError(400, "comment tem de ser texto.");
    }
    const trimmed = value.trim();
    if (trimmed.length > 2000) {
        throw createHttpError(400, "comment não pode ter mais de 2000 caracteres.");
    }
    return trimmed === "" ? null : trimmed;
}

function ensurePlainObject(body) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw createHttpError(400, "O corpo do pedido deve ser um objeto JSON.");
    }
    return body;
}

function rejectUnknownFields(data, allowedFields) {
    if (Object.keys(data).some((field) => !allowedFields.includes(field))) {
        throw createHttpError(400, "O pedido contém campos não permitidos.");
    }
}

async function listReviews(recipeIdQuery) {
    const where = {};
    if (recipeIdQuery !== undefined) {
        where.recipeId = parsePositiveInt(recipeIdQuery, "recipeId");
    }

    const items = await Review.findAll({
        where,
        order: [["createdAt", "DESC"]]
    });

    const count = items.length;
    const averageRating = count
        ? Number((items.reduce((sum, r) => sum + r.rating, 0) / count).toFixed(2))
        : null;

    return { count, averageRating, items };
}

async function getReviewById(rawId) {
    const id = parsePositiveInt(rawId, "id");
    const review = await Review.findByPk(id);
    if (!review) {
        throw createHttpError(404, "Avaliação não encontrada.");
    }
    return review;
}

async function createReview(userId, body) {
    const data = ensurePlainObject(body);
    rejectUnknownFields(data, ["recipeId", "rating", "comment"]);
    const recipeId = parsePositiveInt(data.recipeId, "recipeId");
    const rating = parseRating(data.rating);
    const comment = parseComment(data.comment);

    return Review.create({ userId, recipeId, rating, comment });
}

async function updateReview(rawId, userId, body) {
    const id = parsePositiveInt(rawId, "id");
    const data = ensurePlainObject(body);
    rejectUnknownFields(data, ["rating", "comment"]);

    const hasRating = Object.hasOwn(data, "rating");
    const hasComment = Object.hasOwn(data, "comment");
    if (!hasRating && !hasComment) {
        throw createHttpError(400, "Envia rating e/ou comment para atualizar.");
    }

    const review = await Review.findByPk(id);
    if (!review) {
        throw createHttpError(404, "Avaliação não encontrada.");
    }
    if (review.userId !== userId) {
        throw createHttpError(403, "Não tens permissão para editar esta avaliação.");
    }

    if (hasRating) review.rating = parseRating(data.rating);
    if (hasComment) review.comment = parseComment(data.comment);

    await review.save();
    return review;
}

async function deleteReview(rawId, userId) {
    const id = parsePositiveInt(rawId, "id");
    const review = await Review.findByPk(id);
    if (!review) {
        throw createHttpError(404, "Avaliação não encontrada.");
    }
    if (review.userId !== userId) {
        throw createHttpError(403, "Não tens permissão para apagar esta avaliação.");
    }

    await review.destroy();
}

module.exports = {
    listReviews,
    getReviewById,
    createReview,
    updateReview,
    deleteReview
};
