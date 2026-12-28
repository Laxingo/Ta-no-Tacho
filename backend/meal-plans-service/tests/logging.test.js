const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.DB_NAME = "meal_plans_test";
process.env.DB_USER = "test";
process.env.DB_PASSWORD = "test";
process.env.DB_HOST = "127.0.0.1";
process.env.DB_SSL_CA = "";
process.env.JWT_SECRET = "meal-plans-logging-test-secret";
process.env.LOG_LEVEL = "info";

const logger = require("../config/logger");
const sequelize = require("../config/db");
const { MealPlan } = require("../models");
const app = require("../main");

test("meal-plans-service emite logs JSON uniformes, propaga X-Request-Id, inclui userId e oculta segredos", async (t) => {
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
    t.mock.method(MealPlan, "findAll", async () => []);

    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    t.after(() => new Promise((resolve) => server.close(resolve)));

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const customReqId = "gateway-req-plans-901";
    const token = jwt.sign({ id: 19 }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h"
    });

    const res = await fetch(`${baseUrl}/meal-plans`, {
        headers: {
            "X-Request-Id": customReqId,
            Authorization: `Bearer ${token}`
        }
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-request-id"), customReqId);

    const parsed = JSON.parse(stdoutLines.at(-1));
    assert.equal(parsed.level, "info");
    assert.equal(parsed.service, "meal-plans-service");
    assert.equal(parsed.requestId, customReqId);
    assert.equal(parsed.method, "GET");
    assert.equal(parsed.path, "/meal-plans");
    assert.equal(parsed.statusCode, 200);
    assert.equal(typeof parsed.durationMs, "number");
    assert.equal(parsed.userId, 19);
    assert.equal(parsed.message, "HTTP request completed");

    logger.error({ jwt_secret: "top_secret_value" }, "Redaction test");
    assert.equal(stderrLines.at(-1).includes("top_secret_value"), false);
});
