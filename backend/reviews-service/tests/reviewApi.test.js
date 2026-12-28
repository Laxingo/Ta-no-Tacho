const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.DB_NAME = "reviews_test";
process.env.DB_USER = "test";
process.env.DB_PASSWORD = "test";
process.env.DB_HOST = "localhost";
process.env.DB_PORT = "27017";
process.env.DB_SSL_CA = "";
process.env.DB_TLS_CA = "";
process.env.JWT_SECRET = "reviews-api-test-secret";
process.env.RECIPES_SERVICE_URL = "http://recipes.test";
process.env.LOG_LEVEL = "silent";

const Review = require("../models/review");
const app = require("../main");

function createInMemoryMongoCollections() {
    const docs = [];
    const counters = new Map();
    const indexes = [];
    let objectIdSeq = 1;

    function project(doc, projection) {
        if (!doc) return null;
        const copy = { ...doc };
        if (projection && projection._id === 0) {
            delete copy._id;
        }
        return copy;
    }

    const reviews = {
        indexes,
        async createIndex(keys, options = {}) {
            indexes.push({ keys, options });
            return options.name || "idx";
        },
        find(filter = {}, options = {}) {
            let matched = docs.filter(
                (d) => filter.recipeId === undefined || d.recipeId === filter.recipeId
            );
            return {
                sort(sortSpec = {}) {
                    if (sortSpec.createdAt === -1) {
                        matched = [...matched].sort(
                            (a, b) =>
                                b.createdAt.localeCompare(a.createdAt) || b.id - a.id
                        );
                    }
                    return this;
                },
                async toArray() {
                    return matched.map((d) => project(d, options.projection));
                }
            };
        },
        async findOne(filter = {}, options = {}) {
            const found = docs.find((d) =>
                Object.entries(filter).every(([k, v]) => d[k] === v)
            );
            return project(found || null, options.projection);
        },
        async insertOne(doc) {
            if (
                docs.some(
                    (d) => d.userId === doc.userId && d.recipeId === doc.recipeId
                )
            ) {
                throw Object.assign(new Error("E11000 duplicate key error"), {
                    code: 11000
                });
            }
            const stored = { _id: `oid_${objectIdSeq++}`, ...doc };
            docs.push(stored);
            return { insertedId: stored._id };
        },
        async findOneAndUpdate(filter, update, options = {}) {
            const target = docs.find((d) => d.id === filter.id);
            if (!target) return null;
            if (update && update.$set) {
                Object.assign(target, update.$set);
            }
            return project(target, options.projection);
        },
        async deleteOne(filter) {
            const idx = docs.findIndex((d) => d.id === filter.id);
            if (idx === -1) return { deletedCount: 0 };
            docs.splice(idx, 1);
            return { deletedCount: 1 };
        }
    };

    const countersCol = {
        async findOneAndUpdate(filter, update) {
            const current = counters.get(filter._id) || 0;
            const next = current + (update?.$inc?.seq || 1);
            counters.set(filter._id, next);
            return { _id: filter._id, seq: next };
        }
    };

    return { reviews, counters: countersCol, docs };
}

test("review API supports listing, summaries, author edits, deletes and MongoDB indexes", async (t) => {
    const realFetch = globalThis.fetch;
    t.mock.method(globalThis, "fetch", async (url, options) => {
        if (String(url).startsWith(process.env.RECIPES_SERVICE_URL + "/recipes/")) {
            if (String(url).endsWith("/10")) return new Response(null, { status: 200 });
            if (String(url).endsWith("/503")) return new Response(null, { status: 503 });
            return new Response(null, { status: 404 });
        }
        return realFetch(url, options);
    });

    const mongo = createInMemoryMongoCollections();
    t.mock.method(Review, "getCollections", () => ({
        reviews: mongo.reviews,
        counters: mongo.counters
    }));

    await Review.ensureIndexes();
    assert.equal(mongo.reviews.indexes.length, 3);
    assert.equal(
        mongo.reviews.indexes.some(
            (i) =>
                i.options.unique === true &&
                i.keys.userId === 1 &&
                i.keys.recipeId === 1
        ),
        true
    );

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

    const openapiRes = await request("/openapi.json");
    assert.equal(openapiRes.status, 200);
    assert.equal((await openapiRes.json()).servers[0].url, "/api/reviews");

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
    assert.equal(mongo.docs.length, 0);

    const first = await request(
        "/reviews",
        "POST",
        { recipeId: "10", rating: 4, comment: "Boa" },
        7
    );
    assert.equal(first.status, 201);
    const firstReview = await first.json();
    assert.equal(firstReview.id, 1);
    assert.equal(firstReview.userId, 7);
    assert.equal(firstReview.recipeId, 10);
    assert.equal("_id" in firstReview, false);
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
    assert.equal("_id" in list.items[0], false);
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
