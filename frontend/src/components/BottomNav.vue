<script setup>
import Icon from "./Icon.vue";
import FigmaIcon from "./FigmaIcon.vue";
defineProps({ page: String, userName: String });
defineEmits(["navigate"]);
const tabs = [
    ["home", "Início"],
    ["explore", "Explorar"],
    ["publish", "Publicar"],
    ["saved", "Guardados"],
    ["profile", "Perfil"],
];
</script>
<template>
    <nav class="bottom-nav" aria-label="Navegação principal">
        <button
            v-for="[id, label] in tabs"
            :key="id"
            :aria-current="page === id ? 'page' : undefined"
            :class="{ active: page === id }"
            @click="$emit('navigate', id)"
        >
            <span class="nav-symbol" :class="{ publish: id === 'publish' }">
                <Icon v-if="id === 'publish'" name="plus" :size="26" />
                <span v-else-if="id === 'profile'" class="nav-avatar">
                    <template v-if="userName">{{ userName.slice(0, 1).toUpperCase() }}</template>
                    <Icon v-else name="user" :size="19" />
                </span>
                <FigmaIcon v-else :name="id" />
            </span>
            <span>{{ label }}</span>
        </button>
    </nav>
</template>
