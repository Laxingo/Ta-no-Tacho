require("dotenv").config();
const logger = require("./config/logger");
const requestLogger = require("./middlewares/requestLogger");
const express = require("express");
const { graphql } = require("graphql");
const swagger = require("swagger-ui-express");
const sequelize = require("./config/db");
const { DataTypes } = require("sequelize");
const routes = require("./routes/recipeRoutes");
const { schema, rootValue } = require("./graphql/schema");
const openapi = require("./docs/swagger.json");

const app = express();
app.use(requestLogger);
app.use(express.json({ limit: "1mb" }));
app.use("/recipes", routes);
app.use("/api-docs", swagger.serve, swagger.setup(openapi));
app.get("/openapi.json", (req, res) => res.json(openapi));
app.get("/health", async (req, res) => {
    try {
        await sequelize.authenticate();
        logger.info({ service: "recipes-service", status: "OK" });
        res.json({ service: "recipes-service", status: "OK" });
    } catch (error) {
        logger.error({ service: "recipes-service", status: "unavailable" });
        res.status(503).json({ service: "recipes-service", status: "unavailable" });
    }
});
app.post("/graphql", async (req, res) => {
    const { query, variables, operationName } = req.body ?? {};
    if (typeof query !== "string" || query.length > 10000) {
        return res.status(400).json({ message: "Consulta GraphQL inválida." });
    }
    const result = await graphql({
        schema,
        source: query,
        rootValue,
        variableValues: variables,
        operationName
    });
    res.json(result);
});
app.use((req, res) => res.status(404).json({ message: "Rota não encontrada." }));
app.use((error, req, res, next) => {
    const status = error.status >= 400 && error.status < 500 ? error.status : 500;
    if (status === 500) console.error(error.name);
    res.status(status).json({ message: status === 500 ? "Erro interno." : error.message });
});

async function start() {
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET não configurado.");
    await sequelize.authenticate();
    await sequelize.sync();
    // Add the optional image field to databases created by earlier versions.
    const qi = sequelize.getQueryInterface();
    const columns = await qi.describeTable("recipes");
    if (!columns.imageUrl) {
        try {
            await qi.addColumn("recipes", "imageUrl", {
                type: DataTypes.TEXT("medium"),
                allowNull: true
            });
        } catch (error) {
            if (error.original?.code !== "ER_DUP_FIELDNAME") throw error;
        }
    }
    app.listen(Number(process.env.PORT || 3002), () => console.log("Recipes Service iniciado."));
}
if (require.main === module)
    start().catch((error) => {
        console.error(error.name, error.message);
        process.exit(1);
    });

module.exports = app;
