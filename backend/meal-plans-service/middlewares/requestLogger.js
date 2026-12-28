const { randomUUID } = require("node:crypto");
const logger = require("../config/logger");

const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

function resolveRequestId(headerValue) {
    const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue;
    if (typeof raw === "string") {
        const trimmed = raw.trim();
        if (SAFE_REQUEST_ID.test(trimmed)) {
            return trimmed;
        }
    }
    return randomUUID();
}

function requestLogger(req, res, next) {
    const start = Date.now();
    const requestId = resolveRequestId(req.headers["x-request-id"]);

    req.requestId = requestId;
    res.setHeader("X-Request-Id", requestId);

    res.once("finish", () => {
        const statusCode = res.statusCode;
        const durationMs = Date.now() - start;
        const level =
            statusCode >= 500 ? "error" : statusCode >= 400 ? "warn" : "info";
        const path = String(req.originalUrl || req.url || req.path || "/").split("?")[0];
        const resolvedUserId = req.userId ?? req.user?.id;

        const fields = {
            requestId,
            method: req.method,
            path,
            statusCode,
            durationMs
        };

        if (Number.isInteger(resolvedUserId) && resolvedUserId > 0) {
            fields.userId = resolvedUserId;
        }

        if (res.locals?.error) {
            fields.error = res.locals.error;
        }

        logger[level](fields, "HTTP request completed");
    });

    next();
}

requestLogger.resolveRequestId = resolveRequestId;

module.exports = requestLogger;
