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
process.env.JWT_SECRET = "reviews-service-test-secret";
process.env.RECIPES_SERVICE_URL = "http://recipes.test";
process.env.LOG_LEVEL = "silent";
const app = require("../main");
const db = require("../config/db");
const Review = require("../models/review");

const tokenUser1 = jwt.sign({ id: 1 }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h"
});
const tokenUser2 = jwt.sign({ id: 2 }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h"
});

const originals = {
    ping: db.ping,
    findAll: Review.findAll,
    findById: Review.findById,
    create: Review.create,
    updateById: Review.updateById,
    deleteById: Review.deleteById
};

let server;
let baseUrl;

test.before(async () => {
    const realFetch = globalThis.fetch;
    test.mock.method(globalThis, "fetch", async (url, options) => {
        if (String(url).startsWith(process.env.RECIPES_SERVICE_URL + "/recipes/")) {
            return new Response(null, { status: String(url).endsWith("/10") ? 200 : 404 });
        }
        return realFetch(url, options);
    });
    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
            const { port } = server.address();
            baseUrl = `http://127.0.0.1:${port}`;
            resolve();
        });
    });
});

test.beforeEach(() => {
    db.ping = async () => {};
    Review.findAll = async () => [];
    Review.findById = async () => null;
    Review.create = async (data) => ({ id: 1, ...data });
    Review.updateById = async (id, changes) => ({ id, ...changes });
    Review.deleteById = async () => true;
});

test.after(async () => {
    test.mock.restoreAll();
    db.ping = originals.ping;
    Review.findAll = originals.findAll;
    Review.findById = originals.findById;
    Review.create = originals.create;
    Review.updateById = originals.updateById;
    Review.deleteById = originals.deleteById;

    if (server) {
        await new Promise((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        });
    }
});

test("buildMongoUri constrói URI com e sem autenticação ou respeita MONGODB_URI", () => {
    assert.equal(
        db.buildMongoUri({
            MONGODB_URI: "mongodb://custom-host:27017/custom_db"
        }),
        "mongodb://custom-host:27017/custom_db"
    );

    assert.equal(
        db.buildMongoUri({
            DB_HOST: "reviews-db",
            DB_PORT: "27017",
            DB_NAME: "ta_no_tacho_reviews",
            DB_USER: "tacho_reviews",
            DB_PASSWORD: "p@ss:123"
        }),
        "mongodb://tacho_reviews:p%40ss%3A123@reviews-db:27017/ta_no_tacho_reviews?authSource=admin"
    );

    assert.equal(
        db.buildMongoUri({
            DB_HOST: "127.0.0.1",
            DB_PORT: "27018",
            DB_NAME: "ta_no_tacho_reviews"
        }),
        "mongodb://127.0.0.1:27018/ta_no_tacho_reviews"
    );

    assert.equal(
        db.buildMongoUri({
            DB_HOSTS: "reviews-db:27017,reviews-db-2:27017,reviews-db-3:27017",
            DB_REPLICA_SET: "rsReviews",
            DB_READ_PREFERENCE: "primaryPreferred",
            DB_NAME: "ta_no_tacho_reviews",
            DB_USER: "tacho_reviews",
            DB_PASSWORD: "secret"
        }),
        "mongodb://tacho_reviews:secret@reviews-db:27017,reviews-db-2:27017,reviews-db-3:27017/ta_no_tacho_reviews?authSource=admin&replicaSet=rsReviews&readPreference=primaryPreferred"
    );
});

test("GET /health -> 200 com status OK e 503 quando MongoDB ping falha", async () => {
    db.ping = async () => {};

    const res = await fetch(`${baseUrl}/health`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.status, "OK");
    assert.equal(body.service, "reviews-service");

    db.ping = async () => {
        throw new Error("MongoDB unreachable");
    };

    const failRes = await fetch(`${baseUrl}/health`);
    const failBody = await failRes.json();

    assert.equal(failRes.status, 503);
    assert.deepEqual(failBody, {
        service: "reviews-service",
        status: "unavailable"
    });
});

