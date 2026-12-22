import { computed, reactive, ref, watch } from "vue";
import {
    addDays,
    dateKey,
    monday,
    generateShoppingList,
    loadLocal,
    saveLocal
} from "../lib/planner.js";

export function useWeeklyPlan({ catalog, page, dialog, error, openDialog, navigate, toast }) {
    const week = ref(monday()),
        plan = ref(loadLocal("tacho.plan.v1", [])),
        checked = ref(loadLocal("tacho.checked.v1", []));
    watch(plan, (v) => saveLocal("tacho.plan.v1", v), { deep: true });
    watch(checked, (v) => saveLocal("tacho.checked.v1", v), { deep: true });
    const days = computed(() => Array.from({ length: 7 }, (_, i) => addDays(week.value, i)));
    const weekLabel = computed(
        () =>
            new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short" }).format(
                days.value[0]
            ) +
            " – " +
            new Intl.DateTimeFormat("pt-PT", {
                day: "numeric",
                month: "short",
                year: "numeric"
            }).format(days.value[6])
    );
    const slots = ["Pequeno-almoço", "Almoço", "Jantar"];
    const weekEntries = computed(() =>
        plan.value.filter(
            (e) => e.date >= dateKey(days.value[0]) && e.date <= dateKey(days.value[6])
        )
    );
    const shopping = computed(() => generateShoppingList(weekEntries.value));
    function shoppingKey(item) {
        return dateKey(week.value) + "|" + item.key;
    }

    function isPurchased(item) {
        return checked.value.includes(shoppingKey(item));
    }

    const purchased = computed(() => shopping.value.filter(isPurchased).length);
    const planForm = reactive({
        recipeId: "",
        date: dateKey(new Date()),
        meal: "Jantar",
        servings: 2
    });
    function addToPlan(recipe = null, date = null, meal = "Jantar") {
        planForm.recipeId = recipe ? String(recipe.id) : "";
        planForm.date = date || dateKey(page.value === "plan" ? week.value : new Date());
        planForm.meal = meal;
        planForm.servings = recipe?.servings || 2;
        openDialog("plan");
    }
    function onRecipeChange() {
        const r = catalog.value.find((r) => String(r.id) === planForm.recipeId);
        if (r) planForm.servings = r.servings;
    }
    function submitPlan() {
        const recipe = catalog.value.find((r) => String(r.id) === planForm.recipeId);
        if (!recipe) {
            error.value = "Escolhe uma receita do catálogo.";
            return;
        }
        plan.value.push({
            id: crypto.randomUUID(),
            recipe: {
                id: recipe.id,
                title: recipe.title,
                servings: recipe.servings,
                ingredients: recipe.ingredients.map((item) => ({ ...item }))
            },
            date: planForm.date,
            meal: planForm.meal,
            servings: Number(planForm.servings)
        });
        week.value = monday(new Date(planForm.date + "T12:00:00"));
        dialog.value = null;
        navigate("plan");
        toast("Receita adicionada ao plano.");
    }
    function entriesFor(date, meal) {
        return weekEntries.value.filter((e) => e.date === dateKey(date) && e.meal === meal);
    }
    function updateServings(entry) {
        const servings = Math.round(Number(entry.servings) || 1);
        entry.servings = Math.max(1, Math.min(1000, servings));
    }

    function removeEntry(id) {
        plan.value = plan.value.filter((e) => e.id !== id);
        toast("Refeição retirada.");
    }
    function toggleItem(item) {
        const key = shoppingKey(item);
        checked.value = isPurchased(item)
            ? checked.value.filter((v) => v !== key)
            : [...checked.value, key];
    }
    function clearChecklist() {
        checked.value = checked.value.filter((k) => !k.startsWith(dateKey(week.value) + "|"));
    }
    const weekday = (d) =>
        new Intl.DateTimeFormat("pt-PT", { weekday: "short" }).format(d).replace(".", "");
    const today = dateKey(new Date());

    return {
        week,
        days,
        weekLabel,
        slots,
        weekEntries,
        shopping,
        isPurchased,
        purchased,
        planForm,
        addToPlan,
        onRecipeChange,
        submitPlan,
        entriesFor,
        removeEntry,
        updateServings,
        toggleItem,
        clearChecklist,
        weekday,
        today
    };
}
