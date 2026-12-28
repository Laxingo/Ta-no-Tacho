require("dotenv").config();
const express = require("express");
const swaggerUi = require("swagger-ui-express");
const logger = require("./config/logger");
const requestLogger = require("./middlewares/requestLogger");
const db = require("./config/db");
const Review = require("./models/review");
const reviewRoutes = require("./routes/reviewRoutes");
const errorMiddleware = require("./middlewares/errorMiddleware");
const openapi = require("./docs/swagger.json");

const app = express();
const port = Number(process.env.PORT || 3003);

app.use(requestLogger);
app.use(express.json({ limit: "1mb" }));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openapi));
app.get("/openapi.json", (req, res) => res.json(openapi));

app.get("/health", async (req, res) => {
    try {
        await db.ping();
        return res.json({ service: "reviews-service", status: "OK" });
    } catch {
        return res.status(503).json({ service: "reviews-service", status: "unavailable" });
    }
});

app.use("/reviews", reviewRoutes);
app.use((req, res) => res.status(404).json({ message: "Rota não encontrada." }));
app.use(errorMiddleware);

async function start() {
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET não configurado.");
    await db.connect();
    await Review.ensureIndexes();
    app.listen(port, () => logger.info({ port }, "Reviews Service started"));
}

if (require.main === module) {
    start().catch((error) => {
        logger.error({ error: error.name || "StartupError" }, "Server startup failed");
        process.exit(1);
    });
}

module.exports = app;
