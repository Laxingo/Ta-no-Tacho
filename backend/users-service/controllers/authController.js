const authService = require("../services/authService");
const logger = require("../config/logger");

function handleError(req, res, error) {
    if (error.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({
            message: "O email já está registado."
        });
    }

    if (error.name === "SequelizeValidationError") {
        return res.status(400).json({
            message: "Dados inválidos."
        });
    }
    
    if (!error.status || error.status >= 500) {
        logger.error({
            request_id: req.requestId,
            tipo_erro: error.name,
            codigo_erro: error.original?.code || error.code
        }, "Erro interno do servidor");
    }

    return res.status(error.status || 500).json({
        message: error.status
            ? error.message
            : "Erro interno do servidor."
    });
}

async function register(req, res) {
    try {
        const user = await authService.register(req.body || {});

        return res.status(201).json({
            message: "Utilizador registado com sucesso.",
            user
        });

    } catch (error) {
        return handleError(req, res, error);
    }
}

async function login(req, res) {
    try {
        const result = await authService.login(req.body || {});

        return res.status(200).json(result);

    } catch (error) {
        return handleError(req, res, error);
    }
}

module.exports = { register, login };