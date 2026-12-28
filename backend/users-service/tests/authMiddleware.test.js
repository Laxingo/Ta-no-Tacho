const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "users-auth-middleware-test-secret";

const authMiddleware = require("../middlewares/authMiddleware");

function runAuth(authorization) {
    const req = {
        headers: authorization === undefined ? {} : { authorization }
    };
    const result = { status: 200, body: null, nextCalled: false };
    const res = {
        status(code) {
            result.status = code;
            return this;
        },
        json(payload) {
            result.body = payload;
            return this;
        }
    };

    authMiddleware(req, res, () => {
        result.nextCalled = true;
    });

    return { req, result };
}

test("authMiddleware aceita JWT HS256 válido e define req.userId", () => {
    const token = jwt.sign({ id: 42 }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h"
    });

    const { req, result } = runAuth(`Bearer ${token}`);
    assert.equal(result.nextCalled, true);
    assert.equal(req.userId, 42);

    const lowerCaseBearer = runAuth(`  bearer   ${token}  `);
    assert.equal(lowerCaseBearer.result.nextCalled, true);
    assert.equal(lowerCaseBearer.req.userId, 42);
});

test("authMiddleware devolve 401 quando o token não é fornecido", () => {
    for (const header of [undefined, ""]) {
        const { result } = runAuth(header);
        assert.equal(result.status, 401);
        assert.equal(result.nextCalled, false);
        assert.deepEqual(result.body, { message: "Token não fornecido." });
    }
});

test("authMiddleware devolve 401 para formato inválido do cabeçalho Authorization", () => {
    for (const header of ["Basic abc123", "Bearer", "Bearer a b", "Token xyz"]) {
        const { result } = runAuth(header);
        assert.equal(result.status, 401);
        assert.equal(result.nextCalled, false);
        assert.deepEqual(result.body, { message: "Formato do token inválido." });
    }
});

test("authMiddleware devolve 401 para assinatura incorreta, token expirado, algoritmo diferente ou JWT malformado", () => {
    const wrongSecret = jwt.sign({ id: 1 }, "outro-segredo", {
        algorithm: "HS256",
        expiresIn: "1h"
    });
    const expired = jwt.sign({ id: 1 }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: -10
    });
    const wrongAlg = jwt.sign({ id: 1 }, process.env.JWT_SECRET, {
        algorithm: "HS384",
        expiresIn: "1h"
    });

    for (const token of [wrongSecret, expired, wrongAlg, "nao.e.jwt"]) {
        const { result } = runAuth(`Bearer ${token}`);
        assert.equal(result.status, 401);
        assert.equal(result.nextCalled, false);
        assert.deepEqual(result.body, { message: "Token inválido ou expirado." });
    }
});

test("authMiddleware devolve 401 quando payload não tem id inteiro positivo ou não tem exp", () => {
    const noExp = jwt.sign({ id: 5 }, process.env.JWT_SECRET, {
        algorithm: "HS256"
    });
    const zeroId = jwt.sign({ id: 0 }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h"
    });
    const negativeId = jwt.sign({ id: -3 }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h"
    });
    const stringId = jwt.sign({ id: "5" }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h"
    });
    const missingId = jwt.sign({ email: "a@b.com" }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h"
    });

    for (const token of [noExp, zeroId, negativeId, stringId, missingId]) {
        const { result } = runAuth(`Bearer ${token}`);
        assert.equal(result.status, 401);
        assert.equal(result.nextCalled, false);
        assert.deepEqual(result.body, { message: "Token inválido." });
    }
});
