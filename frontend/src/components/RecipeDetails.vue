<script setup>
import { ref, computed, watch, onBeforeUnmount } from "vue";
import Icon from "./Icon.vue";
import RecipeImage from "./RecipeImage.vue";
import { projectPhoto } from "../lib/projectPhotos.js";
import { formatQuantity } from "../lib/planner.js";

const props = defineProps({
    selected: { type: Object, required: true },
    editable: Boolean,
    saved: Boolean,
    liked: Boolean,
    error: String,
    saving: Boolean,
});
const emit = defineEmits(["plan", "edit", "remove", "save", "like", "share", "reviews"]);
const portions = ref(props.selected.servings);
const checked = ref([]);
const view = ref("recipe"),
    step = ref(0),
    seconds = ref(0),
    timerMinutes = ref(5),
    running = ref(false);
let timer;
function stopTimer() {
    clearInterval(timer);
    running.value = false;
}
function startTimer() {
    stopTimer();
    seconds.value = Math.max(1, Math.min(120, Number(timerMinutes.value) || 5)) * 60;
    running.value = true;
    timer = setInterval(() => {
        if (seconds.value > 0) seconds.value--;
        if (!seconds.value) stopTimer();
    }, 1000);
}
function moveStep(change) {
    stopTimer();
    seconds.value = 0;
    step.value += change;
}
function changeView(next) {
    stopTimer();
    seconds.value = 0;
    view.value = next;
    step.value = 0;
    window.scrollTo(0, 0);
}
watch(
    () => props.selected.id,
    () => {
        portions.value = props.selected.servings;
        checked.value = [];
        changeView("recipe");
    },
);
onBeforeUnmount(stopTimer);
const clock = computed(
    () => Math.floor(seconds.value / 60) + ":" + String(seconds.value % 60).padStart(2, "0"),
);
</script>
<template>
    <template v-if="view === 'recipe'">
        <div class="detail-art">
            <RecipeImage
                :src="selected.imageUrl || projectPhoto(selected.id)"
                :alt="selected.title"
            />
        </div>
        <h1 class="recipe-name">{{ selected.title }}</h1>
        <div class="card-meta">
            <span><Icon name="clock" /> {{ selected.prepTime }} min</span
            ><span><Icon name="people" /> {{ selected.servings }} porções</span>
        </div>
        <p>{{ selected.description }}</p>
        <div class="chips">
            <button
                class="chip"
                :class="{ active: liked }"
                @click="emit('like', selected)"
                :aria-pressed="liked"
            >
                <Icon name="heart" :size="16" /> Gostar
            </button>
            <button
                class="chip"
                :class="{ active: saved }"
                @click="emit('save', selected)"
                :aria-pressed="saved"
            >
                <Icon name="bookmark" :size="16" /> Guardar
            </button>
            <button class="chip" @click="emit('share', selected)">
                <Icon name="share" :size="16" /> Partilhar
            </button>
        </div>
        <button class="list-link" @click="emit('reviews', selected)">
            <span><Icon name="star" /> Avaliações e comentários</span><Icon name="chevron" />
        </button>
        <button class="list-link" @click="emit('plan', selected)">
            <span><Icon name="calendar" /> Adicionar ao plano</span><Icon name="chevron" />
        </button>
        <div class="section-heading">
            <h2>Ingredientes</h2>
            <button class="text-btn" @click="changeView('ingredients')">Ver todos</button>
        </div>
    </template>
    <template v-if="view !== 'cook'">
        <template v-if="view === 'ingredients'"
            ><button class="text-btn" @click="changeView('recipe')">
                <Icon name="left" /> Voltar à receita
            </button>
            <h1>Ingredientes</h1></template
        >
        <div class="portion-row">
            <strong>Porções</strong>
            <div class="stepper">
                <button
                    class="icon-btn"
                    :disabled="portions <= 1"
                    @click="portions--"
                    aria-label="Menos porções"
                >
                    <Icon name="minus" /></button
                ><strong>{{ portions }}</strong
                ><button
                    class="icon-btn"
                    :disabled="portions >= 1000"
                    @click="portions++"
                    aria-label="Mais porções"
                >
                    <Icon name="plus" />
                </button>
            </div>
        </div>
        <label
            v-for="(item, i) in selected.ingredients"
            :key="i"
            class="ingredient-line"
            :class="{ done: checked.includes(i) }"
            ><input type="checkbox" v-model="checked" :value="i" /><span>{{ item.name }}</span
            ><strong
                >{{ formatQuantity((item.quantity * portions) / selected.servings) }}
                {{ item.unit }}</strong
            ></label
        >
        <template v-if="view === 'recipe'"
            ><div class="section-heading">
                <h2>Preparação</h2>
                <span class="muted small">{{ selected.steps.length }} passos</span>
            </div>
            <ol class="steps-list">
                <li v-for="(instruction, i) in selected.steps" :key="i">{{ instruction }}</li>
            </ol></template
        >
        <button class="btn primary" @click="changeView('cook')">
            <Icon name="pot" /> Começar a cozinhar
        </button>
        <div v-if="editable && view === 'recipe'" class="form-pair">
            <button class="btn outline" @click="emit('edit', selected)">Editar receita</button
            ><button class="btn danger" :disabled="saving" @click="emit('remove', selected)">
                Eliminar receita
            </button>
        </div>
    </template>
    <template v-else>
        <button class="text-btn" @click="changeView('recipe')">
            <Icon name="left" /> Sair do modo cozinhar
        </button>
        <h1>Passo {{ step + 1 }} de {{ selected.steps.length }}</h1>
        <div class="progress-track">
            <div :style="{ width: ((step + 1) / selected.steps.length) * 100 + '%' }"></div>
        </div>
        <div class="cook-step">
            <span class="step-number">{{ step + 1 }}</span>
            <p>{{ selected.steps[step] }}</p>
        </div>
        <div class="panel sage">
            <h2>Temporizador</h2>
            <label
                >Minutos<input
                    v-model.number="timerMinutes"
                    type="number"
                    min="1"
                    max="120"
                    :disabled="running" /></label
            ><strong class="timer">{{ clock }}</strong
            ><button class="btn outline" @click="running ? stopTimer() : startTimer()">
                {{ running ? "Parar" : "Iniciar" }}
            </button>
        </div>
        <div class="form-pair">
            <button class="btn outline" :disabled="step === 0" @click="moveStep(-1)">
                Anterior</button
            ><button
                class="btn primary"
                @click="step + 1 === selected.steps.length ? changeView('recipe') : moveStep(1)"
            >
                {{ step + 1 === selected.steps.length ? "Terminar" : "Seguinte" }}
            </button>
        </div>
    </template>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
</template>
