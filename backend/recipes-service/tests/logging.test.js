const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.DB_NAME = "recipes_test";
process.env.DB_USER = "test";
process.env.DB_PASSWORD = "test";
process.env.DB_HOST = "127.0.0.1";
process.env.DB_SSL_CA = "";
process.env.JWT_SECRET = "recipes-logging-test-secret";
process.env.LOG_LEVEL = "info";

const logger = require("../config/logger");
const sequelize = require("../config/db");
const Recipe = require("../models/recipe");
const app = require("../main");

test("recipes-service emite logs JSON uniformes, propaga X-Request-Id, inclui userId e oculta segredos", async (t) => {
    const stdoutLines = [];
    const stderrLines = [];

    t.mock.method(process.stdout, "write", (chunk) => {
        stdoutLines.push(String(chunk).trim());
        return true;
    });
    t.mock.method(process.stderr, "write", (chunk) => {
        stderrLines.push(String(chunk).trim());
        return true;
    });
    t.mock.method(sequelize, "authenticate", async () => {});
    t.mock.method(Recipe, "findByPk", async () => null);

    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    t.after(() => new Promise((resolve) => server.close(resolve)));

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const customReqId = "gateway-req-recipes-456";
    const token = jwt.sign({ id: 12 }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h"
    });

    const res = await fetch(`${baseUrl}/recipes/99`, {
        method: "DELETE",
        headers: {
            "X-Request-Id": customReqId,
            Authorization: `Bearer ${token}`
        }
    });
    assert.equal(res.status, 404);
    assert.equal(res.headers.get("x-request-id"), customReqId);

    const parsed = JSON.parse(stdoutLines.at(-1));
    assert.equal(parsed.level, "warn");
    assert.equal(parsed.service, "recipes-service");
    assert.equal(parsed.requestId, customReqId);
    assert.equal(parsed.method, "DELETE");
    assert.equal(parsed.path, "/recipes/99");
    assert.equal(parsed.statusCode, 404);
    assert.equal(typeof parsed.durationMs, "number");
    assert.equal(parsed.userId, 12);
    assert.equal(parsed.message, "HTTP request completed");

    logger.error({ authorization: "Bearer secret_token_xyz" }, "Redaction test");
    assert.equal(stderrLines.at(-1).includes("secret_token_xyz"), false);
});
