import { test } from "node:test";
import assert from "node:assert/strict";
import { api } from "../src/lib/api.js";

test("reviews use the exact gateway paths and create/update payloads", async () => {
    const original = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url, opts) => {
        calls.push([url, opts]);
        return new Response(JSON.stringify({}), { status: 200 });
    };
    try {
        await api.reviews(42);
        await api.saveReview(42, { rating: 4, comment: "Boa" }, "token");
        await api.saveReview(42, { rating: 5, comment: null }, "token", 7);
        assert.equal(calls[0][0], "/api/reviews/reviews?recipeId=42");
        assert.deepEqual(JSON.parse(calls[1][1].body), { recipeId: 42, rating: 4, comment: "Boa" });
        assert.equal(calls[1][1].headers.Authorization, "Bearer token");
        assert.equal(calls[2][0], "/api/reviews/reviews/7");
        assert.equal(calls[2][1].method, "PUT");
        assert.deepEqual(JSON.parse(calls[2][1].body), { rating: 5, comment: null });
    } finally {
        globalThis.fetch = original;
    }
});

test("meal plans use the service routes and auth", async () => {
    const original = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url, opts) => {
        calls.push([url, opts]);
        return new Response(opts.method === "DELETE" ? null : "{}", {
            status: opts.method === "DELETE" ? 204 : 200,
        });
    };
    try {
        await api.plans("token");
        await api.savePlan(
            { title: "Semana", startDate: "2026-12-28", endDate: "2027-01-03" },
            "token",
        );
        await api.savePlanItem(
            2,
            { recipeId: 42, date: "2026-12-28", mealType: "lunch", servings: 2, notes: "" },
            "token",
        );
        await api.savePlanItem(2, { servings: 4 }, "token", 5);
        await api.shoppingList(2, "token");
        await api.deletePlanItem(2, 5, "token");
        assert.deepEqual(
            calls.map(([url, opts]) => [url, opts.method]),
            [
                ["/api/meal-plans/meal-plans", "GET"],
                ["/api/meal-plans/meal-plans", "POST"],
                ["/api/meal-plans/meal-plans/2/items", "POST"],
                ["/api/meal-plans/meal-plans/2/items/5", "PUT"],
                ["/api/meal-plans/meal-plans/2/shopping-list", "GET"],
                ["/api/meal-plans/meal-plans/2/items/5", "DELETE"],
            ],
        );
        assert.ok(calls.every(([, opts]) => opts.headers.Authorization === "Bearer token"));
    } finally {
        globalThis.fetch = original;
    }
});
