require("dotenv").config();
const express = require("express");
const swaggerUi = require("swagger-ui-express");
const sequelize = require("./config/db");
require("./models/review");
const errorMiddleware = require("./middlewares/errorMiddleware");
const openapi = require("./docs/swagger.json");

const app = express();
const port = Number(process.env.PORT || 3003);

app.use(express.json({ limit: "1mb" }));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openapi));
app.get("/openapi.json", (req, res) => res.json(openapi));

app.get("/health", async (req, res) => {
    try {
        await sequelize.authenticate();
        return res.json({ service: "reviews-service", status: "OK" });
    } catch {
        return res.status(503).json({ service: "reviews-service", status: "unavailable" });
    }
});

app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.use("/reviews", reviewRoutes);

app.use(reviewRoutes);
app.use((req, res) => res.status(404).json({ message: "Rota não encontrada." }));
app.use(errorMiddleware);

async function start() {
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET não configurado.");
    await sequelize.authenticate();
    await sequelize.sync();
    app.listen(port, () => console.log("Reviews Service iniciado na porta " + port + "."));
}

if (require.main === module) {
    start().catch((error) => {
        console.error(error.name, error.message);
        process.exit(1);
    });
}

module.exports = app;
