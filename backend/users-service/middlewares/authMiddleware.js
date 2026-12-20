const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {
    const authorization = req.headers.authorization;

    if (!authorization) {
        return res.status(401).json({
            message: "Token não fornecido."
        });
    }

    const parts = authorization.trim().split(/\s+/);

    if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") {
        return res.status(401).json({
            message: "Formato do token inválido."
        });
    }

    const token = parts[1];

    try {
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        if (!Number.isInteger(decoded?.id) ||
            decoded.id <= 0 ||
            !Number.isInteger(decoded.exp)) {
            return res.status(401).json({
                message: "Token inválido."
            });
        }

        req.userId = decoded.id;

        next();

    } catch (error) {
        return res.status(401).json({
            message: "Token inválido ou expirado."
        });
    }
}

module.exports = authMiddleware;