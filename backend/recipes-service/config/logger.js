const pino = require("pino");
const os = require("os");

const logger = pino({
    level: process.env.LOG_LEVEL || "info",

    timestamp: pino.stdTimeFunctions.isoTime,

    base: {
        servico: "recipes-service",
        instancia: os.hostname()
    },

    redact: [
        "password",
        "authorization",
        "passwordHash",
        "token"
    ]
});

module.exports = logger;