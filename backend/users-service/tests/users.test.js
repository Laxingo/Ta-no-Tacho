const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

process.env.DB_NAME = "users_test";
process.env.DB_USER = "test";
process.env.DB_PASSWORD = "test";
process.env.DB_HOST = "127.0.0.1";
process.env.DB_PORT = "3306";
process.env.DB_SSL_CA = "";
process.env.JWT_SECRET = "users-service-test-secret";
process.env.JWT_EXPIRES_IN = "1h";
process.env.LOG_LEVEL = "silent";

const app = require("../main");
const sequelize = require("../config/db");
const User = require("../models/user");

const originals = {
    authenticate: sequelize.authenticate,
    findOne: User.findOne,
    findByPk: User.findByPk,
    create: User.create,
    destroy: User.destroy
};

let server;
let baseUrl;
let usersStore = [];
let nextUserId = 1;

function makeToken(payload, options = {}) {
    return jwt.sign(payload, options.secret ?? process.env.JWT_SECRET, {
        algorithm: options.algorithm ?? "HS256",
        ...(options.noExp ? {} : { expiresIn: options.expiresIn ?? "1h" })
    });
}

function projectAttributes(record, attributes) {
    if (!Array.isArray(attributes)) {
        return record;
    }
    const projected = {};
    for (const attr of attributes) {
        projected[attr] = record[attr];
    }
    return projected;
}

function makeUserRecord(data) {
    const now = "2026-05-01T10:00:00.000Z";
    const record = {
        id: data.id ?? nextUserId++,
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        preferences: data.preferences ?? null,
        restrictions: data.restrictions ?? null,
        createdAt: data.createdAt ?? now,
        updatedAt: data.updatedAt ?? now,
        async update(changes) {
            const merged = {
                name: changes.name !== undefined ? changes.name : this.name,
                email: changes.email !== undefined ? changes.email : this.email,
                passwordHash: this.passwordHash,
                preferences:
                    changes.preferences !== undefined
                        ? changes.preferences
                        : this.preferences,
                restrictions:
                    changes.restrictions !== undefined
                        ? changes.restrictions
                        : this.restrictions
            };

            await User.build(merged).validate();

            if (changes.email !== undefined) {
                const duplicate = usersStore.find(
                    (u) => u.id !== this.id && u.email === changes.email
                );
                if (duplicate) {
                    const err = new Error("Duplicate entry");
                    err.name = "SequelizeUniqueConstraintError";
                    throw err;
                }
            }

            Object.assign(this, changes, {
                updatedAt: "2026-05-01T12:00:00.000Z"
            });
            return this;
        }
    };
    return record;
}

function seedUser(overrides = {}) {
    const record = makeUserRecord({
        name: overrides.name ?? "Utilizador Teste",
        email: overrides.email ?? `user${nextUserId}@example.com`,
        passwordHash: overrides.passwordHash ?? "$2b$12$fakehashforseededuser00000000000000000000000000000000",
        preferences: overrides.preferences ?? null,
        restrictions: overrides.restrictions ?? null
    });
    usersStore.push(record);
    return record;
}

test.before(async () => {
    await new Promise((resolve, reject) => {
        server = app.listen(0, "127.0.0.1", () => {
            const { port } = server.address();
            baseUrl = `http://127.0.0.1:${port}`;
            resolve();
        });
        server.once("error", reject);
    });
});

test.beforeEach(() => {
    usersStore = [];
    nextUserId = 1;

    sequelize.authenticate = async () => {};

    User.findOne = async ({ where } = {}) => {
        if (where && where.email !== undefined) {
            return usersStore.find((u) => u.email === where.email) || null;
        }
        return null;
    };

    User.findByPk = async (id, options = {}) => {
        const found = usersStore.find((u) => u.id === Number(id));
        if (!found) {
            return null;
        }
        return projectAttributes(found, options?.attributes);
    };

    User.create = async (data) => {
        await User.build({
            name: data.name,
            email: data.email,
            passwordHash: data.passwordHash,
            preferences: data.preferences ?? null,
            restrictions: data.restrictions ?? null
        }).validate();

        const duplicate = usersStore.find((u) => u.email === data.email);
        if (duplicate) {
            const err = new Error("Duplicate entry");
            err.name = "SequelizeUniqueConstraintError";
            throw err;
        }

        const record = makeUserRecord(data);
        usersStore.push(record);
        return record;
    };

    User.destroy = async ({ where } = {}) => {
        if (where && where.id !== undefined) {
            const before = usersStore.length;
            usersStore = usersStore.filter((u) => u.id !== Number(where.id));
            return before - usersStore.length;
        }
        return 0;
    };
});

