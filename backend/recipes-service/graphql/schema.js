const { buildSchema } = require("graphql");
const { getById, listRecipes } = require("../services/recipeService");

const schema = buildSchema(`
    type Ingredient { name: String!, quantity: Float!, unit: String! }
    type Recipe {
        id: ID!
        authorId: Int!
        title: String!
        description: String!
        imageUrl: String
        ingredients: [Ingredient!]!
        steps: [String!]!
        prepTime: Int!
        servings: Int!
        categories: [String!]!
        restrictions: [String!]!
    }
    type Query {
        recipe(id: ID!): Recipe
        recipes(ingredient: String, maxPrepTime: Int, restriction: String): [Recipe!]!
    }
`);

const rootValue = {
    recipe: ({ id }) => getById(id),
    recipes: (filters) => listRecipes(filters)
};

module.exports = { schema, rootValue };
