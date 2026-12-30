import { normalize } from "./planner.js";

export function matchesIngredients(recipe, chosen, onlySelected = false) {
    if (!chosen.length) return true;
    const available = chosen.map(normalize);
    const names = (recipe.ingredients || []).map((item) => normalize(item.name));
    const matches = (name, ingredient) => name.includes(ingredient);
    return onlySelected
        ? names.length > 0 &&
              names.every((name) => available.some((ingredient) => matches(name, ingredient)))
        : available.every((ingredient) => names.some((name) => matches(name, ingredient)));
}
export function isOnePot(recipe) {
    return (recipe.categories || []).some((category) =>
        /\b(um|1)\s+(so\s+)?tacho\b|\bone[- ]pot\b/.test(normalize(category)),
    );
}
