import { test } from "node:test";
import assert from "node:assert/strict";
import { matchesIngredients, isOnePot } from "../src/lib/recipeFilters.js";
const recipe = {
    ingredients: [{ name: "Grão-de-bico" }, { name: "Tomate" }],
    categories: ["Um só tacho"],
};
test("ingredient filters ignore case and accents and only-selected matches all required ingredients", () => {
    assert.equal(matchesIngredients(recipe, ["GRAO"]), true);
    assert.equal(matchesIngredients(recipe, ["grão", "cebola"]), false);
    assert.equal(matchesIngredients(recipe, ["grão"], true), false);
    assert.equal(matchesIngredients(recipe, ["grão", "tomate"], true), true);
    assert.equal(isOnePot(recipe), true);
    assert.equal(isOnePot({ ...recipe, categories: ["Massas"] }), false);
});
