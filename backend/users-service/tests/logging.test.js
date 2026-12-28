const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.DB_NAME = "users_test";
process.env.DB_USER = "test";
process.env.DB_PASSWORD = "test";
process.env.DB_HOST = "127.0.0.1";
process.env.DB_PORT = "3306";
process.env.DB_SSL_CA = "";
process.env.JWT_SECRET = "users-logging-test-secret";
process.env.JWT_EXPIRES_IN = "1h";
process.env.LOG_LEVEL = "info";

const logger = require("../config/logger");
const sequelize = require("../config/db");
const User = require("../models/user");
const app = require("../main");

test("users-service emite logs JSON uniformes, propaga X-Request-Id, inclui userId e oculta segredos", async (t) => {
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
    t.mock.method(User, "findByPk", async (id) => ({
        id: Number(id),
        name: "Ana",
        email: "ana@example.com",
        preferences: null,
        restrictions: null
    }));

    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    t.after(() => new Promise((resolve) => server.close(resolve)));

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const customReqId = "gateway-req-users-123";
    const token = jwt.sign({ id: 77 }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h"
    });

    const res = await fetch(`${baseUrl}/users/me?secretQuery=ignored`, {
        headers: {
            "X-Request-Id": customReqId,
            Authorization: `Bearer ${token}`
        }
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-request-id"), customReqId);

    const parsed = JSON.parse(stdoutLines.at(-1));
    assert.equal(typeof parsed.timestamp, "string");
    assert.equal(parsed.level, "info");
    assert.equal(parsed.service, "users-service");
    assert.equal(parsed.requestId, customReqId);
    assert.equal(parsed.method, "GET");
    assert.equal(parsed.path, "/users/me");
    assert.equal(parsed.statusCode, 200);
    assert.equal(typeof parsed.durationMs, "number");
    assert.equal(parsed.userId, 77);
    assert.equal(parsed.message, "HTTP request completed");

    // Gera UUID quando X-Request-Id não é enviado
    const autoRes = await fetch(`${baseUrl}/health`);
    const generatedId = autoRes.headers.get("x-request-id");
    assert.match(generatedId, /^[0-9a-f-]{36}$/i);

    // Redação de segredos em stdout/stderr
    logger.error(
        {
            password: "MyPlainPassword!",
            token: "eyJhbGciOiJIUzI1NiJ9.secret",
            authorization: "Bearer super_secret_jwt",
            note: "Bearer inline_jwt_value password=db_secret"
        },
        "Auth check"
    );
    const errRaw = stderrLines.at(-1);
    assert.equal(errRaw.includes("MyPlainPassword!"), false);
    assert.equal(errRaw.includes("eyJhbGciOiJIUzI1NiJ9"), false);
    assert.equal(errRaw.includes("super_secret_jwt"), false);
    assert.equal(errRaw.includes("inline_jwt_value"), false);
    assert.equal(errRaw.includes("db_secret"), false);
    assert.equal(JSON.parse(errRaw).level, "error");
});