test.after(async () => {
    sequelize.authenticate = originals.authenticate;
    User.findOne = originals.findOne;
    User.findByPk = originals.findByPk;
    User.create = originals.create;
    User.destroy = originals.destroy;

    if (server) {
        await new Promise((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        });
    }
});

test("GET /health (200 OK e 503 sem BD), /openapi.json e /api-docs respondem corretamente", async () => {
    const healthRes = await fetch(`${baseUrl}/health`);
    const healthBody = await healthRes.json();

    assert.equal(healthRes.status, 200);
    assert.deepEqual(healthBody, {
        service: "users-service",
        status: "OK"
    });
    assert.ok(healthRes.headers.get("x-request-id"));

    sequelize.authenticate = async () => {
        throw new Error("DB indisponível");
    };
    const failHealthRes = await fetch(`${baseUrl}/health`);
    const failHealthBody = await failHealthRes.json();
    assert.equal(failHealthRes.status, 503);
    assert.deepEqual(failHealthBody, {
        service: "users-service",
        status: "unavailable"
    });

    const openapiRes = await fetch(`${baseUrl}/openapi.json`);
    const openapiBody = await openapiRes.json();
    assert.equal(openapiRes.status, 200);
    assert.equal(openapiBody.openapi, "3.0.3");
    assert.ok(openapiBody.paths["/auth/register"]);
    assert.ok(openapiBody.paths["/users/me"]);

    const docsRes = await fetch(`${baseUrl}/api-docs/`);
    const docsHtml = await docsRes.text();
    assert.equal(docsRes.status, 200);
    assert.match(docsHtml, /Swagger UI/i);
});

test("POST /auth/register cria utilizador com email normalizado, password hash bcrypt e sem expor passwordHash", async () => {
    const password = "UmaPasswordSegura2026!";
    const res = await fetch(`${baseUrl}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: "  Ana Silva  ",
            email: "  ANA.Silva@Example.COM ",
            password
        })
    });
    const body = await res.json();

    assert.equal(res.status, 201);
    assert.equal(body.message, "Utilizador registado com sucesso.");
    assert.deepEqual(body.user, {
        id: 1,
        name: "Ana Silva",
        email: "ana.silva@example.com"
    });
    assert.equal("passwordHash" in body.user, false);

    assert.equal(usersStore.length, 1);
    assert.notEqual(usersStore[0].passwordHash, password);
    assert.equal(await bcrypt.compare(password, usersStore[0].passwordHash), true);
});

test("POST /auth/register devolve 400 para campos em falta, password inválida ou email inválido", async () => {
    const invalidPayloads = [
        {},
        { name: "   ", email: "ana@example.com", password: "UmaPasswordSegura2026!" },
        { name: "Ana", email: "   ", password: "UmaPasswordSegura2026!" },
        { name: "Ana", email: "ana@example.com" },
        { name: 123, email: "ana@example.com", password: "UmaPasswordSegura2026!" },
        { name: "Ana", email: "ana@example.com", password: "curta14chars!!" },
        { name: "Ana", email: "ana@example.com", password: "a".repeat(73) },
        { name: "Ana", email: "ana@example.com", password: "é".repeat(37) } // 37 chars = 74 UTF-8 bytes (> 72)
    ];

    for (const payload of invalidPayloads) {
        const res = await fetch(`${baseUrl}/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        assert.equal(res.status, 400);
    }

    // Email com formato inválido dispara SequelizeValidationError -> 400
    const badEmailRes = await fetch(`${baseUrl}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: "Ana",
            email: "email-sem-arroba",
            password: "UmaPasswordSegura2026!"
        })
    });
    const badEmailBody = await badEmailRes.json();
    assert.equal(badEmailRes.status, 400);
    assert.equal(badEmailBody.message, "Dados inválidos.");
});

test("POST /auth/register devolve 409 quando o email já existe (incluindo corrida com SequelizeUniqueConstraintError)", async () => {
    seedUser({ email: "duplicado@example.com" });

    const dupRes = await fetch(`${baseUrl}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: "Outro Nome",
            email: "  DUPLICADO@example.com ",
            password: "UmaPasswordSegura2026!"
        })
    });
    const dupBody = await dupRes.json();

    assert.equal(dupRes.status, 409);
    assert.equal(dupBody.message, "O email já está registado.");

    // Simular condição de corrida em que findOne não encontrou mas create lança SequelizeUniqueConstraintError
    User.findOne = async () => null;
    User.create = async () => {
        const err = new Error("Duplicate entry");
        err.name = "SequelizeUniqueConstraintError";
        throw err;
    };

    const raceRes = await fetch(`${baseUrl}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: "Outro Nome",
            email: "novo@example.com",
            password: "UmaPasswordSegura2026!"
        })
    });
    assert.equal(raceRes.status, 409);
});

test("POST /auth/login autentica utilizador, gera JWT HS256 válido para /users/me e rejeita credenciais inválidas", async () => {
    const password = "PasswordCorreta2026!";
    const passwordHash = await bcrypt.hash(password, 4);
    const seeded = seedUser({
        name: "Bruno Costa",
        email: "bruno@example.com",
        passwordHash,
        preferences: ["Rápidas"],
        restrictions: ["Glúten"]
    });

    // Login com sucesso (com espaços e maiúsculas no email)
    const okRes = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: "  BRUNO@example.com ",
            password
        })
    });
    const okBody = await okRes.json();

    assert.equal(okRes.status, 200);
    assert.equal(typeof okBody.token, "string");
    assert.deepEqual(okBody.user, {
        id: seeded.id,
        name: "Bruno Costa",
        email: "bruno@example.com"
    });

    const decoded = jwt.verify(okBody.token, process.env.JWT_SECRET, {
        algorithms: ["HS256"]
    });
    assert.equal(decoded.id, seeded.id);
    assert.equal(Number.isInteger(decoded.exp), true);

    // O token gerado no login permite aceder a GET /users/me
    const meRes = await fetch(`${baseUrl}/users/me`, {
        headers: { Authorization: `Bearer ${okBody.token}` }
    });
    const meBody = await meRes.json();
    assert.equal(meRes.status, 200);
    assert.equal(meBody.id, seeded.id);
    assert.equal("passwordHash" in meBody, false);

    // Password errada -> 401
    const wrongPassRes = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: "bruno@example.com",
            password: "PasswordErrada2026!"
        })
    });
    assert.equal(wrongPassRes.status, 401);

    // Email inexistente -> 401
    const unknownEmailRes = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: "inexistente@example.com",
            password
        })
    });
    assert.equal(unknownEmailRes.status, 401);

    // Dados inválidos (400): campos vazios, tipos errados ou password > 72 bytes
    for (const badPayload of [
        {},
        { email: "   ", password: "abc" },
        { email: "bruno@example.com", password: "" },
        { email: "bruno@example.com", password: "x".repeat(73) },
        { email: 123, password: "abc" }
    ]) {
        const badRes = await fetch(`${baseUrl}/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(badPayload)
        });
        assert.equal(badRes.status, 400);
    }
});

