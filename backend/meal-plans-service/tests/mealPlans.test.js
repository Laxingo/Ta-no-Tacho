const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = "meal-plans-service-test-secret";
}
process.env.DB_SSL_CA = "";
process.env.LOG_LEVEL = "silent";

const app = require("../main");
const sequelize = require("../config/db");
const { MealPlan, MealPlanItem } = require("../models");

if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = "meal-plans-service-test-secret";
}

const tokenUserA = jwt.sign({ id: 1 }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h"
});
const tokenUserB = jwt.sign({ id: 2 }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h"
});

const originals = {
    authenticate: sequelize.authenticate,
    transaction: sequelize.transaction,
    planFindAll: MealPlan.findAll,
    planFindByPk: MealPlan.findByPk,
    planCreate: MealPlan.create,
    itemFindAll: MealPlanItem.findAll,
    itemFindByPk: MealPlanItem.findByPk,
    itemFindOne: MealPlanItem.findOne,
    itemCreate: MealPlanItem.create,
    itemDestroy: MealPlanItem.destroy
};

let server;
let baseUrl;
let plansStore = [];
let itemsStore = [];
let nextPlanId = 1;
let nextItemId = 1;

function makePlanRecord(data) {
    const now = "2026-05-01T10:00:00.000Z";
    const record = {
        id: data.id ?? nextPlanId++,
        userId: data.userId,
        title: data.title ?? "Plano Semanal",
        startDate: data.startDate,
        endDate: data.endDate,
        notes: data.notes ?? null,
        createdAt: data.createdAt ?? now,
        updatedAt: data.updatedAt ?? now,
        async save() {
            this.updatedAt = "2026-05-01T12:00:00.000Z";
            return this;
        },
        async destroy() {
            plansStore = plansStore.filter((p) => p.id !== this.id);
        },
        toJSON() {
            return {
                id: this.id,
                userId: this.userId,
                title: this.title,
                startDate: this.startDate,
                endDate: this.endDate,
                notes: this.notes,
                createdAt: this.createdAt,
                updatedAt: this.updatedAt
            };
        }
    };
    return record;
}

function makeItemRecord(data) {
    const now = "2026-05-01T10:00:00.000Z";
    const record = {
        id: data.id ?? nextItemId++,
        mealPlanId: data.mealPlanId,
        recipeId: data.recipeId,
        date: data.date,
        mealType: data.mealType,
        servings: data.servings ?? 1,
        notes: data.notes ?? null,
        createdAt: data.createdAt ?? now,
        updatedAt: data.updatedAt ?? now,
        async save() {
            this.updatedAt = "2026-05-01T12:00:00.000Z";
            return this;
        },
        async destroy() {
            itemsStore = itemsStore.filter((i) => i.id !== this.id);
        },
        toJSON() {
            return {
                id: this.id,
                mealPlanId: this.mealPlanId,
                recipeId: this.recipeId,
                date: this.date,
                mealType: this.mealType,
                servings: this.servings,
                notes: this.notes,
                createdAt: this.createdAt,
                updatedAt: this.updatedAt
            };
        }
    };
    return record;
}

test.before(async () => {
    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
            const { port } = server.address();
            baseUrl = `http://127.0.0.1:${port}`;
            resolve();
        });
    });
});

