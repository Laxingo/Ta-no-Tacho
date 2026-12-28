const { Op } = require("sequelize");
const sequelize = require("../config/db");
const { MealPlan, MealPlanItem } = require("../models");

const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"];
const MEAL_TYPE_ORDER = {
    breakfast: 1,
    lunch: 2,
    dinner: 3,
    snack: 4
};

const RECIPES_SERVICE_URL =
    process.env.RECIPES_SERVICE_URL || "http://localhost:3002";

function createHttpError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function ensurePlainObject(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function requirePlainObject(body) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw createHttpError(400, "Corpo do pedido inválido; esperado um objeto JSON.");
    }
    return body;
}

function parsePositiveInt(value, fieldName) {
    const validType =
        (typeof value === "number" && Number.isSafeInteger(value)) ||
        (typeof value === "string" && /^[1-9]\d*$/.test(value.trim()));

    if (!validType) {
        throw createHttpError(400, `${fieldName} deve ser um inteiro positivo.`);
    }

    const num = Number(value);
    if (!Number.isSafeInteger(num) || num <= 0) {
        throw createHttpError(400, `${fieldName} deve ser um inteiro positivo.`);
    }
    return num;
}

function parseDateOnly(value, fieldName) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
        throw createHttpError(
            400,
            `${fieldName} deve ser uma data válida no formato YYYY-MM-DD.`
        );
    }

    const normalized = value.trim();
    const [yearStr, monthStr, dayStr] = normalized.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);

    const utcDate = new Date(Date.UTC(year, month - 1, day));
    if (
        utcDate.getUTCFullYear() !== year ||
        utcDate.getUTCMonth() + 1 !== month ||
        utcDate.getUTCDate() !== day
    ) {
        throw createHttpError(
            400,
            `${fieldName} deve ser uma data válida no formato YYYY-MM-DD.`
        );
    }

    return normalized;
}

function parseTitle(value, { useDefaultIfOmitted = false } = {}) {
    if ((value === undefined || value === null) && useDefaultIfOmitted) {
        return "Plano Semanal";
    }
    if (typeof value !== "string") {
        throw createHttpError(400, "title tem de ser texto.");
    }
    const trimmed = value.trim();
    if (trimmed === "") {
        throw createHttpError(400, "title não pode estar vazio.");
    }
    if (trimmed.length > 150) {
        throw createHttpError(400, "title não pode ter mais de 150 caracteres.");
    }
    return trimmed;
}

function parseNotes(value) {
    if (value === undefined || value === null) return null;
    if (typeof value !== "string") {
        throw createHttpError(400, "notes tem de ser texto.");
    }
    const trimmed = value.trim();
    if (trimmed.length > 2000) {
        throw createHttpError(400, "notes não pode ter mais de 2000 caracteres.");
    }
    return trimmed === "" ? null : trimmed;
}

function parseMealType(value) {
    if (typeof value !== "string" || !MEAL_TYPES.includes(value)) {
        throw createHttpError(
            400,
            "mealType deve ser um de: breakfast, lunch, dinner, snack."
        );
    }
    return value;
}

function serializeRecord(record) {
    return record && typeof record.toJSON === "function" ? record.toJSON() : { ...record };
}

function sortMealPlanItems(items) {
    return [...items].sort((a, b) => {
        if (a.date !== b.date) {
            return String(a.date).localeCompare(String(b.date));
        }
        const orderA = MEAL_TYPE_ORDER[a.mealType] ?? 99;
        const orderB = MEAL_TYPE_ORDER[b.mealType] ?? 99;
        if (orderA !== orderB) {
            return orderA - orderB;
        }
        return (a.id || 0) - (b.id || 0);
    });
}

async function getAuthorizedPlanOrThrow(rawPlanId, rawUserId) {
    const id = parsePositiveInt(rawPlanId, "id");
    const userId = parsePositiveInt(rawUserId, "userId");

    const plan = await MealPlan.findByPk(id);
    if (!plan) {
        throw createHttpError(404, "Plano de refeições não encontrado.");
    }
    if (plan.userId !== userId) {
        throw createHttpError(
            403,
            "Não tens permissão para aceder a este plano de refeições."
        );
    }
    return plan;
}