test("Rotas /users/me exigem JWT válido (401 sem token ou com token inválido) e isolam os dados por utilizador", async () => {
    const userA = seedUser({ name: "User A", email: "a@example.com" });
    const userB = seedUser({ name: "User B", email: "b@example.com" });

    const tokenA = makeToken({ id: userA.id });
    const badSecretToken = makeToken({ id: userA.id }, { secret: "wrong-secret" });
    const noExpToken = makeToken({ id: userA.id }, { noExp: true });

    for (const method of ["GET", "PATCH", "DELETE"]) {
        const noAuthRes = await fetch(`${baseUrl}/users/me`, { method });
        assert.equal(noAuthRes.status, 401);

        const badSecretRes = await fetch(`${baseUrl}/users/me`, {
            method,
            headers: { Authorization: `Bearer ${badSecretToken}` }
        });
        assert.equal(badSecretRes.status, 401);

        const noExpRes = await fetch(`${baseUrl}/users/me`, {
            method,
            headers: { Authorization: `Bearer ${noExpToken}` }
        });
        assert.equal(noExpRes.status, 401);
    }

    // User A apenas altera o seu próprio perfil; tentar passar id no body dá 400
    const tryChangeIdRes = await fetch(`${baseUrl}/users/me`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({ id: userB.id, name: "Tentativa" })
    });
    assert.equal(tryChangeIdRes.status, 400);

    const updateARes = await fetch(`${baseUrl}/users/me`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({ name: "User A Editado" })
    });
    assert.equal(updateARes.status, 200);
    assert.equal(usersStore.find((u) => u.id === userB.id).name, "User B");
});

