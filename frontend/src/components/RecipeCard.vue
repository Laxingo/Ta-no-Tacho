<script setup>
import Icon from "./Icon.vue";
import RecipeImage from "./RecipeImage.vue";
import { projectPhoto } from "../lib/projectPhotos.js";
defineProps({ recipe: Object, saved: Boolean });
defineEmits(["open", "save"]);
</script>
<template>
    <article class="recipe-card">
        <div class="card-media">
            <button
                class="card-image"
                @click="$emit('open', recipe)"
                :aria-label="'Ver ' + recipe.title"
            >
                <RecipeImage
                    :src="recipe.imageUrl || projectPhoto(recipe.id)"
                    :alt="recipe.title"
                />
            </button>
            <button
                class="save-bubble"
                :class="{ active: saved }"
                :aria-pressed="saved"
                :aria-label="saved ? 'Retirar dos guardados' : 'Guardar receita'"
                @click="$emit('save', recipe)"
            >
                <Icon name="bookmark" :size="19" />
            </button>
        </div>
        <div class="card-content">
            <button class="card-title" @click="$emit('open', recipe)">{{ recipe.title }}</button>
            <div class="card-meta">
                <span><Icon name="clock" :size="14" /> {{ recipe.prepTime }} min</span
                ><span>{{ recipe.servings }} porç.</span>
            </div>
        </div>
    </article>
</template>