/**
 * Lista os planos do utilizador autenticado ordenados por startDate DESC.
 * Filtro por contenção: quando startDate e/ou endDate são enviados na query,
 * devolve os planos contidos no intervalo (plan.startDate >= startDate e plan.endDate <= endDate).
 */
async function listMealPlans(rawUserId, query = {}) {
    const userId = parsePositiveInt(rawUserId, "userId");
    const safeQuery = ensurePlainObject(query);

    const startDate =
        safeQuery.startDate !== undefined
            ? parseDateOnly(safeQuery.startDate, "startDate")
            : null;
    const endDate =
        safeQuery.endDate !== undefined
            ? parseDateOnly(safeQuery.endDate, "endDate")
            : null;

    if (startDate && endDate && endDate < startDate) {
        throw createHttpError(400, "endDate deve ser igual ou posterior a startDate.");
    }

    const where = { userId };
    if (startDate) {
        where.startDate = { [Op.gte]: startDate };
    }
    if (endDate) {
        where.endDate = { [Op.lte]: endDate };
    }

    const plans = await MealPlan.findAll({
        where,
        order: [
            ["startDate", "DESC"],
            ["id", "DESC"]
        ]
    });

    return plans
        .filter((plan) => {
            if (plan.userId !== userId) return false;
            if (startDate && plan.startDate < startDate) return false;
            if (endDate && plan.endDate > endDate) return false;
            return true;
        })
        .sort((a, b) => {
            if (a.startDate !== b.startDate) {
                return String(b.startDate).localeCompare(String(a.startDate));
            }
            return (b.id || 0) - (a.id || 0);
        });
}

async function getMealPlanById(rawPlanId, rawUserId) {
    const plan = await getAuthorizedPlanOrThrow(rawPlanId, rawUserId);
    const items = await MealPlanItem.findAll({
        where: { mealPlanId: plan.id },
        order: [
            ["date", "ASC"],
            ["id", "ASC"]
        ]
    });

    const sortedItems = sortMealPlanItems(items).map(serializeRecord);
    return {
        ...serializeRecord(plan),
        items: sortedItems
    };
}

async function createMealPlan(rawUserId, body) {
    const userId = parsePositiveInt(rawUserId, "userId");
    const data = requirePlainObject(body);

    const title = parseTitle(data.title, { useDefaultIfOmitted: true });
    const startDate = parseDateOnly(data.startDate, "startDate");
    const endDate = parseDateOnly(data.endDate, "endDate");

    if (endDate < startDate) {
        throw createHttpError(400, "endDate deve ser igual ou posterior a startDate.");
    }

    const notes = parseNotes(data.notes);

    return MealPlan.create({
        userId,
        title,
        startDate,
        endDate,
        notes
    });
}

async function updateMealPlan(rawPlanId, rawUserId, body) {
    const plan = await getAuthorizedPlanOrThrow(rawPlanId, rawUserId);
    const data = requirePlainObject(body);

    const hasTitle = Object.hasOwn(data, "title");
    const hasStartDate = Object.hasOwn(data, "startDate");
    const hasEndDate = Object.hasOwn(data, "endDate");
    const hasNotes = Object.hasOwn(data, "notes");

    if (!hasTitle && !hasStartDate && !hasEndDate && !hasNotes) {
        throw createHttpError(
            400,
            "Envia pelo menos um campo (title, startDate, endDate ou notes) para atualizar."
        );
    }

    const nextTitle = hasTitle
        ? parseTitle(data.title, { useDefaultIfOmitted: false })
        : plan.title;
    const nextStartDate = hasStartDate
        ? parseDateOnly(data.startDate, "startDate")
        : plan.startDate;
    const nextEndDate = hasEndDate
        ? parseDateOnly(data.endDate, "endDate")
        : plan.endDate;
    const nextNotes = hasNotes ? parseNotes(data.notes) : plan.notes;

    if (nextEndDate < nextStartDate) {
        throw createHttpError(400, "endDate deve ser igual ou posterior a startDate.");
    }

    if (hasStartDate || hasEndDate) {
        const existingItems = await MealPlanItem.findAll({
            where: { mealPlanId: plan.id }
        });
        const hasOutOfBoundsItems = existingItems.some(
            (item) => item.date < nextStartDate || item.date > nextEndDate
        );
        if (hasOutOfBoundsItems) {
            throw createHttpError(
                409,
                "O novo intervalo de datas deixa refeições planeadas fora do plano."
            );
        }
    }

    plan.title = nextTitle;
    plan.startDate = nextStartDate;
    plan.endDate = nextEndDate;
    plan.notes = nextNotes;

    await plan.save();
    return plan;
}

