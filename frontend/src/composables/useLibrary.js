import { computed, ref, watch } from "vue";
import { loadLocal } from "../lib/planner.js";

export function useLibrary(user, mode, toast) {
    const key = computed(
        () => "tacho.library.v2." + (user.value?.id ?? "guest") + "." + mode.value,
    );
    const blank = () => ({ saved: [], liked: [], collections: [], draft: null });
    const library = ref(blank());
    watch(
        key,
        () => {
            library.value = loadLocal(key.value, blank());
        },
        { immediate: true, flush: "sync" },
    );
    function update(value) {
        try {
            localStorage.setItem(key.value, JSON.stringify(value));
            library.value = value;
            return true;
        } catch {
            toast("Não foi possível guardar neste dispositivo.");
            return false;
        }
    }
    function toggle(field, id) {
        const ids = library.value[field];
        const exists = ids.includes(id);
        const next = {
            ...library.value,
            [field]: exists ? ids.filter((x) => x !== id) : [...ids, id],
        };
        if (field === "saved" && exists)
            next.collections = next.collections.map((c) => ({
                ...c,
                ids: c.ids.filter((x) => x !== id),
            }));
        if (update(next))
            toast(
                field === "saved"
                    ? exists
                        ? "Receita retirada dos guardados."
                        : "Receita guardada neste dispositivo."
                    : exists
                      ? "Gosto retirado."
                      : "Gosto guardado neste dispositivo.",
            );
    }
    function addCollection(name) {
        if (!name.trim()) return;
        return update({
            ...library.value,
            collections: [
                ...library.value.collections,
                { id: String(Date.now()), name: name.trim(), ids: [] },
            ],
        });
    }
    function toggleCollection(collectionId, recipeId) {
        const collections = library.value.collections.map((c) =>
            c.id !== collectionId
                ? c
                : {
                      ...c,
                      ids: c.ids.includes(recipeId)
                          ? c.ids.filter((id) => id !== recipeId)
                          : [...c.ids, recipeId],
                  },
        );
        update({ ...library.value, collections });
    }
    function removeCollection(id) {
        update({
            ...library.value,
            collections: library.value.collections.filter((c) => c.id !== id),
        });
    }
    function saveDraft(form) {
        if (update({ ...library.value, draft: JSON.parse(JSON.stringify(form)) }))
            toast("Rascunho guardado neste dispositivo.");
    }
    function clearDraft() {
        return update({ ...library.value, draft: null });
    }
    return {
        library,
        toggle,
        addCollection,
        toggleCollection,
        removeCollection,
        saveDraft,
        clearDraft,
    };
}
