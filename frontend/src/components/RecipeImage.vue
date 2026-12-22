<script setup>
import { ref, watch } from "vue";
const props = defineProps({ src: String, alt: String });
const failed = ref(false);
watch(
    () => props.src,
    () => {
        failed.value = false;
    }
);
</script>
<template>
    <img
        v-if="src && !failed"
        :key="src"
        class="recipe-photo"
        :src="src.trim()"
        :alt="alt || ''"
        referrerpolicy="no-referrer"
        @error="failed = true"
    />
    <div v-else class="photo-placeholder">Sem fotografia</div>
</template>
