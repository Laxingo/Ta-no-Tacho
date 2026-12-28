class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function fail(message) {
    throw new HttpError(400, message);
}

function validateObject(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        fail("Dados inválidos.");
    }
}

function positiveId(value, label) {
    if (
        typeof value !== "number" &&
        (typeof value !== "string" || !/^\d+$/.test(value))
    ) {
        fail(label + " inválido.");
    }
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) fail(label + " inválido.");
    return id;
}

function validateRating(value) {
    if (!Number.isInteger(value) || value < 1 || value > 5) {
        fail("A classificação deve ser um número inteiro entre 1 e 5.");
    }
    return value;
}

function validateComment(value) {
    if (value == null) return null;
    if (typeof value !== "string") fail("Comentário inválido.");

    const comment = value.trim();
    if (comment.length > 2000) fail("O comentário não pode exceder 2000 caracteres.");
    return comment || null;
}

function validateReviewInput(input) {
    validateObject(input);
    for (const key of Object.keys(input)) {
        if (!["rating", "comment"].includes(key)) fail("Campo não permitido.");
    }
    return {
        rating: validateRating(input.rating),
        comment: validateComment(input.comment)
    };
}

function validateReviewUpdate(input) {
    validateObject(input);
    const keys = Object.keys(input);
    if (keys.length === 0) fail("Indica pelo menos um campo para atualizar.");

    const changes = {};
    for (const key of keys) {
        if (key === "rating") changes.rating = validateRating(input.rating);
        else if (key === "comment") changes.comment = validateComment(input.comment);
        else fail("Campo não permitido.");
    }
    return changes;
}

function validateReviewCreate(input) {
    validateObject(input);

    const { recipeId, ...data } = input;

    return {
        recipeId: positiveId(recipeId, "ID da receita"),
        ...validateReviewInput(data)
    };
}

module.exports = {
    HttpError,
    recipeId: (value) => positiveId(value, "ID da receita"),
    reviewId: (value) => positiveId(value, "ID da avaliação"),
    userId: (value) => positiveId(value, "ID do utilizador"),
    validateReviewInput,
    validateReviewUpdate,
    validateReviewCreate
};
