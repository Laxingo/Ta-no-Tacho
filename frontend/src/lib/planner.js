export const normalize = (value) =>
    String(value ?? "")
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .trim()
        .toLowerCase();
export const dateKey = (date) =>
    [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
export function monday(date = new Date()) {
    const d = new Date(date);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
}
export function addDays(date, days) {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
}
export function generateShoppingList(entries) {
    const result = new Map();
    const units = {
        g: ["g", 1],
        kg: ["g", 1000],
        ml: ["ml", 1],
        l: ["ml", 1000],
        un: ["un", 1],
        unidade: ["un", 1],
        unidades: ["un", 1]
    };
    for (const entry of entries) {
        if (!entry.recipe || entry.recipe.servings <= 0 || entry.servings <= 0) continue;
        for (const item of entry.recipe.ingredients || []) {
            const [unit, factor] = units[normalize(item.unit)] || [normalize(item.unit), 1];
            const key = normalize(item.name) + "|" + unit;
            const qty = ((Number(item.quantity) * entry.servings) / entry.recipe.servings) * factor;
            if (!Number.isFinite(qty) || qty <= 0) continue;
            if (result.has(key)) result.get(key).quantity += qty;
            else result.set(key, { key, name: item.name, unit, quantity: qty });
        }
    }
    return [...result.values()]
        .map((item) => {
            if (item.unit === "g" && item.quantity >= 1000)
                return { ...item, quantity: item.quantity / 1000, unit: "kg" };
            if (item.unit === "ml" && item.quantity >= 1000)
                return { ...item, quantity: item.quantity / 1000, unit: "l" };
            return item;
        })
        .sort((a, b) => a.name.localeCompare(b.name, "pt"));
}
export const formatQuantity = (quantity) =>
    new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 2 }).format(quantity);
export function loadLocal(key, fallback) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : fallback;
    } catch {
        return fallback;
    }
}
export function saveLocal(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {}
}
