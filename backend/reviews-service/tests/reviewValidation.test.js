const test = require("node:test");
const assert = require("node:assert/strict");
const {
    recipeId,
    reviewId,
    validateReviewInput,
    validateReviewUpdate
} = require("../services/reviewValidation");

test("review input requires a 1-5 integer rating and allows an optional comment", () => {
    assert.deepEqual(validateReviewInput({ rating: 4 }), { rating: 4, comment: null });
    assert.equal(validateReviewInput({ rating: 4, comment: "x".repeat(2000) }).comment.length, 2000);
    assert.deepEqual(validateReviewInput({ rating: 5, comment: "  Muito bom.  " }), {
        rating: 5,
        comment: "Muito bom."
    });
    assert.deepEqual(validateReviewInput({ rating: 3, comment: "   " }), {
        rating: 3,
        comment: null
    });
});

test("review input rejects invalid ratings and comments", () => {
    for (const rating of [0, 6, 2.5, "5", null]) {
        assert.throws(() => validateReviewInput({ rating }), { status: 400 });
    }
    assert.throws(() => validateReviewInput({ rating: 3, comment: 123 }), { status: 400 });
    assert.throws(
        () => validateReviewInput({ rating: 3, comment: "x".repeat(2001) }),
        { status: 400 }
    );
    assert.throws(() => validateReviewInput({ rating: 3, userId: 7 }), { status: 400 });
});

test("review update validates only supplied fields and allows clearing the comment", () => {
    assert.deepEqual(validateReviewUpdate({ rating: 2 }), { rating: 2 });
    assert.deepEqual(validateReviewUpdate({ comment: null }), { comment: null });
    assert.throws(() => validateReviewUpdate({}), { status: 400 });
    assert.throws(() => validateReviewUpdate({ recipeId: 9 }), { status: 400 });
    assert.throws(() => validateReviewUpdate({ rating: 0 }), { status: 400 });
});

test("recipe and review IDs must be positive safe integers", () => {
    assert.equal(recipeId("12"), 12);
    assert.equal(reviewId(3), 3);
    for (const value of ["0", "-1", "abc", " 12 ", true, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
        assert.throws(() => recipeId(value), { status: 400 });
        assert.throws(() => reviewId(value), { status: 400 });
    }
});
