const logger = require("../config/logger");

module.exports = function errorMiddleware(error, req, res, next) {
    if (res.headersSent) return next(error);

    if (res.locals) {
        res.locals.error = error.code ? `${error.name || "Error"} (${error.code})` : error.name || "Error";
    }

    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ message: "JSON malformado." });
    }

    if (error.code === 11000) {
        return res.status(409).json({
            message: "Já existe uma avaliação deste utilizador para esta receita."
        });
    }

    if (error.code === 121) {
        return res.status(400).json({ message: "Dados inválidos." });
    }

    const status =
        Number.isInteger(error.status) &&
        ((error.status >= 400 && error.status < 500) || error.status === 503)
            ? error.status
            : 500;

    if (status === 500) {
        logger.error(
            {
                requestId: req?.requestId,
                method: req?.method,
                path: req?.originalUrl ? String(req.originalUrl).split("?")[0] : undefined,
                ...(Number.isInteger(req?.userId) ? { userId: req.userId } : {}),
                statusCode: 500,
                error: error.name || "InternalError"
            },
            "Internal server error"
        );
    }

    return res
        .status(status)
        .json({ message: status === 500 ? "Erro interno." : error.message });
};