test.beforeEach(() => {
    plansStore = [];
    itemsStore = [];
    nextPlanId = 1;
    nextItemId = 1;

    sequelize.authenticate = async () => {};
    sequelize.transaction = async (callback) => callback({});

    MealPlan.findAll = async ({ where } = {}) => {
        return plansStore.filter((p) => {
            if (where && where.userId !== undefined && p.userId !== where.userId) {
                return false;
            }
            return true;
        });
    };

    MealPlan.findByPk = async (id) => {
        return plansStore.find((p) => p.id === Number(id)) || null;
    };

    MealPlan.create = async (data) => {
        const record = makePlanRecord(data);
        plansStore.push(record);
        return record;
    };

    MealPlanItem.findAll = async ({ where } = {}) => {
        return itemsStore.filter((item) => {
            if (
                where &&
                where.mealPlanId !== undefined &&
                item.mealPlanId !== where.mealPlanId
            ) {
                return false;
            }
            return true;
        });
    };

    MealPlanItem.findByPk = async (id) => {
        return itemsStore.find((i) => i.id === Number(id)) || null;
    };

    MealPlanItem.findOne = async ({ where } = {}) => {
        return (
            itemsStore.find(
                (i) =>
                    i.mealPlanId === where.mealPlanId &&
                    i.date === where.date &&
                    i.mealType === where.mealType
            ) || null
        );
    };

    MealPlanItem.create = async (data) => {
        const duplicate = itemsStore.find(
            (i) =>
                i.mealPlanId === data.mealPlanId &&
                i.date === data.date &&
                i.mealType === data.mealType
        );
        if (duplicate) {
            const err = new Error("Duplicate entry");
            err.name = "SequelizeUniqueConstraintError";
            throw err;
        }
        const record = makeItemRecord(data);
        itemsStore.push(record);
        return record;
    };

    MealPlanItem.destroy = async ({ where } = {}) => {
        if (where && where.mealPlanId !== undefined) {
            const before = itemsStore.length;
            itemsStore = itemsStore.filter((i) => i.mealPlanId !== where.mealPlanId);
            return before - itemsStore.length;
        }
        return 0;
    };
});

test.after(async () => {
    sequelize.authenticate = originals.authenticate;
    sequelize.transaction = originals.transaction;
    MealPlan.findAll = originals.planFindAll;
    MealPlan.findByPk = originals.planFindByPk;
    MealPlan.create = originals.planCreate;
    MealPlanItem.findAll = originals.itemFindAll;
    MealPlanItem.findByPk = originals.itemFindByPk;
    MealPlanItem.findOne = originals.itemFindOne;
    MealPlanItem.create = originals.itemCreate;
    MealPlanItem.destroy = originals.itemDestroy;

    if (server) {
        await new Promise((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        });
    }
});

test("GET /health -> 200 com status OK e 503 quando a BD falha", async () => {
    const okRes = await fetch(`${baseUrl}/health`);
    const okBody = await okRes.json();
    assert.equal(okRes.status, 200);
    assert.deepEqual(okBody, { service: "meal-plans-service", status: "OK" });

    sequelize.authenticate = async () => {
        throw new Error("DB down");
    };
    const failRes = await fetch(`${baseUrl}/health`);
    const failBody = await failRes.json();
    assert.equal(failRes.status, 503);
    assert.deepEqual(failBody, { service: "meal-plans-service", status: "unavailable" });
});

test("GET /docs -> 200 (Swagger UI pública) e rota inexistente -> 404", async () => {
    const docsRes = await fetch(`${baseUrl}/docs/`);
    const docsHtml = await docsRes.text();
    assert.equal(docsRes.status, 200);
    assert.match(docsHtml, /Swagger UI/i);

    const notFoundRes = await fetch(`${baseUrl}/rota-inexistente`);
    assert.equal(notFoundRes.status, 404);
});

test("401 quando falta token ou o token é inválido", async () => {
    const noTokenRes = await fetch(`${baseUrl}/meal-plans`);
    assert.equal(noTokenRes.status, 401);

    const wrongSecretToken = jwt.sign({ id: 1 }, "wrong-secret", {
        algorithm: "HS256",
        expiresIn: "1h"
    });
    const badTokenRes = await fetch(`${baseUrl}/meal-plans`, {
        headers: { Authorization: `Bearer ${wrongSecretToken}` }
    });
    assert.equal(badTokenRes.status, 401);
});

