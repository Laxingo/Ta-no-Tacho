const express = require("express");
const dotenv = require("dotenv");

dotenv.config();

const sequelize = require("./config/db");

const app = express();

app.use(express.json());

const PORT = process.env.PORT || 3001;

app.get("/health", (req, res) => {
    res.status(200).json({
        service: "users-service",
        status: "OK"
    });
});

async function startServer() {
    try {
        await sequelize.authenticate();

        console.log("MySQL connected successfully");

        app.listen(PORT, () => {
            console.log(`Users Service running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Database connection error:", error.message);
        process.exit(1);
    }
}

startServer();