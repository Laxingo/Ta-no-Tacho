const logger = require("../config/logger");
const { randomUUID } = require("crypto");

function requestLogger(req, res, next) {
    const inicio = Date.now();

    req.requestId = randomUUID();

    res.setHeader("X-Request-Id", req.requestId);

    const camposSeguros = {
        request_id: req.requestId,
        metodo: req.method,
        caminho: req.path
    };

    logger.info(camposSeguros, "Pedido recebido");

    res.once("finish", () => {
        const estado_http = res.statusCode;
        const duracao_ms = Date.now() - inicio;

        const nivel = estado_http >= 500
            ? "error"
            : estado_http >= 400
                ? "warn"
                : "info";

        logger[nivel]({
            ...camposSeguros,
            estado_http,
            duracao_ms
        }, "Pedido concluído");
    });

    next();
}

module.exports = requestLogger;