test("POST e GET /meal-plans: cria planos (userId do JWT), filtra por datas e ordena por startDate desc", async () => {
    // Criar 2 planos para utilizador A e 1 para utilizador B
    const createRes1 = await fetch(`${baseUrl}/meal-plans`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenUserA}`
        },
        body: JSON.stringify({
            userId: 999, // deve ser ignorado, usando userId=1 do JWT
            startDate: "2026-05-04",
            endDate: "2026-05-10",
            notes: "  Semana 1  "
        })
    });
    const plan1 = await createRes1.json();
    assert.equal(createRes1.status, 201);
    assert.equal(plan1.userId, 1);
    assert.equal(plan1.title, "Plano Semanal");
    assert.equal(plan1.notes, "Semana 1");

    const createRes2 = await fetch(`${baseUrl}/meal-plans`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenUserA}`
        },
        body: JSON.stringify({
            title: "Plano Junho",
            startDate: "2026-06-01",
            endDate: "2026-06-07"
        })
    });
    assert.equal(createRes2.status, 201);

    const createUserB = await fetch(`${baseUrl}/meal-plans`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenUserB}`
        },
        body: JSON.stringify({
            title: "Plano Privado B",
            startDate: "2026-05-15",
            endDate: "2026-05-20"
        })
    });
    assert.equal(createUserB.status, 201);

    // Listar planos do utilizador A -> apenas os 2 planos de A, ordenados por startDate DESC
    const listRes = await fetch(`${baseUrl}/meal-plans`, {
        headers: { Authorization: `Bearer ${tokenUserA}` }
    });
    const plans = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(plans.length, 2);
    assert.equal(plans[0].startDate, "2026-06-01");
    assert.equal(plans[1].startDate, "2026-05-04");

    // Filtrar por intervalo de Maio
    const filteredRes = await fetch(
        `${baseUrl}/meal-plans?startDate=2026-05-01&endDate=2026-05-31`,
        { headers: { Authorization: `Bearer ${tokenUserA}` } }
    );
    const filteredPlans = await filteredRes.json();
    assert.equal(filteredRes.status, 200);
    assert.equal(filteredPlans.length, 1);
    assert.equal(filteredPlans[0].id, plan1.id);
});

test("CRUD completo de itens e GET /meal-plans/:id com ordenação por data asc e ordem lógica de mealType", async () => {
    const planRes = await fetch(`${baseUrl}/meal-plans`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenUserA}`
        },
        body: JSON.stringify({
            title: "Plano Ordenado",
            startDate: "2026-05-04",
            endDate: "2026-05-10"
        })
    });
    const plan = await planRes.json();

    // Inserir itens fora de ordem cronológica/refeição
    const itemsToCreate = [
        { recipeId: 30, date: "2026-05-05", mealType: "dinner", servings: 2 },
        { recipeId: 10, date: "2026-05-05", mealType: "breakfast" },
        { recipeId: 40, date: "2026-05-04", mealType: "snack", notes: " Fruta " },
        { recipeId: 20, date: "2026-05-05", mealType: "lunch", servings: 4 }
    ];

    const createdItems = [];
    for (const payload of itemsToCreate) {
        const res = await fetch(`${baseUrl}/meal-plans/${plan.id}/items`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${tokenUserA}`
            },
            body: JSON.stringify(payload)
        });
        assert.equal(res.status, 201);
        createdItems.push(await res.json());
    }

    assert.equal(createdItems[1].servings, 1);
    assert.equal(createdItems[2].notes, "Fruta");

    // GET /meal-plans/:id -> verifica ordenação (2026-05-04 snack, depois 2026-05-05 breakfast, lunch, dinner)
    const detailRes = await fetch(`${baseUrl}/meal-plans/${plan.id}`, {
        headers: { Authorization: `Bearer ${tokenUserA}` }
    });
    const detail = await detailRes.json();
    assert.equal(detailRes.status, 200);
    assert.deepEqual(
        detail.items.map((i) => `${i.date}:${i.mealType}`),
        [
            "2026-05-04:snack",
            "2026-05-05:breakfast",
            "2026-05-05:lunch",
            "2026-05-05:dinner"
        ]
    );

    // PUT /meal-plans/:id/items/:itemId -> atualizar item
    const itemToUpdate = createdItems[0];
    const updateItemRes = await fetch(
        `${baseUrl}/meal-plans/${plan.id}/items/${itemToUpdate.id}`,
        {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${tokenUserA}`
            },
            body: JSON.stringify({ servings: 3, recipeId: 99, notes: "Dose ajustada" })
        }
    );
    const updatedItem = await updateItemRes.json();
    assert.equal(updateItemRes.status, 200);
    assert.equal(updatedItem.servings, 3);
    assert.equal(updatedItem.recipeId, 99);
    assert.equal(updatedItem.notes, "Dose ajustada");

    // PUT /meal-plans/:id -> atualizar título e alargar intervalo
    const updatePlanRes = await fetch(`${baseUrl}/meal-plans/${plan.id}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenUserA}`
        },
        body: JSON.stringify({ title: "Plano Atualizado", endDate: "2026-05-12" })
    });
    const updatedPlan = await updatePlanRes.json();
    assert.equal(updatePlanRes.status, 200);
    assert.equal(updatedPlan.title, "Plano Atualizado");
    assert.equal(updatedPlan.endDate, "2026-05-12");

    // DELETE /meal-plans/:id/items/:itemId -> remover 1 item
    const delItemRes = await fetch(
        `${baseUrl}/meal-plans/${plan.id}/items/${itemToUpdate.id}`,
        {
            method: "DELETE",
            headers: { Authorization: `Bearer ${tokenUserA}` }
        }
    );
    assert.equal(delItemRes.status, 204);
    assert.equal(itemsStore.length, 3);
});

