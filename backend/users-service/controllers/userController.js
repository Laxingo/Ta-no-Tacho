const userService = require("../services/userService");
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

    const errCode = error.original?.code || error.code;
    const safeError = errCode
        ? `${error.name} (${errCode})`
        : error.name || "InternalError";

    if (res.locals) {
        res.locals.error = safeError;
    }

    if (!error.status || error.status >= 500) {
        logger.error({
            requestId: req.requestId,
            method: req.method,
            path: String(req.originalUrl || req.path || "/").split("?")[0],
            ...(Number.isInteger(req.userId) ? { userId: req.userId } : {}),
            statusCode: error.status || 500,
            error: safeError
        }, "Internal server error");
    }

    return res.status(error.status || 500).json({
        message: error.status
            ? error.message
            : "Erro interno do servidor."
    });
}

async function getProfile(req, res) {
    try {
        const user = await userService.getProfile(req.userId);

        if (!user) {
            return res.status(404).json({
                message: "Utilizador não encontrado."
            });
        }

        return res.status(200).json(user);

    } catch (error) {
        return handleError(req, res, error);
    }
}

async function updateProfile(req, res) {
    try {
        const user = await userService.updateProfile(
            req.userId,
            req.body
        );

        if (!user) {
            return res.status(404).json({
                message: "Utilizador não encontrado."
            });
        }

        return res.status(200).json(user);

    } catch (error) {
        return handleError(req, res, error);
    }
}

async function deleteProfile(req, res) {
    try {
        const deleted = await userService.deleteProfile(req.userId);

        if (!deleted) {
            return res.status(404).json({
                message: "Utilizador não encontrado."
            });
        }

        return res.status(204).send();

    } catch (error) {
        return handleError(req, res, error);
    }
}

module.exports = {
    getProfile,
    updateProfile,
    deleteProfile
};