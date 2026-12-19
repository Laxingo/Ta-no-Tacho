const express = require("express");
const dotenv = require("dotenv");

dotenv.config();

const app = express();

app.use(express.json());

const PORT = process.env.PORT || 3001;

app.get("/health", (req, res) => {
    res.status(200).json({
        service: "users-service",
        status: "OK"
    });
});

app.listen(PORT, () => {
    console.log(`Users Service running on port ${PORT}`);
});