test("GET, PATCH e DELETE /users/me gerem o perfil, validam campos (400/404/409) e eliminam a conta", async () => {
    const userA = seedUser({
        name: "Carla Dias",
        email: "carla@example.com",
        preferences: ["Sopas"],
        restrictions: null
    });
    seedUser({
        name: "Diogo",
        email: "diogo@example.com"
    });

    const tokenA = makeToken({ id: userA.id });
    const headersA = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenA}`
    };

    // GET /users/me -> 200
    const getRes = await fetch(`${baseUrl}/users/me`, { headers: headersA });
    const profile = await getRes.json();
    assert.equal(getRes.status, 200);
    assert.deepEqual(profile, {
        id: userA.id,
        name: "Carla Dias",
        email: "carla@example.com",
        preferences: ["Sopas"],
        restrictions: null,
        createdAt: userA.createdAt,
        updatedAt: userA.updatedAt
    });

    // PATCH /users/me válido (atualiza nome, email, preferences e restrictions)
    const patchRes = await fetch(`${baseUrl}/users/me`, {
        method: "PATCH",
        headers: headersA,
        body: JSON.stringify({
            name: "  Carla M. Dias ",
            email: "  CARLA.DIAS@example.com ",
            preferences: null,
            restrictions: ["Lactose", "Amendoim"]
        })
    });
    const updated = await patchRes.json();
    assert.equal(patchRes.status, 200);
    assert.equal(updated.name, "Carla M. Dias");
    assert.equal(updated.email, "carla.dias@example.com");
    assert.equal(updated.preferences, null);
    assert.deepEqual(updated.restrictions, ["Lactose", "Amendoim"]);
    assert.equal("passwordHash" in updated, false);

    // PATCH /users/me com email já pertencente a outro utilizador -> 409
    const conflictRes = await fetch(`${baseUrl}/users/me`, {
        method: "PATCH",
        headers: headersA,
        body: JSON.stringify({ email: "DIOGO@example.com" })
    });
    assert.equal(conflictRes.status, 409);

    // PATCH /users/me com dados inválidos -> 400
    const invalidUpdates = [
        {},
        ["array"],
        { password: "NovaPasswordSegura2026!" },
        { campoDesconhecido: "valor" },
        { name: "   " },
        { name: "a".repeat(101) },
        { email: "email-invalido" },
        { email: `${"a".repeat(250)}@ex.com` },
        { preferences: "nao-e-array" },
        { preferences: [""] },
        { restrictions: ["   "] },
        { restrictions: [123] }
    ];

    for (const invalidBody of invalidUpdates) {
        const badPatchRes = await fetch(`${baseUrl}/users/me`, {
            method: "PATCH",
            headers: headersA,
            body: JSON.stringify(invalidBody)
        });
        assert.equal(badPatchRes.status, 400);
    }

    // DELETE /users/me -> 204
    const delRes = await fetch(`${baseUrl}/users/me`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert.equal(delRes.status, 204);

    // Operações subsequentes com o mesmo token -> 404 (utilizador já não existe)
    const getAfterDel = await fetch(`${baseUrl}/users/me`, { headers: headersA });
    assert.equal(getAfterDel.status, 404);

    const patchAfterDel = await fetch(`${baseUrl}/users/me`, {
        method: "PATCH",
        headers: headersA,
        body: JSON.stringify({ name: "Fantasma" })
    });
    assert.equal(patchAfterDel.status, 404);

    const delAfterDel = await fetch(`${baseUrl}/users/me`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert.equal(delAfterDel.status, 404);
});

test("Valida modelo User e mascara erros internos inesperados com 500", async () => {
    assert.equal(User.getTableName(), "users");
    assert.equal(User.rawAttributes.email.unique, true);
    assert.deepEqual(User.rawAttributes.email.validate, { isEmail: true });
    assert.equal(User.rawAttributes.name.allowNull, false);
    assert.equal(User.rawAttributes.passwordHash.allowNull, false);

    const token = makeToken({ id: 1 });
    User.findByPk = async () => {
        throw new Error("Connection lost to sensitive-db-host");
    };

    const failUserRes = await fetch(`${baseUrl}/users/me`, {
        headers: { Authorization: `Bearer ${token}` }
    });
    const failUserBody = await failUserRes.json();
    assert.equal(failUserRes.status, 500);
    assert.deepEqual(failUserBody, { message: "Erro interno do servidor." });

    User.findOne = async () => {
        throw new Error("Connection lost to sensitive-db-host");
    };

    const failAuthRes = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: "test@example.com",
            password: "UmaPasswordSegura2026!"
        })
    });
    const failAuthBody = await failAuthRes.json();
    assert.equal(failAuthRes.status, 500);
    assert.deepEqual(failAuthBody, { message: "Erro interno do servidor." });
});