test("400 para datas inválidas, endDate < startDate, date fora do plano, mealType inválido e servings/recipeId inválidos", async () => {
    const authHeaders = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenUserA}`
    };

    // Data inexistente no calendário
    const badDateRes = await fetch(`${baseUrl}/meal-plans`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ startDate: "2026-02-30", endDate: "2026-03-05" })
    });
    assert.equal(badDateRes.status, 400);

    // endDate < startDate
    const invertedRes = await fetch(`${baseUrl}/meal-plans`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ startDate: "2026-05-10", endDate: "2026-05-04" })
    });
    assert.equal(invertedRes.status, 400);

    // Criar plano válido para testar validações de itens
    const planRes = await fetch(`${baseUrl}/meal-plans`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ startDate: "2026-05-04", endDate: "2026-05-10" })
    });
    const plan = await planRes.json();

    // date fora de [startDate, endDate]
    const outOfRangeRes = await fetch(`${baseUrl}/meal-plans/${plan.id}/items`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
            recipeId: 5,
            date: "2026-05-11",
            mealType: "lunch"
        })
    });
    assert.equal(outOfRangeRes.status, 400);

    // mealType inválido
    const badMealTypeRes = await fetch(`${baseUrl}/meal-plans/${plan.id}/items`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
            recipeId: 5,
            date: "2026-05-06",
            mealType: "brunch"
        })
    });
    assert.equal(badMealTypeRes.status, 400);

    // recipeId <= 0
    const badRecipeRes = await fetch(`${baseUrl}/meal-plans/${plan.id}/items`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
            recipeId: 0,
            date: "2026-05-06",
            mealType: "lunch"
        })
    });
    assert.equal(badRecipeRes.status, 400);

    // servings <= 0
    const badServingsRes = await fetch(`${baseUrl}/meal-plans/${plan.id}/items`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
            recipeId: 5,
            date: "2026-05-06",
            mealType: "lunch",
            servings: -2
        })
    });
    assert.equal(badServingsRes.status, 400);

    // ID não numérico
    const nonNumericIdRes = await fetch(`${baseUrl}/meal-plans/abc`, {
        headers: { Authorization: `Bearer ${tokenUserA}` }
    });
    assert.equal(nonNumericIdRes.status, 400);
});

test("403 quando utilizador B tenta ler, editar ou apagar plano e itens do utilizador A", async () => {
    const headersA = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenUserA}`
    };
    const headersB = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenUserB}`
    };

    const planRes = await fetch(`${baseUrl}/meal-plans`, {
        method: "POST",
        headers: headersA,
        body: JSON.stringify({ startDate: "2026-05-04", endDate: "2026-05-10" })
    });
    const plan = await planRes.json();

    const itemRes = await fetch(`${baseUrl}/meal-plans/${plan.id}/items`, {
        method: "POST",
        headers: headersA,
        body: JSON.stringify({ recipeId: 12, date: "2026-05-05", mealType: "lunch" })
    });
    const item = await itemRes.json();

    assert.equal(
        (await fetch(`${baseUrl}/meal-plans/${plan.id}`, { headers: headersB })).status,
        403
    );
    assert.equal(
        (
            await fetch(`${baseUrl}/meal-plans/${plan.id}`, {
                method: "PUT",
                headers: headersB,
                body: JSON.stringify({ title: "Hack" })
            })
        ).status,
        403
    );
    assert.equal(
        (
            await fetch(`${baseUrl}/meal-plans/${plan.id}/items`, {
                method: "POST",
                headers: headersB,
                body: JSON.stringify({
                    recipeId: 15,
                    date: "2026-05-06",
                    mealType: "dinner"
                })
            })
        ).status,
        403
    );
    assert.equal(
        (
            await fetch(`${baseUrl}/meal-plans/${plan.id}/items/${item.id}`, {
                method: "PUT",
                headers: headersB,
                body: JSON.stringify({ servings: 5 })
            })
        ).status,
        403
    );
    assert.equal(
        (
            await fetch(`${baseUrl}/meal-plans/${plan.id}/items/${item.id}`, {
                method: "DELETE",
                headers: headersB
            })
        ).status,
        403
    );
    assert.equal(
        (
            await fetch(`${baseUrl}/meal-plans/${plan.id}`, {
                method: "DELETE",
                headers: headersB
            })
        ).status,
        403
    );
});

test("404 para plano inexistente e para itemId pertencente a outro plano", async () => {
    const headersA = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenUserA}`
    };

    // Plano inexistente
    const missingPlanRes = await fetch(`${baseUrl}/meal-plans/999`, {
        headers: headersA
    });
    assert.equal(missingPlanRes.status, 404);

    // Dois planos do mesmo utilizador A; tentar editar/apagar item do plano 2 através da rota do plano 1
    const plan1 = await (
        await fetch(`${baseUrl}/meal-plans`, {
            method: "POST",
            headers: headersA,
            body: JSON.stringify({ startDate: "2026-05-04", endDate: "2026-05-10" })
        })
    ).json();

    const plan2 = await (
        await fetch(`${baseUrl}/meal-plans`, {
            method: "POST",
            headers: headersA,
            body: JSON.stringify({ startDate: "2026-06-01", endDate: "2026-06-07" })
        })
    ).json();

    const itemPlan2 = await (
        await fetch(`${baseUrl}/meal-plans/${plan2.id}/items`, {
            method: "POST",
            headers: headersA,
            body: JSON.stringify({ recipeId: 7, date: "2026-06-02", mealType: "lunch" })
        })
    ).json();

    const crossPutRes = await fetch(
        `${baseUrl}/meal-plans/${plan1.id}/items/${itemPlan2.id}`,
        {
            method: "PUT",
            headers: headersA,
            body: JSON.stringify({ servings: 2 })
        }
    );
    assert.equal(crossPutRes.status, 404);

    const crossDeleteRes = await fetch(
        `${baseUrl}/meal-plans/${plan1.id}/items/${itemPlan2.id}`,
        {
            method: "DELETE",
            headers: headersA
        }
    );
    assert.equal(crossDeleteRes.status, 404);
});

