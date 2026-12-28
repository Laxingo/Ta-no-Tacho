const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = "reviews-service-test-secret";
}

process.env.RECIPES_SERVICE_URL = "http://recipes.test";
const app = require("../main");
const sequelize = require("../config/db");
const Review = require("../models/review");

if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = "reviews-service-test-secret";
}

const tokenUser1 = jwt.sign({ id: 1 }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h"
});
const tokenUser2 = jwt.sign({ id: 2 }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h"
});

const originals = {
    authenticate: sequelize.authenticate,
    findAll: Review.findAll,
    findByPk: Review.findByPk,
    create: Review.create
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
    sequelize.authenticate = async () => {};
    Review.findAll = async () => [];
    Review.findByPk = async () => null;
    Review.create = async (data) => ({ id: 1, ...data });
});

test.after(async () => {
    test.mock.restoreAll();
    sequelize.authenticate = originals.authenticate;
    Review.findAll = originals.findAll;
    Review.findByPk = originals.findByPk;
    Review.create = originals.create;

    if (server) {
        await new Promise((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        });
    }
});

test("GET /health -> 200 com status OK", async () => {
    sequelize.authenticate = async () => {};

    const res = await fetch(`${baseUrl}/health`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.status, "OK");
    assert.equal(body.service, "reviews-service");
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
    Review.findByPk = async () => null;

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

test("POST /reviews duplicado (SequelizeUniqueConstraintError) -> 409", async () => {
    Review.create = async () => {
        const err = new Error("Duplicate entry");
        err.name = "SequelizeUniqueConstraintError";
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
    Review.findByPk = async (id) => ({
        id,
        userId: 1,
        recipeId: 10,
        rating: 4,
        comment: "Original",
        async save() {
            return this;
        }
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
    let saveCalled = false;
    const reviewRecord = {
        id: 1,
        userId: 1,
        recipeId: 10,
        rating: 3,
        comment: "Original",
        async save() {
            saveCalled = true;
            return this;
        },
        toJSON() {
            return {
                id: this.id,
                userId: this.userId,
                recipeId: this.recipeId,
                rating: this.rating,
                comment: this.comment
            };
        }
    };
    Review.findByPk = async () => reviewRecord;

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
    assert.equal(saveCalled, true);
    assert.equal(body.rating, 5);
    assert.equal(body.comment, "Atualizado!");
});

test("DELETE /reviews/1 pelo autor -> 204 e destroy chamado", async () => {
    let destroyCalled = false;
    Review.findByPk = async () => ({
        id: 1,
        userId: 1,
        recipeId: 10,
        rating: 4,
        comment: "Para apagar",
        async destroy() {
            destroyCalled = true;
        }
    });

    const res = await fetch(`${baseUrl}/reviews/1`, {
        method: "DELETE",
        headers: {
            Authorization: `Bearer ${tokenUser1}`
        }
    });

    assert.equal(res.status, 204);
    assert.equal(destroyCalled, true);
});
