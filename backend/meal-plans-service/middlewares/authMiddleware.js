const jwt = require("jsonwebtoken");

module.exports = function authMiddleware(req, res, next) {
    const authorization = req.headers.authorization;
    const parts = typeof authorization === "string" ? authorization.trim().split(/\s+/) : [];

    if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") {
        return res.status(401).json({ message: "Token não fornecido ou inválido." });
    }

    try {
        const decoded = jwt.verify(parts[1], process.env.JWT_SECRET, { algorithms: ["HS256"] });
        if (!Number.isInteger(decoded.id) || decoded.id <= 0 || !Number.isInteger(decoded.exp)) {
            return res.status(401).json({ message: "Token inválido." });
        }
        req.userId = decoded.id;
        req.user = { id: decoded.id };
        return next();
    } catch {
        return res.status(401).json({ message: "Token inválido ou expirado." });
    }
};