test("409 para slot duplicado (mealPlanId, date, mealType) e redução de intervalo com itens fora de alcance", async () => {
    const headersA = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenUserA}`
    };

    const plan = await (
        await fetch(`${baseUrl}/meal-plans`, {
            method: "POST",
            headers: headersA,
            body: JSON.stringify({ startDate: "2026-05-04", endDate: "2026-05-10" })
        })
    ).json();

    const firstItemRes = await fetch(`${baseUrl}/meal-plans/${plan.id}/items`, {
        method: "POST",
        headers: headersA,
        body: JSON.stringify({ recipeId: 10, date: "2026-05-10", mealType: "dinner" })
    });
    assert.equal(firstItemRes.status, 201);

    // Tentar adicionar segunda receita no mesmo bloco (date + mealType)
    const dupRes = await fetch(`${baseUrl}/meal-plans/${plan.id}/items`, {
        method: "POST",
        headers: headersA,
        body: JSON.stringify({ recipeId: 22, date: "2026-05-10", mealType: "dinner" })
    });
    assert.equal(dupRes.status, 409);

    // Tentar encurtar endDate para 2026-05-08 deixando o item de 2026-05-10 fora do plano
    const shrinkRes = await fetch(`${baseUrl}/meal-plans/${plan.id}`, {
        method: "PUT",
        headers: headersA,
        body: JSON.stringify({ endDate: "2026-05-08" })
    });
    assert.equal(shrinkRes.status, 409);
});

test("DELETE /meal-plans/:id elimina o plano e os respetivos itens em cascata", async () => {
    const headersA = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenUserA}`
    };

    const plan1 = await (
        await fetch(`${baseUrl}/meal-plans`, {
            method: "POST",
            headers: headersA,
            body: JSON.stringify({ startDate: "2026-05-04", endDate: "2026-05-10" })
        })
    ).json();

    const plan2 = await (
        await fetch(`${baseUrl}/meal-plans`, {
            method: "POST",
            headers: headersA,
            body: JSON.stringify({ startDate: "2026-06-01", endDate: "2026-06-07" })
        })
    ).json();

    await fetch(`${baseUrl}/meal-plans/${plan1.id}/items`, {
        method: "POST",
        headers: headersA,
        body: JSON.stringify({ recipeId: 1, date: "2026-05-04", mealType: "breakfast" })
    });
    await fetch(`${baseUrl}/meal-plans/${plan1.id}/items`, {
        method: "POST",
        headers: headersA,
        body: JSON.stringify({ recipeId: 2, date: "2026-05-05", mealType: "lunch" })
    });
    await fetch(`${baseUrl}/meal-plans/${plan2.id}/items`, {
        method: "POST",
        headers: headersA,
        body: JSON.stringify({ recipeId: 3, date: "2026-06-02", mealType: "dinner" })
    });

    assert.equal(itemsStore.length, 3);

    const deleteRes = await fetch(`${baseUrl}/meal-plans/${plan1.id}`, {
        method: "DELETE",
        headers: headersA
    });
    assert.equal(deleteRes.status, 204);

    // Plano 1 e os seus 2 itens desapareceram; o item do Plano 2 mantém-se intacto
    const getDeletedRes = await fetch(`${baseUrl}/meal-plans/${plan1.id}`, {
        headers: headersA
    });
    assert.equal(getDeletedRes.status, 404);
    assert.equal(itemsStore.length, 1);
    assert.equal(itemsStore[0].mealPlanId, plan2.id);
});

