require("dotenv").config();
const express = require("express");
const swaggerUi = require("swagger-ui-express");
const logger = require("./config/logger");
const requestLogger = require("./middlewares/requestLogger");
const sequelize = require("./config/db");
require("./models");
const mealPlanRoutes = require("./routes/mealPlanRoutes");
const swaggerDocument = require("./docs/swagger.json");
const errorMiddleware = require("./middlewares/errorMiddleware");

const app = express();
const port = Number(process.env.PORT || 3004);

app.use(requestLogger);
app.use(express.json({ limit: "1mb" }));

app.get("/health", async (req, res) => {
    try {
        await sequelize.authenticate();

        return res.status(200).json({
            service: "meal-plans-service",
            status: "OK"
        });

    } catch (error) {
        return res.status(503).json({
            service: "meal-plans-service",
            status: "unavailable"
        });
    }
});

app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.get("/openapi.json", (req, res) => res.json(swaggerDocument));
app.use("/meal-plans", mealPlanRoutes);

app.use((req, res) => res.status(404).json({ message: "Rota não encontrada." }));
app.use(errorMiddleware);

async function start() {
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET não configurado.");
    await sequelize.authenticate();
    await sequelize.sync();
    app.listen(port, () =>
        logger.info({ port }, "Meal Plans Service started")
    );
}

if (require.main === module) {
    start().catch((error) => {
        logger.error({ error: error.name || "StartupError" }, "Server startup failed");
        process.exit(1);
    });
}

module.exports = app;