test("GET /reviews?recipeId=10 -> 200 com count, averageRating e items corretos", async () => {
    let capturedOptions;
    const mockItems = [
        { id: 2, userId: 2, recipeId: 10, rating: 5, comment: "Excelente" },
        { id: 1, userId: 1, recipeId: 10, rating: 4, comment: null }
    ];
    Review.findAll = async (options) => {
        capturedOptions = options;
        return mockItems;
    };

    const res = await fetch(`${baseUrl}/reviews?recipeId=10`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.deepEqual(capturedOptions.where, { recipeId: 10 });
    assert.equal(body.count, 2);
    assert.equal(body.averageRating, 4.5);
    assert.deepEqual(body.items, mockItems);
});

test("GET /reviews?recipeId=abc -> 400", async () => {
    const res = await fetch(`${baseUrl}/reviews?recipeId=abc`);
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(typeof body.message, "string");
});

test("GET /reviews/999 inexistente -> 404", async () => {
    Review.findById = async () => null;

    const res = await fetch(`${baseUrl}/reviews/999`);
    const body = await res.json();

    assert.equal(res.status, 404);
    assert.equal(typeof body.message, "string");
});

test("POST /reviews sem token -> 401", async () => {
    const res = await fetch(`${baseUrl}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeId: 10, rating: 5, comment: "Muito bom" })
    });
    const body = await res.json();

    assert.equal(res.status, 401);
    assert.equal(typeof body.message, "string");
});

test("POST /reviews válido com comment com espaços -> 201 com userId do token e comment com trim", async () => {
    Review.create = async (payload) => ({
        id: 15,
        ...payload,
        createdAt: "2026-12-23T00:00:00.000Z",
        updatedAt: "2026-12-23T00:00:00.000Z"
    });

    const res = await fetch(`${baseUrl}/reviews`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenUser1}`
        },
        body: JSON.stringify({
            recipeId: 10,
            rating: 5,
            comment: "   Delicioso!   "
        })
    });
    const body = await res.json();

    assert.equal(res.status, 201);
    assert.equal(body.userId, 1);
    assert.equal(body.recipeId, 10);
    assert.equal(body.rating, 5);
    assert.equal(body.comment, "Delicioso!");
});

test("POST /reviews com rating 6 -> 400", async () => {
    const res = await fetch(`${baseUrl}/reviews`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenUser1}`
        },
        body: JSON.stringify({ recipeId: 10, rating: 6 })
    });
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(typeof body.message, "string");
});

test("POST /reviews duplicado (MongoDB duplicate key code 11000) -> 409", async () => {
    Review.create = async () => {
        const err = new Error("E11000 duplicate key error collection: reviews");
        err.code = 11000;
        throw err;
    };

    const res = await fetch(`${baseUrl}/reviews`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenUser1}`
        },
        body: JSON.stringify({ recipeId: 10, rating: 4 })
    });
    const body = await res.json();

    assert.equal(res.status, 409);
    assert.equal(typeof body.message, "string");
});

test("PUT /reviews/1 por outro utilizador -> 403", async () => {
    Review.findById = async (id) => ({
        id,
        userId: 1,
        recipeId: 10,
        rating: 4,
        comment: "Original"
    });

    const res = await fetch(`${baseUrl}/reviews/1`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenUser2}`
        },
        body: JSON.stringify({ rating: 2, comment: "Tentativa indevida" })
    });
    const body = await res.json();

    assert.equal(res.status, 403);
    assert.equal(typeof body.message, "string");
});

test("PUT /reviews/1 pelo autor -> 200 com campos atualizados", async () => {
    let updatedPayload = null;
    Review.findById = async (id) => ({
        id,
        userId: 1,
        recipeId: 10,
        rating: 3,
        comment: "Original"
    });
    Review.updateById = async (id, changes) => {
        updatedPayload = changes;
        return {
            id,
            userId: 1,
            recipeId: 10,
            rating: changes.rating,
            comment: changes.comment,
            createdAt: "2026-12-23T00:00:00.000Z",
            updatedAt: "2026-12-23T01:00:00.000Z"
        };
    };

    const res = await fetch(`${baseUrl}/reviews/1`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenUser1}`
        },
        body: JSON.stringify({ rating: 5, comment: "  Atualizado!  " })
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.deepEqual(updatedPayload, { rating: 5, comment: "Atualizado!" });
    assert.equal(body.rating, 5);
    assert.equal(body.comment, "Atualizado!");
});

test("DELETE /reviews/1 pelo autor -> 204 e deleteById chamado", async () => {
    let deletedId = null;
    Review.findById = async (id) => ({
        id,
        userId: 1,
        recipeId: 10,
        rating: 4,
        comment: "Para apagar"
    });
    Review.deleteById = async (id) => {
        deletedId = id;
        return true;
    };

    const res = await fetch(`${baseUrl}/reviews/1`, {
        method: "DELETE",
        headers: {
            Authorization: `Bearer ${tokenUser1}`
        }
    });

    assert.equal(res.status, 204);
    assert.equal(deletedId, 1);
});
