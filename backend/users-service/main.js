const express = require("express");
const dotenv = require("dotenv");
const logger = require("./config/logger");
const requestLogger = require("./middlewares/requestLogger");

dotenv.config();

const sequelize = require("./config/db");
require("./models/user");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const swaggerUi = require("swagger-ui-express");
const swaggerDocument = require("./docs/swagger.json");

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());
app.use("/auth", authRoutes);
app.use("/users", userRoutes);
app.use("/api-docs",swaggerUi.serve,swaggerUi.setup(swaggerDocument));
app.use(requestLogger);
app.use(express.json());

app.get("/openapi.json", (req, res) => {
    res.json(swaggerDocument);
});

app.get("/health", (req, res) => {
    res.status(200).json({
        service: "users-service",
        status: "OK"
    });
});

async function startServer() {
    try {
        await sequelize.authenticate();
        logger.info("MySQL connected successfully");

        await sequelize.sync();
        logger.info("Database synchronized successfully");

        app.listen(PORT, () => {
            logger.info({
                porta: PORT
            }, "Users Service started");
        });

    } catch (error) {
        logger.error({
            tipo_erro: error.name,
            codigo_erro: error.original?.code || error.code
        }, "Server startup failed");

        process.exit(1);
    }
}

startServer();