async function deleteMealPlan(rawPlanId, rawUserId) {
    const plan = await getAuthorizedPlanOrThrow(rawPlanId, rawUserId);
    await sequelize.transaction(async (transaction) => {
        await MealPlanItem.destroy({ where: { mealPlanId: plan.id }, transaction });
        await plan.destroy({ transaction });
    });
}

async function addMealPlanItem(rawPlanId, rawUserId, body) {
    const plan = await getAuthorizedPlanOrThrow(rawPlanId, rawUserId);
    const data = requirePlainObject(body);

    const recipeId = parsePositiveInt(data.recipeId, "recipeId");
    const date = parseDateOnly(data.date, "date");
    if (date < plan.startDate || date > plan.endDate) {
        throw createHttpError(
            400,
            "date deve estar dentro do intervalo [startDate, endDate] do plano."
        );
    }

    const mealType = parseMealType(data.mealType);
    const servings =
        data.servings === undefined ? 1 : parsePositiveInt(data.servings, "servings");
    const notes = parseNotes(data.notes);

    const duplicate = await MealPlanItem.findOne({
        where: { mealPlanId: plan.id, date, mealType }
    });
    if (duplicate) {
        throw createHttpError(
            409,
            "Já existe uma refeição planeada para esta data e tipo de refeição neste plano."
        );
    }

    return MealPlanItem.create({
        mealPlanId: plan.id,
        recipeId,
        date,
        mealType,
        servings,
        notes
    });
}

async function updateMealPlanItem(rawPlanId, rawItemId, rawUserId, body) {
    const plan = await getAuthorizedPlanOrThrow(rawPlanId, rawUserId);
    const itemId = parsePositiveInt(rawItemId, "itemId");
    const data = requirePlainObject(body);

    const item = await MealPlanItem.findByPk(itemId);
    if (!item || item.mealPlanId !== plan.id) {
        throw createHttpError(404, "Refeição planeada não encontrada neste plano.");
    }

    const hasRecipeId = Object.hasOwn(data, "recipeId");
    const hasDate = Object.hasOwn(data, "date");
    const hasMealType = Object.hasOwn(data, "mealType");
    const hasServings = Object.hasOwn(data, "servings");
    const hasNotes = Object.hasOwn(data, "notes");

    if (!hasRecipeId && !hasDate && !hasMealType && !hasServings && !hasNotes) {
        throw createHttpError(
            400,
            "Envia pelo menos um campo (recipeId, date, mealType, servings ou notes) para atualizar."
        );
    }

    const nextRecipeId = hasRecipeId
        ? parsePositiveInt(data.recipeId, "recipeId")
        : item.recipeId;
    const nextDate = hasDate ? parseDateOnly(data.date, "date") : item.date;
    if (nextDate < plan.startDate || nextDate > plan.endDate) {
        throw createHttpError(
            400,
            "date deve estar dentro do intervalo [startDate, endDate] do plano."
        );
    }

    const nextMealType = hasMealType ? parseMealType(data.mealType) : item.mealType;
    const nextServings = hasServings
        ? parsePositiveInt(data.servings, "servings")
        : item.servings;
    const nextNotes = hasNotes ? parseNotes(data.notes) : item.notes;

    if (nextDate !== item.date || nextMealType !== item.mealType) {
        const duplicate = await MealPlanItem.findOne({
            where: {
                mealPlanId: plan.id,
                date: nextDate,
                mealType: nextMealType,
                id: { [Op.ne]: item.id }
            }
        });
        if (duplicate && duplicate.id !== item.id) {
            throw createHttpError(
                409,
                "Já existe uma refeição planeada para esta data e tipo de refeição neste plano."
            );
        }
    }

    item.recipeId = nextRecipeId;
    item.date = nextDate;
    item.mealType = nextMealType;
    item.servings = nextServings;
    item.notes = nextNotes;

    await item.save();
    return item;
}

