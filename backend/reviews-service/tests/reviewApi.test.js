const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.DB_NAME = "reviews_test";
process.env.DB_USER = "test";
process.env.DB_PASSWORD = "test";
process.env.DB_HOST = "localhost";
process.env.JWT_SECRET = "reviews-api-test-secret";

const Review = require("../models/review");
const app = require("../main");

test("review API supports history, summaries, author edits and deletes", async (t) => {
    const rows = new Map();
    let nextId = 1;

    function createRow(input) {
        const row = {
            ...input,
            id: nextId++,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        row.update = async (changes) => {
            Object.assign(row, changes, { updatedAt: new Date().toISOString() });
            return row;
        };
        row.destroy = async () => rows.delete(row.id);
        rows.set(row.id, row);
        return row;
    }

    Review.findAll = async ({ where }) =>
        Array.from(rows.values())
            .filter((row) => row.recipeId === where.recipeId)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    Review.findByPk = async (id) => rows.get(id) ?? null;
    Review.findOne = async ({ where }) => {
        const matching = Array.from(rows.values()).filter((row) => row.recipeId === where.recipeId);
        const average =
            matching.length === 0
                ? null
                : matching.reduce((sum, row) => sum + row.rating, 0) / matching.length;
        return { averageRating: average, reviewCount: matching.length };
    };
    Review.create = async (input) => {
        if (
            Array.from(rows.values()).some(
                (row) => row.userId === input.userId && row.recipeId === input.recipeId
            )
        ) {
            throw Object.assign(new Error("duplicate key"), {
                name: "SequelizeUniqueConstraintError"
            });
        }
        return createRow(input);
    };

    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
        if (server.listening) return resolve();
        server.once("listening", resolve);
        server.once("error", reject);
    });
    t.after(() => new Promise((resolve) => server.close(resolve)));

    const base = "http://127.0.0.1:" + server.address().port;
    const token = (id) =>
        jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "1h", algorithm: "HS256" });
    const request = (path, method = "GET", body, userId) =>
        fetch(base + path, {
            method,
            headers: {
                "Content-Type": "application/json",
                ...(userId ? { Authorization: "Bearer " + token(userId) } : {})
            },
            ...(body === undefined ? {} : { body: JSON.stringify(body) })
        });

    const emptySummary = await request("/recipes/10/reviews/summary");
    assert.deepEqual(await emptySummary.json(), {
        recipeId: 10,
        averageRating: null,
        reviewCount: 0
    });
    assert.equal((await request("/recipes/10/reviews", "POST", { rating: 4 })).status, 401);

    const first = await request("/recipes/10/reviews", "POST", { rating: 4, comment: "Boa" }, 7);
    assert.equal(first.status, 201);
    const firstReview = await first.json();
    assert.equal(firstReview.userId, 7);
    assert.equal(firstReview.recipeId, 10);
    assert.equal(
        (await request("/recipes/10/reviews", "POST", { rating: 5 }, 7)).status,
        409
    );

    const second = await request("/recipes/10/reviews", "POST", { rating: 5 }, 8);
    assert.equal(second.status, 201);
    const summary = await (await request("/recipes/10/reviews/summary")).json();
    assert.deepEqual(summary, { recipeId: 10, averageRating: 4.5, reviewCount: 2 });
    assert.equal((await (await request("/recipes/10/reviews")).json()).length, 2);

    assert.equal(
        (await request("/reviews/" + firstReview.id, "PATCH", { rating: 2 }, 8)).status,
        403
    );
    const edited = await request(
        "/reviews/" + firstReview.id,
        "PATCH",
        { comment: null },
        7
    );
    assert.equal(edited.status, 200);
    assert.equal((await edited.json()).comment, null);
    assert.equal((await request("/reviews/" + firstReview.id, "DELETE", undefined, 8)).status, 403);
    assert.equal((await request("/reviews/" + firstReview.id, "DELETE", undefined, 7)).status, 204);
    assert.deepEqual(await (await request("/recipes/10/reviews/summary")).json(), {
        recipeId: 10,
        averageRating: 5,
        reviewCount: 1
    });
});
