const { Op } = require("sequelize");
const Recipe = require("../models/recipe");
const {
    HttpError,
    validateRecipe,
    recipeId,
    validateFilters,
    matchesFilters
} = require("./recipeValidation");

async function getById(id) {
    const recipe = await Recipe.findByPk(recipeId(id));
    if (!recipe) throw new HttpError(404, "Receita não encontrada.");
    return recipe;
}

async function listRecipes(query) {
    const filters = validateFilters(query);
    const where = filters.maxPrepTime ? { prepTime: { [Op.lte]: filters.maxPrepTime } } : {};
    const recipes = await Recipe.findAll({ where, order: [["id", "ASC"]] });
    return recipes.filter((recipe) => matchesFilters(recipe, filters));
}

async function create(input, authorId) {
    return Recipe.create({ ...validateRecipe(input), authorId });
}

function requireAuthor(recipe, authorId) {
    if (recipe.authorId !== authorId)
        throw new HttpError(403, "Só o autor pode alterar a receita.");
}

async function update(id, input, authorId) {
    const recipe = await getById(id);
    requireAuthor(recipe, authorId);
    return recipe.update(validateRecipe({ ...recipe.toJSON(), ...input }));
}

async function remove(id, authorId) {
    const recipe = await getById(id);
    requireAuthor(recipe, authorId);
    await recipe.destroy();
}

module.exports = { getById, listRecipes, create, update, remove };
