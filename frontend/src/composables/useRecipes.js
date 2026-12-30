import { computed, reactive, ref } from "vue";
import { api } from "../lib/api.js";
import { demoRecipes } from "../data/demo.js";
import { normalize, loadLocal } from "../lib/planner.js";
import { preparePhoto, validPhoto } from "../lib/recipeImage.js";
import { splitTags } from "../lib/form.js";

export function useRecipes({
    authentication,
    user,
    openAccount,
    dialog,
    error,
    saving,
    openDialog,
    navigate,
    toast,
}) {
    const catalog = ref([]);
    const mode = ref("loading");
    const busy = ref(false);
    const selected = ref(null);
    const examples = ref(loadLocal("tacho.demo.v1", demoRecipes));
    const search = ref(""),
        category = ref("Todas"),
        maxTime = ref(""),
        restriction = ref("");
    const categories = computed(() => [
        "Todas",
        ...new Set(catalog.value.flatMap((r) => r.categories || [])),
    ]);
    const restrictions = computed(() => [
        ...new Set(catalog.value.flatMap((r) => r.restrictions || [])),
    ]);
    const filtered = computed(() => {
        const term = normalize(search.value);

        return catalog.value.filter((recipe) => {
            const ingredients = recipe.ingredients.map((item) => item.name).join(" ");
            const text = normalize(recipe.title + " " + recipe.description + " " + ingredients);

            const matchesSearch = text.includes(term);
            const matchesCategory =
                category.value === "Todas" || recipe.categories?.includes(category.value);
            const matchesTime = !maxTime.value || recipe.prepTime <= Number(maxTime.value);
            const matchesRestriction =
                !restriction.value || recipe.restrictions?.includes(restriction.value);

            return matchesSearch && matchesCategory && matchesTime && matchesRestriction;
        });
    });
    function resetFilters() {
        search.value = "";
        category.value = "Todas";
        maxTime.value = "";
        restriction.value = "";
    }
    async function loadRecipes() {
        busy.value = true;
        try {
            const recipes = await api.recipes();
            if (!Array.isArray(recipes)) throw new Error("Catálogo inválido");
            catalog.value = recipes;
            mode.value = "live";
        } catch {
            catalog.value = examples.value;
            mode.value = "demo";
        } finally {
            busy.value = false;
            resetFilters();
        }
    }
    function saveExamples(recipes) {
        try {
            localStorage.setItem("tacho.demo.v1", JSON.stringify(recipes));
        } catch {
            throw new Error("Não foi possível guardar as receitas neste navegador.");
        }

        examples.value = recipes;
        catalog.value = recipes;
    }
    function openRecipe(recipe) {
        selected.value = recipe;
        openDialog("detail");
    }
    function canEdit(recipe) {
        return mode.value === "demo"
            ? recipe.authorId === "demo"
            : !!user.value && Number(user.value.id) === Number(recipe.authorId);
    }
    function blankRecipe() {
        return {
            imageUrl: "",
            title: "",
            description: "",
            ingredients: [{ name: "", quantity: 1, unit: "g" }],
            steps: "",
            prepTime: 30,
            servings: 2,
            categories: "",
            restrictions: "",
        };
    }
    const form = reactive(blankRecipe()),
        editing = ref(null),
        photoBusy = ref(false),
        photoError = ref("");
    async function selectPhoto(event) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        photoBusy.value = true;
        photoError.value = "";
        try {
            form.imageUrl = await preparePhoto(file);
        } catch (e) {
            photoError.value = e.message;
        } finally {
            photoBusy.value = false;
        }
    }
    function openEditor(recipe = null) {
        if (mode.value === "loading") return;
        if (mode.value === "live" && !user.value) {
            openAccount();
            return;
        }
        editing.value = recipe?.id || null;
        photoError.value = "";
        Object.assign(
            form,
            recipe
                ? {
                      imageUrl: recipe.imageUrl || "",
                      title: recipe.title,
                      description: recipe.description,
                      ingredients: recipe.ingredients.map((i) => ({ ...i })),
                      steps: recipe.steps.join("\n"),
                      prepTime: recipe.prepTime,
                      servings: recipe.servings,
                      categories: recipe.categories.join(", "),
                      restrictions: recipe.restrictions.join(", "),
                  }
                : blankRecipe(),
        );
        openDialog("editor");
    }
    async function submitRecipe() {
        saving.value = true;
        error.value = "";
        try {
            if (!validPhoto(form.imageUrl))
                throw Error("Escolhe uma fotografia ou introduz um URL HTTP/HTTPS válido.");
            const body = {
                imageUrl: form.imageUrl.trim() || null,
                title: form.title.trim(),
                description: form.description.trim(),
                ingredients: form.ingredients.map((i) => ({
                    name: i.name.trim(),
                    quantity: Number(i.quantity),
                    unit: i.unit.trim(),
                })),
                steps: form.steps
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean),
                prepTime: Number(form.prepTime),
                servings: Number(form.servings),
                categories: splitTags(form.categories),
                restrictions: splitTags(form.restrictions),
            };
            if (!body.steps.length) throw Error("Adiciona pelo menos um passo de preparação.");
            if (mode.value === "demo") {
                const recipe = {
                    ...body,
                    id: editing.value || "demo-" + crypto.randomUUID(),
                    authorId: "demo",
                };
                const next = editing.value
                    ? examples.value.map((r) => (r.id === editing.value ? recipe : r))
                    : [recipe, ...examples.value];
                saveExamples(next);
            } else {
                const result = await api.saveRecipe(
                    body,
                    authentication.value.token,
                    editing.value,
                );
                catalog.value = editing.value
                    ? catalog.value.map((r) => (r.id === result.id ? result : r))
                    : [result, ...catalog.value];
            }
            dialog.value = null;
            resetFilters();
            navigate("explore");
            toast(editing.value ? "Receita atualizada." : "Receita adicionada.");
        } catch (e) {
            error.value = e.message;
        } finally {
            saving.value = false;
        }
    }
    async function removeRecipe(recipe) {
        if (!canEdit(recipe) || !window.confirm("Eliminar esta receita?")) return;
        saving.value = true;
        error.value = "";
        try {
            if (mode.value === "demo") {
                saveExamples(examples.value.filter((item) => item.id !== recipe.id));
            } else {
                await api.deleteRecipe(recipe.id, authentication.value.token);
                catalog.value = catalog.value.filter((r) => r.id !== recipe.id);
            }
            dialog.value = null;
            toast("Receita eliminada.");
        } catch (e) {
            error.value = e.message;
        } finally {
            saving.value = false;
        }
    }

    return {
        catalog,
        mode,
        busy,
        search,
        category,
        maxTime,
        restriction,
        categories,
        restrictions,
        filtered,
        selected,
        editing,
        photoBusy,
        photoError,
        form,
        resetFilters,
        loadRecipes,
        openRecipe,
        canEdit,
        openEditor,
        selectPhoto,
        submitRecipe,
        removeRecipe,
    };
}
