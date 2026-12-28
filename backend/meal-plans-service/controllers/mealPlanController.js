const mealPlanService = require("../services/mealPlanService");

function resolveUserId(req) {
    return req.user?.id ?? req.userId;
}

async function list(req, res, next) {
    try {
        const plans = await mealPlanService.listMealPlans(resolveUserId(req), req.query);
        return res.status(200).json(plans);
    } catch (error) {
        return next(error);
    }
}

async function getById(req, res, next) {
    try {
        const plan = await mealPlanService.getMealPlanById(
            req.params.id,
            resolveUserId(req)
        );
        return res.status(200).json(plan);
    } catch (error) {
        return next(error);
    }
}

async function create(req, res, next) {
    try {
        const plan = await mealPlanService.createMealPlan(resolveUserId(req), req.body);
        return res.status(201).json(plan);
    } catch (error) {
        return next(error);
    }
}

async function update(req, res, next) {
    try {
        const plan = await mealPlanService.updateMealPlan(
            req.params.id,
            resolveUserId(req),
            req.body
        );
        return res.status(200).json(plan);
    } catch (error) {
        return next(error);
    }
}

async function remove(req, res, next) {
    try {
        await mealPlanService.deleteMealPlan(req.params.id, resolveUserId(req));
        return res.status(204).send();
    } catch (error) {
        return next(error);
    }
}

async function addItem(req, res, next) {
    try {
        const item = await mealPlanService.addMealPlanItem(
            req.params.id,
            resolveUserId(req),
            req.body
        );
        return res.status(201).json(item);
    } catch (error) {
        return next(error);
    }
}

async function updateItem(req, res, next) {
    try {
        const item = await mealPlanService.updateMealPlanItem(
            req.params.id,
            req.params.itemId,
            resolveUserId(req),
            req.body
        );
        return res.status(200).json(item);
    } catch (error) {
        return next(error);
    }
}

async function removeItem(req, res, next) {
    try {
        await mealPlanService.deleteMealPlanItem(
            req.params.id,
            req.params.itemId,
            resolveUserId(req)
        );
        return res.status(204).send();
    } catch (error) {
        return next(error);
    }
}

async function getShoppingList(req, res, next) {
    try {
        const shoppingList = await mealPlanService.getShoppingList(
            req.params.id,
            resolveUserId(req)
        );

        return res.status(200).json(shoppingList);

    } catch (error) {
        return next(error);
    }
}

module.exports = {
    list,
    getById,
    create,
    update,
    remove,
    addItem,
    updateItem,
    removeItem,
    getShoppingList
};
