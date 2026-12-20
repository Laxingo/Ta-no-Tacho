const User = require("../models/user");

function createError(message, status) {
    const error = new Error(message);
    error.status = status;
    return error;
}

async function getProfile(id) {
    return await User.findByPk(id, {
        attributes: [
            "id",
            "name",
            "email",
            "preferences",
            "restrictions",
            "createdAt",
            "updatedAt"
        ]
    });
}

async function updateProfile(id, data) {
    const user = await User.findByPk(id);

    if (!user) {
        return null;
    }

    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw createError("Dados inválidos.", 400);
    }

    const allowedFields = [
        "name",
        "email",
        "preferences",
        "restrictions"
    ];

    const changes = {};
    const fields = Object.keys(data);

    if (fields.length === 0) {
        throw createError("Não existem campos para atualizar.", 400);
    }

    for (const field of fields) {
        if (!allowedFields.includes(field)) {
            throw createError("Campo não permitido.", 400);
        }

        const value = data[field];

        if (field === "name" || field === "email") {
            const maxLength = field === "name" ? 100 : 255;

            if (typeof value !== "string" ||
                !value.trim() ||
                value.trim().length > maxLength) {
                throw createError("Dados inválidos.", 400);
            }

            changes[field] = field === "email"
                ? value.trim().toLowerCase()
                : value.trim();

        } else {
            if (value !== null &&
                (!Array.isArray(value) ||
                !value.every(item => typeof item === "string" && item.trim()))) {
                throw createError("Preferências ou restrições inválidas.", 400);
            }

            changes[field] = value;
        }
    }

    await user.update(changes);

    return await getProfile(id);
}

async function deleteProfile(id) {
    const deleted = await User.destroy({
        where: { id }
    });

    return deleted > 0;
}

module.exports = {
    getProfile,
    updateProfile,
    deleteProfile
};