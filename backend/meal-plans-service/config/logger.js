const LEVELS = {
    debug: 10,
    info: 20,
    warn: 30,
    error: 40,
    silent: 100
};

const SENSITIVE_KEY_PATTERN =
    /^(password|passwordhash|token|accesstoken|refreshtoken|authorization|cookie|set-cookie|secret|jwt|jwt_secret|db_password|api_key|apikey)$/i;

function scrubString(value) {
    return value
        .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]")
        .replace(
            /\b(password|passwd|pwd|secret|token|jwt|authorization)\s*[:=]\s*([^\s,;]+)/gi,
            "$1=[REDACTED]"
        );
}

function sanitizeValue(value, depth = 0) {
    if (value === null || value === undefined) return value;
    if (typeof value === "string") return scrubString(value);
    if (typeof value === "number" || typeof value === "boolean") return value;
    if (value instanceof Error) {
        return value.code ? `${value.name} (${value.code})` : value.name || "Error";
    }
    if (depth > 4) return "[Object]";
    if (Array.isArray(value)) {
        return value.map((item) => sanitizeValue(item, depth + 1));
    }
    if (typeof value === "object") {
        const clean = {};
        for (const [key, val] of Object.entries(value)) {
            if (val === undefined) continue;
            if (SENSITIVE_KEY_PATTERN.test(key)) {
                clean[key] = "[REDACTED]";
            } else {
                clean[key] = sanitizeValue(val, depth + 1);
            }
        }
        return clean;
    }
    return String(value);
}

function createLogger(defaultService) {
    function currentThreshold() {
        const raw = String(process.env.LOG_LEVEL || "info").toLowerCase();
        return LEVELS[raw] ?? LEVELS.info;
    }

    function write(level, fieldsOrMessage, maybeMessage) {
        if (LEVELS[level] < currentThreshold()) return null;

        let fields = {};
        let message = "";

        if (typeof fieldsOrMessage === "string") {
            message = scrubString(fieldsOrMessage);
        } else if (fieldsOrMessage && typeof fieldsOrMessage === "object") {
            fields = sanitizeValue(fieldsOrMessage);
            if (typeof maybeMessage === "string") {
                message = scrubString(maybeMessage);
            } else if (typeof fields.message === "string") {
                message = fields.message;
                delete fields.message;
            }
        }

        const entry = {
            timestamp: new Date().toISOString(),
            level,
            service: fields.service || process.env.SERVICE_NAME || defaultService,
            ...fields,
            message
        };

        const line = JSON.stringify(entry) + "\n";
        if (level === "error") {
            process.stderr.write(line);
        } else {
            process.stdout.write(line);
        }
        return entry;
    }

    return {
        debug: (fields, msg) => write("debug", fields, msg),
        info: (fields, msg) => write("info", fields, msg),
        warn: (fields, msg) => write("warn", fields, msg),
        error: (fields, msg) => write("error", fields, msg),
        sanitizeValue
    };
}

const logger = createLogger("meal-plans-service");
logger.createLogger = createLogger;

module.exports = logger;
