<script setup>
import Icon from "./Icon.vue";
import RecipeImage from "./RecipeImage.vue";
import { projectPhoto } from "../lib/projectPhotos.js";
import { formatQuantity } from "../lib/planner.js";

defineProps({
    selected: { type: Object, required: true },
    editable: Boolean,
    error: String,
    saving: Boolean
});
const emit = defineEmits(["plan", "edit", "remove"]);
</script>
<template>
    <div class="detail-art">
        <RecipeImage :src="selected.imageUrl || projectPhoto(selected.id)" :alt="selected.title" />
    </div>
    <div class="dialog-body">
        <p class="eyebrow">{{ selected.categories?.[0] || "Receita" }}</p>
        <h2 id="dialog-title">{{ selected.title }}</h2>
        <p>{{ selected.description }}</p>
        <div class="card-meta detail-meta">
            <span>
                <Icon name="clock" />
                {{ selected.prepTime }} min
            </span>
            <span>
                <Icon name="people" />
                {{ selected.servings }} porções
            </span>
        </div>
        <div class="detail-columns">
            <section>
                <h3>Ingredientes</h3>
                <ul class="ingredient-list">
                    <li v-for="(item, i) in selected.ingredients" :key="i">
                        <span>{{ item.name }}</span>
                        <strong>{{ formatQuantity(item.quantity) }} {{ item.unit }}</strong>
                    </li>
                </ul>
            </section>
            <section>
                <h3>Preparação</h3>
                <ol class="steps-list">
                    <li v-for="(step, i) in selected.steps" :key="i">{{ step }}</li>
                </ol>
            </section>
        </div>
        <p class="muted small">Avaliações e comentários: serviço ainda por integrar.</p>
        <div v-if="error" class="error" role="alert">{{ error }}</div>
        <div class="dialog-actions">
            <button class="btn primary" @click="emit('plan', selected)">
                <Icon name="plus" />
                Adicionar ao plano
            </button>
            <button v-if="editable" class="btn outline" @click="emit('edit', selected)">
                <Icon name="edit" />
                Editar
            </button>
            <button
                v-if="editable"
                class="btn danger"
                :disabled="saving"
                @click="emit('remove', selected)"
            >
                <Icon name="trash" />
                Eliminar
            </button>
        </div>
    </div>
</template>
