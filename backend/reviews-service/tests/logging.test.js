const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.DB_NAME = "reviews_test";
process.env.DB_USER = "test";
process.env.DB_PASSWORD = "test";
process.env.DB_HOST = "127.0.0.1";
process.env.DB_PORT = "27017";
process.env.DB_SSL_CA = "";
process.env.DB_TLS_CA = "";
process.env.JWT_SECRET = "reviews-logging-test-secret";
process.env.LOG_LEVEL = "info";

const logger = require("../config/logger");
const db = require("../config/db");
const Review = require("../models/review");
const app = require("../main");

test("reviews-service emite logs JSON uniformes, propaga X-Request-Id, inclui userId e oculta segredos", async (t) => {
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
    t.mock.method(db, "ping", async () => {});
    t.mock.method(Review, "findById", async () => null);

    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    t.after(() => new Promise((resolve) => server.close(resolve)));

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const customReqId = "gateway-req-reviews-789";
    const token = jwt.sign({ id: 33 }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h"
    });

    const res = await fetch(`${baseUrl}/reviews/55`, {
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
    assert.equal(parsed.service, "reviews-service");
    assert.equal(parsed.requestId, customReqId);
    assert.equal(parsed.method, "DELETE");
    assert.equal(parsed.path, "/reviews/55");
    assert.equal(parsed.statusCode, 404);
    assert.equal(typeof parsed.durationMs, "number");
    assert.equal(parsed.userId, 33);
    assert.equal(parsed.message, "HTTP request completed");

    logger.error({ password: "mongo_secret_password" }, "Redaction test");
    assert.equal(stderrLines.at(-1).includes("mongo_secret_password"), false);
});
