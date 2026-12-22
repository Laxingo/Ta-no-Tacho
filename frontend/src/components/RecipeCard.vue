<script setup>
import Icon from "./Icon.vue";
import RecipeImage from "./RecipeImage.vue";
import { projectPhoto } from "../lib/projectPhotos.js";
defineProps({ recipe: Object });
defineEmits(["open", "plan"]);
</script>
<template>
    <article class="recipe-card">
        <button
            class="card-image"
            @click="$emit('open', recipe)"
            :aria-label="'Ver ' + recipe.title"
        >
            <RecipeImage :src="recipe.imageUrl || projectPhoto(recipe.id)" :alt="recipe.title" />
            <span class="image-label">{{ recipe.categories?.[0] || "Receita" }}</span>
        </button>
        <div class="card-content">
            <div class="card-meta">
                <span>
                    <Icon name="clock" :size="15" />
                    {{ recipe.prepTime }} min
                </span>
                <span>
                    <Icon name="people" :size="16" />
                    {{ recipe.servings }} porções
                </span>
            </div>
            <button class="card-title" @click="$emit('open', recipe)">{{ recipe.title }}</button>
            <p>{{ recipe.description }}</p>
            <div class="card-bottom">
                <span class="diet-label">{{ recipe.restrictions?.[0] || "Caseiro" }}</span>
                <button class="text-btn" @click="$emit('plan', recipe)">
                    <Icon name="plus" :size="16" />
                    Planear
                </button>
            </div>
        </div>
    </article>
</template>
