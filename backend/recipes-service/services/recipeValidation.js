class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const fail = (message) => {
    throw new HttpError(400, message);
};
const normalize = (value) =>
    String(value)
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .trim()
        .toLowerCase();
function string(value, label, max) {
    if (typeof value !== "string" || !value.trim() || value.trim().length > max)
        fail(label + " inválido.");
    return value.trim();
}
function integer(value, label, max) {
    if (!Number.isInteger(value) || value <= 0 || value > max) fail(label + " inválido.");
    return value;
}
function list(value, label, max, required = false) {
    if (!Array.isArray(value) || value.length > max || (required && !value.length))
        fail(label + " inválido.");
    return value;
}
function validateImage(value) {
    if (value == null || value === "") return null;
    if (typeof value !== "string") fail("Fotografia inválida.");
    const image = value.trim();
    if (!image) return null;
    if (image.length <= 180000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) {
        const bytes = Buffer.from(image.split(",")[1], "base64");
        if (
            bytes.length >= 4 &&
            bytes[0] === 255 &&
            bytes[1] === 216 &&
            bytes[bytes.length - 2] === 255 &&
            bytes[bytes.length - 1] === 217
        )
            return image;
    }
    if (image.length <= 2048) {
        try {
            const url = new URL(image);
            if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password)
                return image;
        } catch {}
    }
    fail("Fotografia inválida: usa um link HTTP/HTTPS ou uma fotografia JPEG comprimida.");
}
function validateRecipe(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) fail("Dados inválidos.");
    return {
        imageUrl: validateImage(input.imageUrl),
        title: string(input.title, "Título", 150),
        description: string(input.description, "Descrição", 5000),
        ingredients: list(input.ingredients, "Ingredientes", 100, true).map((item) => {
            if (!item || typeof item !== "object") fail("Ingrediente inválido.");
            if (
                typeof item.quantity !== "number" ||
                !Number.isFinite(item.quantity) ||
                item.quantity <= 0
            )
                fail("Quantidade inválida.");
            return {
                name: string(item.name, "Nome do ingrediente", 120),
                quantity: item.quantity,
                unit: string(item.unit, "Unidade", 30)
            };
        }),
        steps: list(input.steps, "Passos", 100, true).map((step) => string(step, "Passo", 2000)),
        prepTime: integer(input.prepTime, "Tempo de preparação", 1440),
        servings: integer(input.servings, "Porções", 1000),
        categories: list(input.categories ?? [], "Categorias", 50).map((item) =>
            string(item, "Categoria", 80)
        ),
        restrictions: list(input.restrictions ?? [], "Restrições", 50).map((item) =>
            string(item, "Restrição", 80)
        )
    };
}
function recipeId(value) {
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) fail("ID inválido.");
    return id;
}
function validateFilters(input = {}) {
    const result = {};
    for (const key of ["ingredient", "restriction"]) {
        if (input[key] !== undefined && input[key] !== null)
            result[key] = normalize(string(input[key], key, 120));
    }
    if (input.maxPrepTime !== undefined && input.maxPrepTime !== null) {
        if (!/^\d+$/.test(String(input.maxPrepTime))) fail("Tempo máximo inválido.");
        result.maxPrepTime = integer(Number(input.maxPrepTime), "Tempo máximo", 1440);
    }
    return result;
}
function matchesFilters(recipe, filters) {
    return (
        (!filters.ingredient ||
            recipe.ingredients.some((item) => normalize(item.name).includes(filters.ingredient))) &&
        (!filters.restriction ||
            recipe.restrictions.some((item) => normalize(item) === filters.restriction)) &&
        (!filters.maxPrepTime || recipe.prepTime <= filters.maxPrepTime)
    );
}

module.exports = { HttpError, validateRecipe, recipeId, validateFilters, matchesFilters };
