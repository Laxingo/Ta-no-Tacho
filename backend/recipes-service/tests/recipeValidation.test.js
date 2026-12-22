const test = require("node:test");
const assert = require("node:assert/strict");
const {
    validateRecipe,
    validateFilters,
    matchesFilters,
    recipeId
} = require("../services/recipeValidation");

const sample = {
    title: "Sopa",
    description: "Sopa de legumes",
    ingredients: [{ name: "Cenoura", quantity: 300, unit: "g" }],
    steps: ["Cozer os legumes"],
    prepTime: 30,
    servings: 4,
    categories: ["Sopas"],
    restrictions: ["vegetariano"]
};
test("valid recipe preserves quantities and servings", () =>
    assert.equal(validateRecipe(sample).ingredients[0].quantity, 300));
test("invalid ingredient quantities and servings are rejected", () => {
    assert.throws(
        () =>
            validateRecipe({
                ...sample,
                ingredients: [{ name: "Cenoura", quantity: -1, unit: "g" }]
            }),
        { status: 400 }
    );
    assert.throws(() => validateRecipe({ ...sample, servings: 0 }), { status: 400 });
});
test("filters combine ingredient, prep time and restriction", () => {
    assert.equal(
        matchesFilters(
            sample,
            validateFilters({
                ingredient: "CENOURA",
                maxPrepTime: "30",
                restriction: "vegetariano"
            })
        ),
        true
    );
    assert.equal(
        matchesFilters(sample, validateFilters({ ingredient: "Cenoura", maxPrepTime: "20" })),
        false
    );
    assert.equal(matchesFilters(sample, validateFilters({ restriction: "vegan" })), false);
});
test("bad ids and filter values rejected", () => {
    assert.throws(() => recipeId("0"), { status: 400 });
    assert.throws(() => validateFilters({ maxPrepTime: "abc" }), { status: 400 });
});

test("optional photos accept JPEG data and safe URLs, reject unsafe formats", () => {
    assert.equal(validateRecipe(sample).imageUrl, null);
    assert.equal(
        validateRecipe({ ...sample, imageUrl: "https://example.com/photo.jpg" }).imageUrl,
        "https://example.com/photo.jpg"
    );
    const jpeg = "data:image/jpeg;base64," + Buffer.from([255, 216, 255, 217]).toString("base64");
    assert.equal(validateRecipe({ ...sample, imageUrl: jpeg }).imageUrl, jpeg);
    for (const imageUrl of [
        "javascript:alert(1)",
        "data:image/svg+xml;base64,AAAA",
        "data:image/jpeg;base64,AAAA",
        "https://user:pass@example.com/"
    ]) {
        assert.throws(() => validateRecipe({ ...sample, imageUrl }), { status: 400 });
    }
});
