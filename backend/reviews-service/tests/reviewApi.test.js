const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.DB_NAME = "reviews_test";
process.env.DB_USER = "test";
process.env.DB_PASSWORD = "test";
process.env.DB_HOST = "localhost";
process.env.JWT_SECRET = "reviews-api-test-secret";
process.env.RECIPES_SERVICE_URL = "http://recipes.test";

const Review = require("../models/review");
const app = require("../main");

test("review API supports listing, summaries, author edits and deletes", async (t) => {
    const realFetch = globalThis.fetch;
    t.mock.method(globalThis, "fetch", async (url, options) => {
        if (String(url).startsWith(process.env.RECIPES_SERVICE_URL + "/recipes/")) {
            if (String(url).endsWith("/10")) return new Response(null, { status: 200 });
            if (String(url).endsWith("/503")) return new Response(null, { status: 503 });
            return new Response(null, { status: 404 });
        }
        return realFetch(url, options);
    });

    const rows = new Map();
    let nextId = 1;

    function createRow(input) {
        const row = {
            ...input,
            id: nextId++,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        row.save = async () => row;
        row.destroy = async () => rows.delete(row.id);
        rows.set(row.id, row);
        return row;
    }

    Review.findAll = async ({ where }) => {
        const items = Array.from(rows.values()).filter(
            (row) => where.recipeId === undefined || row.recipeId === where.recipeId
        );
        return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    };
    Review.findByPk = async (id) => rows.get(id) ?? null;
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

    assert.deepEqual(await (await request("/reviews?recipeId=10")).json(), {
        count: 0,
        averageRating: null,
        items: []
    });
    assert.equal(
        (await request("/reviews", "POST", { recipeId: 10, rating: 4 })).status,
        401
    );

    assert.equal(
        (await request("/reviews", "POST", { recipeId: 999, rating: 4 }, 7)).status,
        404
    );
    assert.equal(
        (await request("/reviews", "POST", { recipeId: 503, rating: 4 }, 7)).status,
        503
    );
    assert.equal(rows.size, 0);

    const first = await request(
        "/reviews",
        "POST",
        { recipeId: 10, rating: 4, comment: "Boa" },
        7
    );
    assert.equal(first.status, 201);
    const firstReview = await first.json();
    assert.equal(firstReview.userId, 7);
    assert.equal(firstReview.recipeId, 10);
    assert.equal(
        (await request("/reviews", "POST", { recipeId: 10, rating: 5 }, 7)).status,
        409
    );

    assert.equal(
        (await request("/reviews", "POST", { recipeId: 10, rating: 5, userId: 1 }, 8)).status,
        400
    );
    const second = await request("/reviews", "POST", { recipeId: 10, rating: 5 }, 8);
    assert.equal(second.status, 201);

    const list = await (await request("/reviews?recipeId=10")).json();
    assert.equal(list.count, 2);
    assert.equal(list.averageRating, 4.5);
    assert.equal(list.items.length, 2);
    assert.equal((await request("/reviews/" + firstReview.id)).status, 200);

    assert.equal(
        (await request("/reviews/" + firstReview.id, "PUT", { rating: 2 }, 8)).status,
        403
    );
    const edited = await request(
        "/reviews/" + firstReview.id,
        "PUT",
        { comment: null },
        7
    );
    assert.equal(edited.status, 200);
    assert.equal((await edited.json()).comment, null);
    assert.equal(
        (await request("/reviews/" + firstReview.id, "DELETE", undefined, 8)).status,
        403
    );
    assert.equal(
        (await request("/reviews/" + firstReview.id, "DELETE", undefined, 7)).status,
        204
    );

    const updatedList = await (await request("/reviews?recipeId=10")).json();
    assert.equal(updatedList.count, 1);
    assert.equal(updatedList.averageRating, 5);
});
