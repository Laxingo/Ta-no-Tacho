const recipeService = require("../services/recipeService");

async function list(req, res) {
    const recipes = await recipeService.listRecipes(req.query);
    return res.json(recipes);
}

async function get(req, res) {
    const recipe = await recipeService.getById(req.params.id);
    return res.json(recipe);
}

async function create(req, res) {
    const recipe = await recipeService.create(req.body, req.userId);
    return res.status(201).json(recipe);
}

async function update(req, res) {
    const recipe = await recipeService.update(req.params.id, req.body, req.userId);
    return res.json(recipe);
}

async function remove(req, res) {
    await recipeService.remove(req.params.id, req.userId);
    return res.sendStatus(204);
}

module.exports = { list, get, create, update, remove };