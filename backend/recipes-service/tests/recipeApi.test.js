const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
process.env.DB_NAME = "recipes_test";
process.env.DB_USER = "test";
process.env.DB_PASSWORD = "test";
process.env.DB_HOST = "localhost";
process.env.DB_SSL_CA = "";
process.env.JWT_SECRET = "test-secret-for-mocked-api";
process.env.LOG_LEVEL = "silent";
const Recipe = require("../models/recipe");
const app = require("../main");

test("REST and GraphQL contract with mocked persistence", async (t) => {
    const rows = new Map();
    let nextId = 1;
    Recipe.findByPk = async (id) => rows.get(id) ?? null;
    Recipe.findAll = async () => Array.from(rows.values());
    Recipe.create = async (input) => {
        const row = { ...input, id: nextId++ };
        row.toJSON = () =>
            Object.fromEntries(Object.entries(row).filter(([, v]) => typeof v !== "function"));
        row.update = async (changes) => {
            Object.assign(row, changes);
            return row;
        };
        row.destroy = async () => rows.delete(row.id);
        rows.set(row.id, row);
        return row;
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
    const headers = (id) => ({
        "Content-Type": "application/json",
        ...(id ? { Authorization: "Bearer " + token(id) } : {})
    });
    const sample = {
        title: "Sopa de cenoura",
        description: "Sopa",
        ingredients: [{ name: "Cenoura", quantity: 300, unit: "g" }],
        steps: ["Cozer"],
        prepTime: 30,
        servings: 4,
        categories: ["Sopas"],
        restrictions: ["vegetariano"]
    };
    const request = (path, method, body, id) =>
        fetch(base + path, {
            method,
            headers: headers(id),
            ...(body ? { body: JSON.stringify(body) } : {})
        });
    assert.equal((await request("/recipes", "POST", sample)).status, 401);
    const created = await request("/recipes", "POST", sample, 1);
    assert.equal(created.status, 201);
    const recipe = await created.json();
    assert.equal(recipe.servings, 4);
    const found = await fetch(
        base + "/recipes?ingredient=cenoura&maxPrepTime=30&restriction=vegetariano"
    );
    assert.equal((await found.json()).length, 1);
    const graph = await request("/graphql", "POST", {
        query: '{ recipes(ingredient: "cenoura") { title servings } }'
    });
    assert.deepEqual((await graph.json()).data.recipes, [
        { title: "Sopa de cenoura", servings: 4 }
    ]);
    assert.equal((await request("/recipes/1", "PATCH", { servings: 2 }, 2)).status, 403);
    const edited = await request("/recipes/1", "PATCH", { servings: 2 }, 1);
    assert.equal(edited.status, 200);
    assert.equal((await edited.json()).servings, 2);
    const photo = "https://example.com/recipe.jpg";
    const withPhoto = await request("/recipes/1", "PATCH", { imageUrl: photo }, 1);
    assert.equal(withPhoto.status, 200);
    assert.equal((await withPhoto.json()).imageUrl, photo);
    const imageGraph = await request("/graphql", "POST", {
        query: "{ recipe(id:1) { imageUrl } }"
    });
    assert.equal((await imageGraph.json()).data.recipe.imageUrl, photo);
    assert.equal(
        (await request("/recipes/1", "PATCH", { imageUrl: "javascript:alert(1)" }, 1)).status,
        400
    );
    const removed = await request("/recipes/1", "PATCH", { imageUrl: null }, 1);
    assert.equal((await removed.json()).imageUrl, null);
    assert.equal((await request("/recipes/1", "DELETE", null, 1)).status, 204);
    assert.equal((await fetch(base + "/recipes/1")).status, 404);
});
