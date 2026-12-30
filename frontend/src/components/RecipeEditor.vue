<script setup>
import { ref } from "vue";
import Icon from "./Icon.vue";
import RecipeImage from "./RecipeImage.vue";
import { projectPhoto } from "../lib/projectPhotos.js";

defineProps({
    form: { type: Object, required: true },
    editing: [Number, String],
    mode: String,
    photoBusy: Boolean,
    error: String,
    saving: Boolean,
});
const photoError = defineModel("photoError");
const emit = defineEmits(["submit", "selectPhoto", "draft"]);
const step = ref(1);
function next() {
    if (step.value === 1) {
        step.value = 2;
        window.scrollTo(0, 0);
    } else emit("submit");
}
</script>
<template>
    <p class="muted small">Passo {{ step }} de 2</p>
    <div class="progress-track"><div :style="{ width: step * 50 + '%' }"></div></div>
    <h2 id="dialog-title">
        {{ editing ? "Editar receita." : "Uma nova receita." }}
    </h2>
    <p v-if="mode === 'demo'" class="muted small">
        Esta receita fica apenas guardada no modo de demonstração.
    </p>
    <form class="stack-form" @submit.prevent="next">
        <template v-if="step === 1"
            ><fieldset class="photo-editor">
                <legend>Fotografia da receita</legend>
                <div class="photo-preview">
                    <RecipeImage
                        :src="form.imageUrl || projectPhoto(editing)"
                        :alt="form.title || 'Pré-visualização'"
                    />
                </div>
                <label>
                    Escolher fotografia
                    <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        :disabled="photoBusy"
                        @change="emit('selectPhoto', $event)"
                    />
                </label>
                <p v-if="photoBusy" class="muted small">A preparar fotografia...</p>
                <label>
                    Ou link da imagem
                    <input
                        :value="form.imageUrl.startsWith('data:') ? '' : form.imageUrl"
                        type="text"
                        placeholder="https://..."
                        :disabled="photoBusy"
                        @input="
                            form.imageUrl = $event.target.value;
                            photoError = '';
                        "
                    />
                </label>
                <button
                    v-if="form.imageUrl"
                    type="button"
                    class="text-btn"
                    :disabled="photoBusy"
                    @click="
                        form.imageUrl = '';
                        photoError = '';
                    "
                >
                    Retirar fotografia
                </button>
                <p v-if="photoError" class="error" role="alert">{{ photoError }}</p>
                <p v-else class="muted small">
                    JPG, PNG, WebP ou GIF, até 10 MB. Se não escolheres outra fotografia, é usada a
                    imagem do projeto (se existir).
                </p>
            </fieldset>
            <label>
                Título
                <input
                    v-model="form.title"
                    required
                    maxlength="150"
                    placeholder="Ex.: Arroz de legumes"
                />
            </label>
            <label>
                Descrição
                <textarea v-model="form.description" required maxlength="5000" rows="2"></textarea>
            </label>
            <div class="form-pair">
                <label>
                    Preparação (min)
                    <input
                        v-model.number="form.prepTime"
                        type="number"
                        required
                        min="1"
                        max="1440"
                    />
                </label>
                <label>
                    Porções
                    <input
                        v-model.number="form.servings"
                        type="number"
                        required
                        min="1"
                        max="1000"
                    />
                </label>
            </div>
            <div class="form-pair">
                <label
                    >Categorias (vírgulas)<input
                        v-model="form.categories"
                        placeholder="Pratos principais, Um só tacho"
                /></label>
                <label
                    >Restrições (vírgulas)<input
                        v-model="form.restrictions"
                        placeholder="Vegetariano"
                /></label></div></template
        ><template v-else>
            <fieldset>
                <legend>Ingredientes</legend>
                <div v-for="(item, i) in form.ingredients" :key="i" class="ingredient-editor">
                    <label>
                        Ingrediente
                        <input v-model="item.name" required maxlength="120" />
                    </label>
                    <label>
                        Quantidade
                        <input
                            v-model.number="item.quantity"
                            type="number"
                            min="0.001"
                            step="any"
                            required
                        />
                    </label>
                    <label>
                        Unidade
                        <input v-model="item.unit" required maxlength="30" />
                    </label>
                    <button
                        class="icon-btn"
                        type="button"
                        :disabled="form.ingredients.length === 1"
                        aria-label="Retirar ingrediente"
                        @click="form.ingredients.splice(i, 1)"
                    >
                        <Icon name="trash" :size="18" />
                    </button>
                </div>
                <button
                    type="button"
                    class="text-btn"
                    @click="form.ingredients.push({ name: '', quantity: 1, unit: 'g' })"
                >
                    <Icon name="plus" :size="17" />
                    Ingrediente
                </button>
            </fieldset>
            <label>
                Preparação (um passo por linha)
                <textarea v-model="form.steps" required rows="4"></textarea>
            </label>
        </template>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="btn primary" :disabled="saving || photoBusy">
            {{
                saving
                    ? "A guardar…"
                    : step === 1
                      ? "Continuar"
                      : editing
                        ? "Guardar alterações"
                        : "Publicar receita"
            }}
        </button>
        <button v-if="step === 2" class="btn outline" type="button" @click="step = 1">
            Voltar
        </button>
        <button
            v-if="!editing"
            class="btn outline"
            type="button"
            :disabled="photoBusy || saving"
            @click="emit('draft')"
        >
            Guardar rascunho
        </button>
    </form>
</template>
