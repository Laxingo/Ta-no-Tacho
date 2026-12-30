<script setup>
import { ref, computed, onMounted } from "vue";
import { api } from "../lib/api.js";
import Icon from "./Icon.vue";
const props = defineProps({ recipe: Object, user: Object, token: String, demo: Boolean });
const emit = defineEmits(["login"]);
const data = ref(null),
    error = ref(""),
    busy = ref(false),
    editing = ref(null),
    formOpen = ref(false);
const rating = ref(0),
    comment = ref("");
const mine = computed(() =>
    data.value?.items?.find((r) => Number(r.userId) === Number(props.user?.id)),
);
async function load() {
    if (props.demo) return;
    busy.value = true;
    error.value = "";
    try {
        data.value = await api.reviews(props.recipe.id);
    } catch (e) {
        error.value = e.message;
    } finally {
        busy.value = false;
    }
}
function begin(review = null) {
    if (!props.user) {
        emit("login");
        return;
    }
    editing.value = review?.id ?? null;
    rating.value = review?.rating || 0;
    comment.value = review?.comment || "";
    formOpen.value = true;
    error.value = "";
}
async function submit() {
    if (!rating.value) {
        error.value = "Seleciona uma classificação.";
        return;
    }
    busy.value = true;
    error.value = "";
    try {
        await api.saveReview(
            props.recipe.id,
            { rating: rating.value, comment: comment.value.trim() || null },
            props.token,
            editing.value,
        );
        formOpen.value = false;
        await load();
    } catch (e) {
        error.value = e.message;
    } finally {
        busy.value = false;
    }
}
async function remove(review) {
    if (!confirm("Eliminar esta avaliação?")) return;
    busy.value = true;
    error.value = "";
    try {
        await api.deleteReview(review.id, props.token);
        await load();
    } catch (e) {
        error.value = e.message;
    } finally {
        busy.value = false;
    }
}
onMounted(load);
</script>
<template>
    <h1>Avaliações</h1>
    <p class="muted">{{ recipe.title }}</p>
    <div v-if="demo" class="panel sage">
        As avaliações estão disponíveis nas receitas publicadas quando a API está ligada.
    </div>
    <template v-else>
        <div v-if="data" class="panel sage rating-summary">
            <span class="rating-big">{{ data.averageRating ?? "—" }}</span>
            <div>
                <span class="stars" aria-hidden="true"
                    >{{ "★".repeat(Math.round(data.averageRating || 0))
                    }}{{ "☆".repeat(5 - Math.round(data.averageRating || 0)) }}</span
                >
                <p>{{ data.count }} {{ data.count === 1 ? "avaliação" : "avaliações" }}</p>
            </div>
        </div>
        <button v-if="!formOpen && data" class="btn primary" @click="begin(mine)">
            {{ mine ? "Editar a minha avaliação" : "Avaliar receita" }}
        </button>
        <form v-if="formOpen" class="panel stack-form" @submit.prevent="submit">
            <h2>{{ editing ? "Editar avaliação" : "Como correu?" }}</h2>
            <div class="star-picker" role="group" aria-label="Classificação">
                <button
                    v-for="n in 5"
                    :key="n"
                    type="button"
                    class="star-button"
                    :class="{ selected: n <= rating }"
                    :aria-label="n + ' de 5 estrelas'"
                    :aria-pressed="n === rating"
                    @click="rating = n"
                >
                    {{ n <= rating ? "★" : "☆" }}
                </button>
            </div>
            <label
                >Comentário (opcional)<textarea
                    v-model="comment"
                    maxlength="2000"
                    rows="4"
                    placeholder="Partilha a tua experiência."
                ></textarea>
            </label>
            <button class="btn primary" :disabled="busy">Guardar avaliação</button>
            <button class="btn outline" type="button" @click="formOpen = false">Cancelar</button>
        </form>
        <p v-if="busy" class="muted" role="status">A carregar…</p>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button v-if="error && !data" class="btn outline" @click="load">Tentar novamente</button>
        <p v-if="data && !data.items.length && !busy" class="empty">Ainda não há avaliações.</p>
        <article class="panel" v-for="review in data?.items || []" :key="review.id">
            <div class="section-heading">
                <strong>{{
                    Number(review.userId) === Number(user?.id)
                        ? user.name
                        : "Utilizador #" + review.userId
                }}</strong
                ><span class="stars"
                    >{{ "★".repeat(review.rating) }}{{ "☆".repeat(5 - review.rating) }}</span
                >
            </div>
            <p v-if="review.comment">{{ review.comment }}</p>
            <div v-if="Number(review.userId) === Number(user?.id)" class="chips">
                <button class="chip" @click="begin(review)"><Icon name="edit" /> Editar</button
                ><button class="chip" :disabled="busy" @click="remove(review)">
                    <Icon name="trash" /> Eliminar
                </button>
            </div>
        </article>
    </template>
</template>
