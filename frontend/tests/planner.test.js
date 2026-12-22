import { test } from "node:test";
import assert from "node:assert/strict";
import { generateShoppingList, dateKey, monday, addDays } from "../src/lib/planner.js";
test("adjusts portions and aggregates grams and kilograms without combining incompatible units", () => {
    const entries = [
        {
            servings: 2,
            recipe: { servings: 4, ingredients: [{ name: "Cenoura", quantity: 1, unit: "kg" }] }
        },
        {
            servings: 2,
            recipe: {
                servings: 2,
                ingredients: [
                    { name: "cenoura", quantity: 250, unit: "g" },
                    { name: "Cenoura", quantity: 2, unit: "un" }
                ]
            }
        }
    ];
    const list = generateShoppingList(entries);
    assert.equal(list.length, 2);
    assert.equal(list.find((x) => x.unit === "g").quantity, 750);
    assert.equal(list.find((x) => x.unit === "un").quantity, 2);
});
test("keeps weekly calendar dates stable", () => {
    const d = monday(new Date(2027, 0, 3, 12));
    assert.equal(dateKey(d), "2026-12-28");
    assert.equal(dateKey(addDays(d, 6)), "2027-01-03");
});
