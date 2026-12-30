<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { api } from "../lib/api.js";
import { dateKey, addDays, monday, formatQuantity, loadLocal } from "../lib/planner.js";
import Icon from "./Icon.vue";
import RecipeImage from "./RecipeImage.vue";
import { projectPhoto } from "../lib/projectPhotos.js";

const props = defineProps({
    user: Object,
    token: String,
    catalog: Array,
    recipeToAdd: Object,
    demo: Boolean,
});
const emit = defineEmits(["login", "openRecipe"]);
const page = ref("list"),
    plans = ref([]),
    plan = ref(null),
    day = ref(""),
    error = ref(""),
    busy = ref(false);
const pending = ref(props.recipeToAdd || null),
    shopping = ref([]),
    checked = ref([]);
const planEditing = ref(null),
    itemEditing = ref(null),
    planForm = reactive({ title: "", startDate: "", endDate: "", notes: "" });
const itemForm = reactive({ recipeId: "", date: "", mealType: "lunch", servings: 2, notes: "" });
const types = [
    ["breakfast", "Pequeno-almoço"],
    ["lunch", "Almoço"],
    ["snack", "Lanche"],
    ["dinner", "Jantar"],
];
const recipes = computed(() =>
    props.catalog.filter((r) => Number.isSafeInteger(Number(r.id)) && Number(r.id) > 0),
);
const recipeById = (id) => recipes.value.find((r) => Number(r.id) === Number(id));
const dateText = (value) =>
    new Date(value + "T12:00:00").toLocaleDateString("pt-PT", { day: "numeric", month: "short" });
