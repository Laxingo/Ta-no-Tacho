const User = require("../models/user");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

function createError(message, status) {
    const error = new Error(message);
    error.status = status;
    return error;
}

async function register(data) {
    const { name, email, password } = data;

    if (typeof name !== "string" || !name.trim() ||
        typeof email !== "string" || !email.trim() ||
        typeof password !== "string") {
        throw createError("Preenche todos os campos.", 400);
    }

    if (password.length < 15 || Buffer.byteLength(password, "utf8") > 72) {
        throw createError("Palavra-passe inválida.", 400);
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
        where: { email: normalizedEmail }
    });

    if (existingUser) {
        throw createError("O email já está registado.", 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash
    });

    return {
        id: user.id,
        name: user.name,
        email: user.email
    };
}

async function login(data) {
    const { email, password } = data;

    if (typeof email !== "string" ||
        typeof password !== "string" ||
        !email.trim() || !password ||
        Buffer.byteLength(password, "utf8") > 72) {
        throw createError("Credenciais inválidas.", 400);
    }

    const user = await User.findOne({
        where: { email: email.trim().toLowerCase() }
    });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        throw createError("Email ou palavra-passe incorretos.", 401);
    }

    const token = jwt.sign(
        { id: user.id },
        process.env.JWT_SECRET,
        {
            algorithm: "HS256",
            expiresIn: process.env.JWT_EXPIRES_IN
        }
    );

    return {
        token,
        user: {
            id: user.id,
            name: user.name,
            email: user.email
        }
    };
}

module.exports = { register, login };