async function deleteMealPlanItem(rawPlanId, rawItemId, rawUserId) {
    const plan = await getAuthorizedPlanOrThrow(rawPlanId, rawUserId);
    const itemId = parsePositiveInt(rawItemId, "itemId");

    const item = await MealPlanItem.findByPk(itemId);
    if (!item || item.mealPlanId !== plan.id) {
        throw createHttpError(404, "Refeição planeada não encontrada neste plano.");
    }

    await item.destroy();
}

async function getRecipe(recipeId) {
    let response;

    try {
        response = await fetch(
            `${RECIPES_SERVICE_URL}/recipes/${recipeId}`,
            { signal: AbortSignal.timeout(5000) }
        );
    } catch (error) {
        throw createHttpError(503, "Serviço de receitas indisponível.");
    }

    if (response.status === 404) {
        throw createHttpError(404, "Receita não encontrada.");
    }

    if (!response.ok) {
        throw createHttpError(503, "Serviço de receitas indisponível.");
    }

    const recipe = await response.json();

    if (!recipe || !Number.isFinite(recipe.servings) ||
        recipe.servings <= 0 || !Array.isArray(recipe.ingredients)) {
        throw createHttpError(503, "Dados da receita inválidos.");
    }

    return recipe;
}

async function getShoppingList(rawPlanId, rawUserId) {
    const plan = await getMealPlanById(rawPlanId, rawUserId);

    const entries = [];
    const recipes = new Map();

    for (const item of plan.items) {
        if (!recipes.has(item.recipeId)) {
            recipes.set(
                item.recipeId,
                await getRecipe(item.recipeId)
            );
        }

        entries.push({
            recipe: recipes.get(item.recipeId),
            servings: item.servings
        });
    }

    return {
        mealPlanId: plan.id,
        items: generateShoppingList(entries)
    };
}

function normalize(value) {
    return String(value ?? "")
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .trim()
        .toLowerCase();
}

function generateShoppingList(entries) {
    const result = new Map();

    const units = new Map([
        ["g", ["g", 1]],
        ["kg", ["g", 1000]],
        ["ml", ["ml", 1]],
        ["l", ["ml", 1000]],
        ["un", ["un", 1]],
        ["unidade", ["un", 1]],
        ["unidades", ["un", 1]]
    ]);

    for (const entry of entries) {
        for (const item of entry.recipe.ingredients) {

            const normalizedUnit = normalize(item.unit);

            const [unit, factor] = units.get(normalizedUnit)
                || [normalizedUnit, 1];

            const key = normalize(item.name) + "|" + unit;

            const quantity =
                (item.quantity * entry.servings
                    / entry.recipe.servings) * factor;

            if (!Number.isFinite(quantity) || quantity <= 0) {
                throw createHttpError(503, "Quantidade de ingrediente inválida.");
            }

            if (result.has(key)) {
                result.get(key).quantity += quantity;
            } else {
                result.set(key, {
                    key,
                    name: item.name,
                    unit,
                    quantity
                });
            }
        }
    }

    return [...result.values()].map(item => {
        if (item.unit === "g" && item.quantity >= 1000) {
            return {
                ...item,
                quantity: item.quantity / 1000,
                unit: "kg"
            };
        }

        if (item.unit === "ml" && item.quantity >= 1000) {
            return {
                ...item,
                quantity: item.quantity / 1000,
                unit: "l"
            };
        }

        return item;
    }).sort((a, b) => a.name.localeCompare(b.name, "pt"));
}

module.exports = {
    MEAL_TYPES,
    listMealPlans,
    getMealPlanById,
    createMealPlan,
    updateMealPlan,
    deleteMealPlan,
    addMealPlanItem,
    updateMealPlanItem,
    deleteMealPlanItem,
    getShoppingList
};