test("Valida metadados de BD (ON DELETE CASCADE e índice único) e tratamento de JSON malformado, updates parciais e erros 500", async () => {
    // 1. Verificar FK ON DELETE CASCADE e restrição única (mealPlanId, date, mealType) no modelo Sequelize
    assert.equal(MealPlanItem.rawAttributes.mealPlanId.onDelete, "CASCADE");
    assert.equal(MealPlanItem.rawAttributes.mealPlanId.references.model, "meal_plans");
    assert.equal(MealPlan.associations.items.options.onDelete, "CASCADE");
    const hasUniqueSlotIndex = MealPlanItem.options.indexes.some(
        (idx) =>
            idx.unique === true &&
            JSON.stringify(idx.fields) === JSON.stringify(["mealPlanId", "date", "mealType"])
    );
    assert.equal(hasUniqueSlotIndex, true);

    const headersA = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenUserA}`
    };

    // 2. JSON malformado -> 400 sem expor stack trace
    const malformedRes = await fetch(`${baseUrl}/meal-plans`, {
        method: "POST",
        headers: headersA,
        body: '{"startDate": "2026-05-04",'
    });
    const malformedBody = await malformedRes.json();
    assert.equal(malformedRes.status, 400);
    assert.equal(malformedBody.message, "JSON malformado.");

    // 3. Corpo JSON não-objeto (array) -> 400
    const arrayBodyRes = await fetch(`${baseUrl}/meal-plans`, {
        method: "POST",
        headers: headersA,
        body: JSON.stringify([{ startDate: "2026-05-04", endDate: "2026-05-10" }])
    });
    assert.equal(arrayBodyRes.status, 400);

    // 4. Update parcial de plano com novo endDate < startDate guardado -> 400
    const plan = await (
        await fetch(`${baseUrl}/meal-plans`, {
            method: "POST",
            headers: headersA,
            body: JSON.stringify({ startDate: "2026-05-04", endDate: "2026-05-10" })
        })
    ).json();

    const badPartialPlanUpdate = await fetch(`${baseUrl}/meal-plans/${plan.id}`, {
        method: "PUT",
        headers: headersA,
        body: JSON.stringify({ endDate: "2026-05-01" })
    });
    assert.equal(badPartialPlanUpdate.status, 400);

    // 5. Filtro por contenção exclui plano que extravasa o intervalo pedido
    const narrowFilterRes = await fetch(
        `${baseUrl}/meal-plans?startDate=2026-05-05&endDate=2026-05-10`,
        { headers: { Authorization: `Bearer ${tokenUserA}` } }
    );
    assert.deepEqual(await narrowFilterRes.json(), []);

    // 6. PUT de item mantendo o próprio slot (200) vs colidindo com outro item (409)
    const item1 = await (
        await fetch(`${baseUrl}/meal-plans/${plan.id}/items`, {
            method: "POST",
            headers: headersA,
            body: JSON.stringify({ recipeId: 10, date: "2026-05-05", mealType: "lunch" })
        })
    ).json();
    await fetch(`${baseUrl}/meal-plans/${plan.id}/items`, {
        method: "POST",
        headers: headersA,
        body: JSON.stringify({ recipeId: 11, date: "2026-05-05", mealType: "dinner" })
    });

    const selfSlotPut = await fetch(
        `${baseUrl}/meal-plans/${plan.id}/items/${item1.id}`,
        {
            method: "PUT",
            headers: headersA,
            body: JSON.stringify({ date: "2026-05-05", mealType: "lunch", servings: 3 })
        }
    );
    assert.equal(selfSlotPut.status, 200);

    const collideSlotPut = await fetch(
        `${baseUrl}/meal-plans/${plan.id}/items/${item1.id}`,
        {
            method: "PUT",
            headers: headersA,
            body: JSON.stringify({ mealType: "dinner" })
        }
    );
    assert.equal(collideSlotPut.status, 409);

    // 7. Erro inesperado 500 não expõe stack trace nem segredos
    const originalConsoleError = console.error;
    console.error = () => {};
    try {
        MealPlan.findAll = async () => {
            throw new Error("DB connection failed: password=super_secret");
        };
        const internalErrRes = await fetch(`${baseUrl}/meal-plans`, {
            headers: { Authorization: `Bearer ${tokenUserA}` }
        });
        const internalErrBody = await internalErrRes.json();
        assert.equal(internalErrRes.status, 500);
        assert.deepEqual(internalErrBody, { message: "Erro interno." });
    } finally {
        console.error = originalConsoleError;
    }
});
