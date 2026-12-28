const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "reviews-middleware-test-secret";
process.env.LOG_LEVEL = "silent";

const authMiddleware = require("../middlewares/authMiddleware");
const errorMiddleware = require("../middlewares/errorMiddleware");

function runAuth(authorization) {
    const req = { headers: { authorization } };
    const result = { status: 200, body: null, nextCalled: false };
    const res = {
        status(status) {
            result.status = status;
            return this;
        },
        json(body) {
            result.body = body;
            return this;
        }
    };
    authMiddleware(req, res, () => {
        result.nextCalled = true;
    });
    return { req, result };
}

test("auth middleware accepts a valid token and sets the user ID", () => {
    const token = jwt.sign({ id: 7 }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h"
    });
    const { req, result } = runAuth("Bearer " + token);

    assert.equal(result.nextCalled, true);
    assert.equal(req.userId, 7);
});

test("auth middleware rejects missing, malformed, and invalid tokens", () => {
    for (const authorization of [
        undefined,
        "Basic token",
        "Bearer " + jwt.sign({ id: 7 }, "wrong-secret", { expiresIn: "1h" }),
        "Bearer " + jwt.sign({ id: 7 }, process.env.JWT_SECRET, { algorithm: "HS256" }),
        "Bearer " + jwt.sign({ id: 0 }, process.env.JWT_SECRET, { expiresIn: "1h" })
    ]) {
        const { result } = runAuth(authorization);
        assert.equal(result.status, 401);
        assert.equal(result.nextCalled, false);
    }
});

test("error middleware maps MongoDB errors, malformed JSON, client errors and masks internal errors", () => {
    function response() {
        return {
            statusCode: 200,
            body: null,
            status(status) {
                this.statusCode = status;
                return this;
            },
            json(body) {
                this.body = body;
                return this;
            }
        };
    }

    const clientResponse = response();
    errorMiddleware(
        Object.assign(new Error("Não encontrado."), { status: 404 }),
        {},
        clientResponse,
        () => {}
    );
    assert.equal(clientResponse.statusCode, 404);
    assert.deepEqual(clientResponse.body, { message: "Não encontrado." });

    const duplicateResponse = response();
    errorMiddleware(
        Object.assign(new Error("E11000 duplicate key error"), { code: 11000 }),
        {},
        duplicateResponse,
        () => {}
    );
    assert.equal(duplicateResponse.statusCode, 409);

    const validationResponse = response();
    errorMiddleware(
        Object.assign(new Error("Document failed validation"), { code: 121 }),
        {},
        validationResponse,
        () => {}
    );
    assert.equal(validationResponse.statusCode, 400);

    const malformedJsonResponse = response();
    errorMiddleware(
        Object.assign(new SyntaxError("Unexpected end of JSON"), {
            type: "entity.parse.failed"
        }),
        {},
        malformedJsonResponse,
        () => {}
    );
    assert.equal(malformedJsonResponse.statusCode, 400);
    assert.deepEqual(malformedJsonResponse.body, { message: "JSON malformado." });

    const originalError = console.error;
    console.error = () => {};
    try {
        const internalResponse = response();
        errorMiddleware(new Error("sensitive details"), {}, internalResponse, () => {});
        assert.equal(internalResponse.statusCode, 500);
        assert.deepEqual(internalResponse.body, { message: "Erro interno." });
    } finally {
        console.error = originalError;
    }
});