const days = computed(() => {
    if (!plan.value) return [];
    const result = [];
    let d = new Date(plan.value.startDate + "T12:00:00");
    while (dateKey(d) <= plan.value.endDate && result.length < 366) {
        result.push({
            value: dateKey(d),
            day: d.getDate(),
            weekday: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][d.getDay()],
        });
        d = addDays(d, 1);
    }
    return result;
});
const items = computed(() => (plan.value?.items || []).filter((i) => i.date === day.value));
const checkKey = computed(() => "tacho.shopping.v2." + props.user?.id + "." + plan.value?.id);
const shoppingKey = (item) => item.key + "|" + item.quantity + "|" + item.unit;
async function task(fn) {
    busy.value = true;
    error.value = "";
    try {
        await fn();
    } catch (e) {
        error.value = e.message;
    } finally {
        busy.value = false;
    }
}
async function load() {
    if (props.token)
        await task(async () => {
            plans.value = await api.plans(props.token);
        });
}
async function open(id, usePending = true) {
    await task(async () => {
        plan.value = await api.plan(id, props.token);
        day.value = plan.value.startDate;
        page.value = "detail";
        if (usePending && pending.value) {
            const recipe = pending.value;
            pending.value = null;
            editItem(null, "lunch", recipe);
        }
    });
}
function editPlan(current = null) {
    planEditing.value = current?.id || null;
    const start = monday();
    Object.assign(
        planForm,
        current
            ? {
                  title: current.title,
                  startDate: current.startDate,
                  endDate: current.endDate,
                  notes: current.notes || "",
              }
            : {
                  title: "",
                  startDate: dateKey(start),
                  endDate: dateKey(addDays(start, 6)),
                  notes: "",
              },
    );
    page.value = "form";
    error.value = "";
}
async function savePlan() {
    if (planForm.endDate < planForm.startDate) {
        error.value = "A data final deve ser posterior ou igual à inicial.";
        return;
    }
    await task(async () => {
        const result = await api.savePlan({ ...planForm }, props.token, planEditing.value);
        plans.value = await api.plans(props.token);
        plan.value = await api.plan(result.id, props.token);
        day.value = plan.value.startDate;
        page.value = "detail";
        if (pending.value) {
            const recipe = pending.value;
            pending.value = null;
            editItem(null, "lunch", recipe);
        }
    });
}
function editItem(item = null, type = "lunch", recipe = null) {
    itemEditing.value = item?.id || null;
    Object.assign(
        itemForm,
        item
            ? {
                  recipeId: item.recipeId,
                  date: item.date,
                  mealType: item.mealType,
                  servings: item.servings,
                  notes: item.notes || "",
              }
            : {
                  recipeId: recipe?.id || "",
                  date: day.value,
                  mealType: type,
                  servings: recipe?.servings || 2,
                  notes: "",
              },
    );
    page.value = "item";
    error.value = "";
}
async function reloadPlan() {
    plan.value = await api.plan(plan.value.id, props.token);
}
async function saveItem() {
    await task(async () => {
        await api.savePlanItem(
            plan.value.id,
            {
                ...itemForm,
                recipeId: Number(itemForm.recipeId),
                servings: Number(itemForm.servings),
            },
            props.token,
            itemEditing.value,
        );
        day.value = itemForm.date;
        await reloadPlan();
        page.value = "detail";
    });
}
async function removeItem(item) {
    if (!confirm("Retirar esta refeição do plano?")) return;
    await task(async () => {
        await api.deletePlanItem(plan.value.id, item.id, props.token);
        await reloadPlan();
    });
}
async function removePlan() {
    if (!confirm("Eliminar este plano e as refeições associadas?")) return;
    await task(async () => {
        await api.deletePlan(plan.value.id, props.token);
        plans.value = await api.plans(props.token);
        page.value = "list";
        plan.value = null;
    });
}
async function openShopping() {
    await task(async () => {
        const result = await api.shoppingList(plan.value.id, props.token);
        shopping.value = result.items;
        checked.value = loadLocal(checkKey.value, []);
        page.value = "shopping";
    });
}
function toggleCheck(item) {
    const key = shoppingKey(item);
    const next = checked.value.includes(key)
        ? checked.value.filter((k) => k !== key)
        : [...checked.value, key];
    try {
        localStorage.setItem(checkKey.value, JSON.stringify(next));
        checked.value = next;
    } catch {
        error.value = "Não foi possível guardar a seleção neste dispositivo.";
    }
}
function back() {
    error.value = "";
    if (page.value === "detail" || (page.value === "form" && !planEditing.value)) {
        page.value = "list";
    } else {
        page.value = "detail";
    }
}
watch(() => props.token, load);
onMounted(load);
</script>
<template>
    <template v-if="!user">
        <h1>Os meus planos</h1>
        <div class="panel sage">
            <h2>Organiza as tuas refeições</h2>
            <p>Entra na tua conta para criar planos e aceder-lhes noutros dispositivos.</p>
            <button class="btn primary" @click="emit('login')">Entrar</button>
        </div>
    </template>
    <template v-else>
        <button v-if="page !== 'list'" class="text-btn" @click="back">
            <Icon name="left" /> Voltar
        </button>
        <template v-if="page === 'list'">
            <h1>Os meus planos</h1>
            <p v-if="pending" class="panel sage">
                Escolhe um plano para adicionar <strong>{{ pending.title }}</strong>.
            </p>
            <button class="btn primary" @click="editPlan()">
                <Icon name="plus" /> Criar plano
            </button>
            <p v-if="!plans.length && !busy && !error" class="empty">
                Ainda não tens planos. Cria o primeiro!
            </p>
            <button v-for="p in plans" :key="p.id" class="panel plan-card" @click="open(p.id)">
                <div class="round-illustration"><Icon name="calendar" :size="28" /></div>
                <span
                    ><strong>{{ p.title }}</strong
                    ><small>{{ dateText(p.startDate) }} – {{ dateText(p.endDate) }}</small></span
                ><Icon name="chevron" />
            </button>
        </template>
        <template v-else-if="page === 'form'">
            <h1>{{ planEditing ? "Editar plano" : "Novo plano" }}</h1>
            <form class="stack-form" @submit.prevent="savePlan">
                <label
                    >Nome do plano<input
                        v-model="planForm.title"
                        maxlength="150"
                        required
                        placeholder="Ex.: Refeições da semana"
                /></label>
                <label
                    >Data inicial<input type="date" v-model="planForm.startDate" required
                /></label>
                <label
                    >Data final<input
                        type="date"
                        v-model="planForm.endDate"
                        :min="planForm.startDate"
                        required
                /></label>
                <label
                    >Notas (opcional)<textarea v-model="planForm.notes" maxlength="2000" rows="3" />
                </label>
                <button class="btn primary" :disabled="busy">Guardar plano</button>
            </form>
        </template>
        <template v-else-if="page === 'detail'">
            <h1>{{ plan.title }}</h1>
            <p class="muted">{{ dateText(plan.startDate) }} – {{ dateText(plan.endDate) }}</p>
            <div class="chips">
                <button class="chip" @click="editPlan(plan)">
                    <Icon name="edit" /> Editar plano</button
                ><button class="chip" :disabled="busy" @click="removePlan">
                    <Icon name="trash" /> Eliminar
                </button>
            </div>
            <div class="day-strip">
                <button
                    v-for="d in days"
                    :key="d.value"
                    class="day"
                    :class="{ active: d.value === day }"
                    @click="day = d.value"
                >
                    <span>{{ d.weekday }}</span><strong>{{ d.day }}</strong>
                </button>
            </div>
            <label v-if="days.length === 366"
                >Escolher outro dia<input
                    type="date"
                    v-model="day"
                    :min="plan.startDate"
                    :max="plan.endDate"
            /></label>
            <div v-for="[type, label] in types" :key="type" class="panel meal-slot">
                <h2>{{ label }}</h2>
                <template v-if="items.find((i) => i.mealType === type)">
                    <div v-for="item in items.filter((i) => i.mealType === type)" :key="item.id">
                        <button
                            class="meal-recipe"
                            :disabled="!recipeById(item.recipeId)"
                            @click="emit('openRecipe', recipeById(item.recipeId))"
                        >
                            <RecipeImage
                                :src="
                                    recipeById(item.recipeId)?.imageUrl ||
                                    projectPhoto(item.recipeId)
                                "
                                alt=""
                            /><span
                                ><strong>{{
                                    recipeById(item.recipeId)?.title || "Receita #" + item.recipeId
                                }}</strong
                                ><small>{{ item.servings }} porções</small></span
                            >
                        </button>
                        <p v-if="item.notes" class="muted small">{{ item.notes }}</p>
                        <div class="chips">
                            <button class="chip" @click="editItem(item)">Editar</button
                            ><button class="chip" :disabled="busy" @click="removeItem(item)">
                                Retirar
                            </button>
                        </div>
                    </div>
                </template>
                <button v-else class="btn outline" @click="editItem(null, type)">
                    <Icon name="plus" /> Adicionar receita
                </button>
            </div>
            <button class="btn primary" :disabled="busy" @click="openShopping">
                <Icon name="basket" /> Lista de compras
            </button>
        </template>
        <template v-else-if="page === 'item'">
            <h1>{{ itemEditing ? "Editar refeição" : "Adicionar receita" }}</h1>
            <p v-if="!recipes.length" class="panel sage">
                Não há receitas publicadas disponíveis. Publica uma receita ou verifica a ligação ao
                serviço.
            </p>
            <form class="stack-form" @submit.prevent="saveItem">
                <label
                    >Receita<select
                        v-model="itemForm.recipeId"
                        required
                        :disabled="!recipes.length"
                    >
                        <option value="" disabled>Escolher receita</option>
                        <option v-for="r in recipes" :key="r.id" :value="r.id">
                            {{ r.title }}
                        </option>
                    </select></label
                >
                <label
                    >Dia<input
                        type="date"
                        v-model="itemForm.date"
                        :min="plan.startDate"
                        :max="plan.endDate"
                        required
                /></label>
                <label
                    >Refeição<select v-model="itemForm.mealType">
                        <option v-for="[type, label] in types" :key="type" :value="type">
                            {{ label }}
                        </option>
                    </select></label
                >
                <label
                    >Porções<input
                        type="number"
                        v-model.number="itemForm.servings"
                        min="1"
                        required
                /></label>
                <label
                    >Notas (opcional)<textarea v-model="itemForm.notes" rows="3" maxlength="2000" />
                </label>
                <button class="btn primary" :disabled="busy || !recipes.length">
                    Guardar refeição
                </button>
            </form>
        </template>
        <template v-else>
            <h1>Lista de compras</h1>
            <p class="muted">{{ plan.title }}</p>
            <div class="panel sage">
                <strong
                    >{{ shopping.filter((i) => checked.includes(shoppingKey(i))).length }} de
                    {{ shopping.length }} ingredientes</strong
                >
                <p class="small">As marcas de compra ficam neste dispositivo.</p>
            </div>
            <label
                v-for="item in shopping"
                :key="item.key"
                class="ingredient-line"
                :class="{ done: checked.includes(shoppingKey(item)) }"
                ><input
                    type="checkbox"
                    :checked="checked.includes(shoppingKey(item))"
                    @change="toggleCheck(item)"
                /><span>{{ item.name }}</span
                ><strong>{{ formatQuantity(item.quantity) }} {{ item.unit }}</strong></label
            >
            <p v-if="!shopping.length" class="empty">
                Adiciona refeições ao plano para gerar a lista.
            </p>
        </template>
        <p v-if="busy" role="status" class="muted">A carregar…</p>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button v-if="error && page === 'list'" class="btn outline" @click="load">
            Tentar novamente
        </button>
    </template>
</template>
