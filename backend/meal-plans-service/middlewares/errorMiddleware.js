const logger = require("../config/logger");

module.exports = function errorMiddleware(error, req, res, next) {
    if (res.headersSent) return next(error);

    if (res.locals) {
        res.locals.error = error.name || "Error";
    }

    if (
        error.type === "entity.parse.failed" ||
        (error instanceof SyntaxError &&
            (error.status === 400 || error.statusCode === 400))
    ) {
        return res.status(400).json({ message: "JSON malformado." });
    }

    if (error.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({
            message: "Já existe uma refeição planeada para esta data e tipo de refeição neste plano."
        });
    }
    if (error.name === "SequelizeValidationError") {
        return res.status(400).json({ message: "Dados inválidos." });
    }

    const rawStatus = Number.isInteger(error.status) ? error.status : error.statusCode;
    const status =
        Number.isInteger(rawStatus) &&
        ((rawStatus >= 400 && rawStatus < 500) || rawStatus === 503)
            ? rawStatus
            : 500;

    if (status === 500) {
        const resolvedUserId = req?.userId ?? req?.user?.id;
        logger.error(
            {
                requestId: req?.requestId,
                method: req?.method,
                path: req?.originalUrl ? String(req.originalUrl).split("?")[0] : undefined,
                ...(Number.isInteger(resolvedUserId) ? { userId: resolvedUserId } : {}),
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
