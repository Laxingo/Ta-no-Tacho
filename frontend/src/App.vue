<script setup>
import { computed, onMounted, ref, watch } from "vue";
import Icon from "./components/Icon.vue";
import FigmaIcon from "./components/FigmaIcon.vue";
import BottomNav from "./components/BottomNav.vue";
import RecipeImage from "./components/RecipeImage.vue";
import RecipeCard from "./components/RecipeCard.vue";
import RecipeDetails from "./components/RecipeDetails.vue";
import RecipeEditor from "./components/RecipeEditor.vue";
import ReviewsPanel from "./components/ReviewsPanel.vue";
import MealPlans from "./components/MealPlans.vue";
import { useAccount } from "./composables/useAccount.js";
import { useRecipes } from "./composables/useRecipes.js";
import { useLibrary } from "./composables/useLibrary.js";
import { projectPhoto } from "./lib/projectPhotos.js";
import { normalize, loadLocal, saveLocal } from "./lib/planner.js";
import { matchesIngredients, isOnePot } from "./lib/recipeFilters.js";

const page = ref(
    loadLocal("tacho.welcomed", false) || sessionStorage.getItem("tacho.session")
        ? "home"
        : "welcome",
);
const dialog = ref(null),
    error = ref(""),
    saving = ref(false),
    notice = ref("");
const history = ref([]),
    explorePane = ref("results"),
    savedPane = ref("saved"),
    feed = ref("for-you"),
    planRecipe = ref(null);
const chosenIngredients = ref([]),
    ingredientInput = ref(""),
    onlyIngredients = ref(false),
    onePot = ref(false),
    minTime = ref("");
const collectionName = ref(""),
    selectedCollectionId = ref(null),
    savedSearch = ref("");
let toastTimer;
function toast(message) {
    notice.value = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (notice.value = ""), 4000);
}
function scrollTop() {
    window.scrollTo({ top: 0, behavior: "instant" });
}
function openDialog(kind) {
    error.value = "";
    if (dialog.value !== kind) history.value.push(dialog.value);
    dialog.value = kind;
    scrollTop();
}
function back() {
    error.value = "";
    dialog.value = history.value.pop() || null;
    scrollTop();
}
function navigate(next) {
    if (next === "recipes") next = "explore";
    saveLocal("tacho.welcomed", true);
    page.value = next;
    dialog.value = null;
    history.value = [];
    error.value = "";
    scrollTop();
    if (next === "explore") explorePane.value = "results";
    if (next === "plans") planRecipe.value = null;
}
const {
    authentication,
    user,
    authMode,
    authForm,
    profileForm,
    openAccount,
    submitAuth,
    signOut,
    refreshProfile,
    updateProfile,
    deleteProfile,
} = useAccount({ dialog, error, saving, openDialog, toast });
const {
    catalog,
    mode,
    busy,
    search,
    category,
    maxTime,
    restriction,
    categories,
    restrictions,
    filtered,
    selected,
    editing,
    photoBusy,
    photoError,
    form,
    resetFilters,
    loadRecipes,
    openRecipe,
    canEdit,
    openEditor,
    selectPhoto,
    submitRecipe,
    removeRecipe,
} = useRecipes({
    authentication,
    user,
    openAccount,
    dialog,
    error,
    saving,
    openDialog,
    navigate,
    toast,
});
const {
    library,
    toggle,
    addCollection,
    toggleCollection,
    removeCollection,
    saveDraft,
    clearDraft,
} = useLibrary(user, mode, toast);
const token = computed(() => authentication.value?.token);
const savedRecipes = computed(() =>
    catalog.value.filter((r) => library.value.saved.includes(r.id)),
);
const ownRecipes = computed(() => catalog.value.filter((r) => canEdit(r)));
const selectedCollection = computed(() =>
    library.value.collections.find((c) => c.id === selectedCollectionId.value),
);
const shownSaved = computed(() => {
    const list =
        savedPane.value === "own"
            ? ownRecipes.value
            : savedPane.value === "collections" && selectedCollection.value
              ? savedRecipes.value.filter((r) => selectedCollection.value.ids.includes(r.id))
              : savedRecipes.value;
    return list.filter((r) => normalize(r.title).includes(normalize(savedSearch.value)));
});
const visibleRecipes = computed(() =>
    filtered.value.filter(
        (r) =>
            (!minTime.value || r.prepTime >= Number(minTime.value)) &&
            (!onePot.value || isOnePot(r)) &&
            matchesIngredients(r, chosenIngredients.value, onlyIngredients.value),
    ),
);
const suggestions = computed(() =>
    [...new Set(catalog.value.flatMap((r) => (r.ingredients || []).map((i) => i.name)))]
        .sort((a, b) => a.localeCompare(b, "pt"))
        .slice(0, 40),
);
const navPage = computed(() => (page.value === "plans" ? "saved" : page.value));
const title = computed(
    () =>
        ({
            home: "Tá no tacho",
            explore: "Explorar",
            publish: "Publicar",
            saved: "Guardados",
            profile: "Perfil",
            plans: "Planeamento",
        })[page.value] || "Tá no tacho",
);
function setAuth(kind) {
    authMode.value = kind;
    authForm.password = "";
    error.value = "";
    openDialog("auth");
}
async function authenticate() {
    const previous = history.value[history.value.length - 1];
    const pending = planRecipe.value;
    await submitAuth();
    if (user.value) {
        if (previous === "reviews") {
            history.value.pop();
            dialog.value = "reviews";
            scrollTop();
        } else {
            navigate(page.value === "welcome" ? "home" : page.value);
            if (page.value === "plans") planRecipe.value = pending;
        }
    }
}
function logout() {
    signOut();
    navigate("home");
}
function openIngredients() {
    navigate("explore");
    explorePane.value = "ingredients";
}
function addIngredient(value) {
    const item = value.trim();
    if (item && !chosenIngredients.value.some((x) => normalize(x) === normalize(item)))
        chosenIngredients.value.push(item);
    ingredientInput.value = "";
}
function toggleIngredient(item) {
    const i = chosenIngredients.value.findIndex((x) => normalize(x) === normalize(item));
    if (i >= 0) chosenIngredients.value.splice(i, 1);
    else addIngredient(item);
}
function resetAll() {
    resetFilters();
    chosenIngredients.value = [];
    onlyIngredients.value = false;
    onePot.value = false;
    minTime.value = "";
}
function timeFilter(min, max) {
    minTime.value = min;
    maxTime.value = max;
}
function author(recipe) {
    return recipe.authorId === "demo"
        ? "Receita de demonstração"
        : Number(recipe.authorId) === Number(user.value?.id)
          ? user.value.name
          : "Utilizador #" + recipe.authorId;
}
function seeReviews(recipe) {
    selected.value = recipe;
    openDialog("reviews");
}
function addToPlan(recipe) {
    if (mode.value === "demo") {
        toast("O planeamento requer uma receita publicada na API.");
        return;
    }
    navigate("plans");
    planRecipe.value = recipe;
}
async function share(recipe) {
    const text = recipe.title + " — " + recipe.description;
    try {
        if (navigator.share) await navigator.share({ title: recipe.title, text });
        else if (navigator.clipboard) {
            await navigator.clipboard.writeText(text);
            toast("Receita copiada.");
        } else toast("A partilha não está disponível neste navegador.");
    } catch (e) {
        if (e.name !== "AbortError") toast("Não foi possível partilhar.");
    }
}
function startDraft() {
    openEditor();
    if (dialog.value === "editor" && library.value.draft)
        Object.assign(form, JSON.parse(JSON.stringify(library.value.draft)));
}
async function publishRecipe() {
    const hadDraft = !editing.value && !!library.value.draft;
    await submitRecipe();
    if (dialog.value === null && hadDraft) clearDraft();
}
function createCollection() {
    if (addCollection(collectionName.value)) collectionName.value = "";
}
function selectCollection(c) {
    selectedCollectionId.value = c.id;
    savedSearch.value = "";
}
function removeSelectedCollection() {
    if (confirm("Eliminar esta coleção? As receitas continuam guardadas.")) {
        removeCollection(selectedCollectionId.value);
        selectedCollectionId.value = null;
    }
}
onMounted(() => {
    loadRecipes();
    refreshProfile();
});
watch(mode, () => {
    if (mode.value === "live") planRecipe.value = null;
});
</script>

<template>
    <div class="app-shell">
        <header v-if="page !== 'welcome' || dialog" class="app-header">
            <template v-if="dialog || page === 'plans'"
                ><button
                    class="icon-btn back-btn"
                    aria-label="Voltar"
                    @click="dialog ? back() : navigate('saved')"
                >
                    <Icon name="left" :size="24" /></button
                ><strong>{{
                    dialog === "detail"
                        ? "Receita"
                        : dialog === "reviews"
                          ? "Comunidade"
                          : dialog === "editor"
                            ? "Publicar"
                            : dialog === "profile"
                              ? "Editar perfil"
                              : dialog === "auth"
                                ? "Tá no tacho"
                                : title
                }}</strong></template
            >
            <template v-else
                ><h1>{{ title }}</h1>
                <FigmaIcon v-if="page === 'home'" name="home"
            /></template>
        </header>
        <main class="screen" :class="{ 'welcome-screen': page === 'welcome' && !dialog }">
            <template v-if="dialog === 'auth'">
                <div class="auth-lead auth-form-lead">
                    <div class="auth-illustration">
                        <FigmaIcon :name="authMode" />
                    </div>
                    <h1>
                        {{
                            authMode === "register"
                                ? "Junta-te à nossa mesa."
                                : "Que bom ter-te de volta!"
                        }}
                    </h1>
                    <p class="muted">
                        {{
                            authMode === "register"
                                ? "Cria a tua conta e partilha o gosto por cozinhar."
                                : "Entra na tua conta para continuares."
                        }}
                    </p>
                </div>
                <form class="stack-form" @submit.prevent="authenticate">
                    <label v-if="authMode === 'register'"
                        >Nome<input
                            v-model="authForm.name"
                            autocomplete="name"
                            required
                            maxlength="100"
                            placeholder="O teu nome"
                    /></label>
                    <label
                        >Email<input
                            v-model="authForm.email"
                            type="email"
                            autocomplete="email"
                            required
                            placeholder="email@exemplo.pt"
                    /></label>
                    <label
                        >Palavra-passe<input
                            v-model="authForm.password"
                            type="password"
                            :autocomplete="
                                authMode === 'register' ? 'new-password' : 'current-password'
                            "
                            :minlength="authMode === 'register' ? 15 : undefined"
                            required
                            placeholder="A tua palavra-passe"
                    /></label>
                    <p v-if="authMode === 'register'" class="muted small">
                        Pelo menos 15 caracteres.
                    </p>
                    <button
                        v-else
                        type="button"
                        class="text-btn align-right"
                        @click="toast('A recuperação da palavra-passe ainda não está disponível.')"
                    >
                        Esqueceste-te da palavra-passe?
                    </button>
                    <p v-if="error" class="error" role="alert">{{ error }}</p>
                    <button class="btn primary" :disabled="saving">
                        {{
                            saving
                                ? "A processar…"
                                : authMode === "register"
                                  ? "Criar conta"
                                  : "Entrar"
                        }}
                    </button>
                    <button
                        class="btn outline"
                        type="button"
                        @click="setAuth(authMode === 'register' ? 'login' : 'register')"
                    >
                        {{ authMode === "register" ? "Já tenho conta" : "Criar conta" }}
                    </button>
                </form>
            </template>
            <template v-else-if="dialog === 'profile'">
                <h1>Editar perfil</h1>
                <form class="stack-form" @submit.prevent="updateProfile">
                    <div class="profile-avatar">{{ user?.name?.slice(0, 1).toUpperCase() }}</div>
                    <label
                        >Nome<input
                            v-model="profileForm.name"
                            required
                            maxlength="100"
                            autocomplete="name"
                    /></label>
                    <label
                        >Email<input
                            v-model="profileForm.email"
                            type="email"
                            required
                            autocomplete="email"
                    /></label>
                    <label
                        >Preferências culinárias<input
                            v-model="profileForm.preferences"
                            placeholder="Ex.: Massas, Sopas"
                    /></label>
                    <label
                        >Restrições alimentares<input
                            v-model="profileForm.restrictions"
                            placeholder="Ex.: Sem glúten"
                    /></label>
                    <p class="muted small">Separa as preferências e restrições por vírgulas.</p>
                    <p v-if="error" class="error" role="alert">{{ error }}</p>
                    <button class="btn primary" :disabled="saving">Confirmar alterações</button>
                </form>
            </template>
            <RecipeDetails
                v-else-if="dialog === 'detail' && selected"
                :key="selected.id"
                :selected="selected"
                :editable="canEdit(selected)"
                :saved="library.saved.includes(selected.id)"
                :liked="library.liked.includes(selected.id)"
                :error="error"
                :saving="saving"
                @plan="addToPlan"
                @edit="openEditor"
                @remove="removeRecipe"
                @save="(r) => toggle('saved', r.id)"
                @like="(r) => toggle('liked', r.id)"
                @share="share"
                @reviews="seeReviews"
            />
            <RecipeEditor
                v-else-if="dialog === 'editor'"
                :form="form"
                :editing="editing"
                :mode="mode"
                :photo-busy="photoBusy"
                v-model:photo-error="photoError"
                :error="error"
                :saving="saving"
                @submit="publishRecipe"
                @select-photo="selectPhoto"
                @draft="saveDraft(form)"
            />
            <ReviewsPanel
                v-else-if="dialog === 'reviews' && selected"
                :recipe="selected"
                :user="user"
                :token="token"
                :demo="mode === 'demo'"
                @login="setAuth('login')"
            />
            <template v-else-if="dialog === 'settings'">
                <h1>Definições</h1>
                <button class="list-link" @click="openAccount">
                    <span><Icon name="edit" /> Editar perfil</span><Icon name="chevron" />
                </button>
                <button class="btn outline" @click="logout">Terminar sessão</button
                ><button class="btn danger" :disabled="saving" @click="deleteProfile">
                    Eliminar perfil
                </button>
                <p v-if="error" class="error" role="alert">{{ error }}</p>
            </template>
            <template v-else-if="page === 'welcome'">
                <div class="welcome-photo">
                    <RecipeImage
                        :src="projectPhoto('hero')"
                        alt="Ingredientes frescos para cozinhar"
                    />
                </div>
                <h1 class="welcome-logo">Tá no tacho</h1>
                <h2>Há sempre lugar à mesa.</h2>
                <p class="muted">
                    Descobre, guarda e partilha receitas que fazem parte do teu dia.
                </p>
                <div class="welcome-actions">
                    <button class="btn primary" @click="setAuth('register')">Começar</button
                    ><button class="btn outline" @click="setAuth('login')">Já tenho conta</button
                    ><button class="text-btn" @click="navigate('home')">Explorar sem conta</button>
                </div>
            </template>
            <template v-else-if="page === 'home'">
                <div class="chips feed-tabs">
                    <button
                        v-for="[value, label] in [
                            ['for-you', 'Para ti'],
                            ['following', 'A seguir'],
                            ['notifications', 'Notificações'],
                        ]"
                        :key="value"
                        class="chip"
                        :class="{ active: feed === value }"
                        @click="feed = value"
                    >
                        {{ label }}
                    </button>
                </div>
                <button class="feature-banner" @click="openIngredients">
                    <span
                        ><strong>O que tens em casa?</strong
                        ><small>Descobre receitas com os teus ingredientes.</small></span
                    ><FigmaIcon name="ingredients" /><Icon name="chevron" />
                </button>
                <p v-if="mode === 'demo'" class="demo-alert">
                    Modo demonstração · API de receitas indisponível.
                    <button class="text-btn" @click="loadRecipes">Tentar novamente</button>
                </p>
                <p v-if="busy" class="muted" role="status">A carregar receitas…</p>
                <div v-if="feed !== 'for-you'" class="empty">
                    {{
                        feed === "following"
                            ? "A lista de pessoas que segues ainda não está disponível."
                            : "As notificações ainda não estão disponíveis."
                    }}<button class="btn outline" @click="feed = 'for-you'">
                        Voltar às receitas
                    </button>
                </div>
                <template v-else>
                    <p v-if="!busy && !catalog.length" class="empty">
                        Ainda não há receitas publicadas.
                    </p>
                    <article v-for="r in catalog" :key="r.id" class="feed-post">
                        <div class="author-row">
                            <span class="avatar">{{
                                author(r).slice(0, 1).toUpperCase()
                            }}</span><span
                                ><strong>{{ author(r) }}</strong
                                ><small>Receita</small></span
                            >
                        </div>
                        <button
                            class="feed-photo"
                            @click="openRecipe(r)"
                            :aria-label="'Ver ' + r.title"
                        >
                            <RecipeImage :src="r.imageUrl || projectPhoto(r.id)" :alt="r.title" />
                        </button>
                        <div class="feed-actions">
                            <button
                                class="chip"
                                :class="{ active: library.liked.includes(r.id) }"
                                :aria-pressed="library.liked.includes(r.id)"
                                @click="toggle('liked', r.id)"
                            >
                                <Icon name="heart" :size="14" /> Gostar</button
                            ><button class="chip" @click="seeReviews(r)">Comentar</button
                            ><button class="chip" @click="share(r)">Partilhar</button
                            ><button
                                class="chip"
                                :class="{ active: library.saved.includes(r.id) }"
                                :aria-pressed="library.saved.includes(r.id)"
                                @click="toggle('saved', r.id)"
                            >
                                Guardar
                            </button>
                        </div>
                        <h2>{{ r.title }}</h2>
                        <p class="muted small">
                            {{ r.prepTime }} min · {{ r.servings }} porções<span v-if="isOnePot(r)">
                                · 1 tacho</span
                            >
                        </p>
                        <button class="btn outline" @click="openRecipe(r)">Ver receita</button>
                    </article>
                </template>
            </template>
            <template v-else-if="page === 'explore'">
                <template v-if="explorePane === 'ingredients'">
                    <button class="text-btn" @click="explorePane = 'results'">
                        <Icon name="left" /> Voltar a explorar
                    </button>
                    <h2>O que tens em casa?</h2>
                    <p class="muted">Seleciona os ingredientes que já tens.</p>
                    <form class="search-field" @submit.prevent="addIngredient(ingredientInput)">
                        <input
                            v-model="ingredientInput"
                            placeholder="Adicionar ingrediente"
                            aria-label="Ingrediente"
                        /><button class="icon-btn" type="submit" aria-label="Adicionar ingrediente">
                            <Icon name="plus" />
                        </button>
                    </form>
                    <div class="chips">
                        <button
                            v-for="item in chosenIngredients"
                            :key="item"
                            class="chip active"
                            @click="toggleIngredient(item)"
                        >
                            {{ item }} ×
                        </button>
                    </div>
                    <h2>Sugestões</h2>
                    <label class="ingredient-line" v-for="item in suggestions" :key="item"
                        ><input
                            type="checkbox"
                            :checked="
                                chosenIngredients.some((x) => normalize(x) === normalize(item))
                            "
                            @change="toggleIngredient(item)"
                        />{{ item }}</label
                    >
                    <label class="ingredient-line"
                        ><input type="checkbox" v-model="onlyIngredients" /> Só receitas com
                        ingredientes selecionados</label
                    >
                    <button class="btn primary" @click="explorePane = 'results'">
                        Ver receitas ({{ visibleRecipes.length }})
                    </button>
                </template>
                <template v-else-if="explorePane === 'filters'">
                    <button class="text-btn" @click="explorePane = 'results'">
                        <Icon name="left" /> Voltar
                    </button>
                    <h2>Filtros</h2>
                    <h3>Tempo de preparação</h3>
                    <div class="chips">
                        <button
                            class="chip"
                            :class="{ active: !maxTime && !minTime }"
                            @click="timeFilter('', '')"
                        >
                            Todos</button
                        ><button
                            class="chip"
                            :class="{ active: maxTime === '20' }"
                            @click="timeFilter('', '20')"
                        >
                            Até 20 min</button
                        ><button
                            class="chip"
                            :class="{ active: minTime === '30' && maxTime === '45' }"
                            @click="timeFilter('30', '45')"
                        >
                            30–45 min
                        </button>
                    </div>
                    <label class="ingredient-line"
                        ><input v-model="onePot" type="checkbox" /> Um só tacho</label
                    >
                    <label
                        >Categoria<select v-model="category">
                            <option v-for="c in categories" :key="c">{{ c }}</option>
                        </select></label
                    >
                    <label
                        >Restrição alimentar<select v-model="restriction">
                            <option value="">Todas</option>
                            <option v-for="r in restrictions" :key="r">{{ r }}</option>
                        </select></label
                    >
                    <button class="btn primary" @click="explorePane = 'results'">
                        Aplicar filtros</button
                    ><button class="btn outline" @click="resetAll">Limpar filtros</button>
                </template>
                <template v-else>
                    <label class="search-field"
                        ><Icon name="search" /><input
                            v-model="search"
                            placeholder="Pesquisa receitas…"
                            aria-label="Pesquisar receitas"
                    /></label>
                    <button
                        class="feature-banner"
                        :class="{ selected: onePot }"
                        @click="onePot = !onePot"
                    >
                        <span
                            ><strong>Receitas de um só tacho</strong
                            ><small>Menos loiça, mais sabor.</small></span
                        ><FigmaIcon name="clock" /><Icon name="chevron" />
                    </button>
                    <button class="list-link" @click="openIngredients">
                        <span><Icon name="basket" /> O que tenho em casa</span
                        ><Icon name="chevron" />
                    </button>
                    <div class="chips">
                        <button
                            class="chip"
                            :class="{ active: maxTime === '20' }"
                            @click="maxTime === '20' ? timeFilter('', '') : timeFilter('', '20')"
                        >
                            Até 20 min
                        </button>
                        <button
                            class="chip"
                            :class="{ active: minTime === '30' }"
                            @click="minTime === '30' ? timeFilter('', '') : timeFilter('30', '45')"
                        >
                            30–45 min
                        </button>
                        <button class="chip" @click="explorePane = 'filters'">
                            <Icon name="filter" :size="16" /> Filtros
                        </button>
                    </div>
                    <div
                        v-if="
                            chosenIngredients.length ||
                            onePot ||
                            restriction ||
                            category !== 'Todas' ||
                            maxTime
                        "
                        class="section-heading"
                    >
                        <span class="muted small"
                            >{{ visibleRecipes.length }} receitas encontradas</span
                        ><button class="text-btn" @click="resetAll">Limpar</button>
                    </div>
                    <p v-if="mode === 'demo'" class="demo-alert">
                        Modo demonstração.
                        <button class="text-btn" @click="loadRecipes">Atualizar</button>
                    </p>
                    <div class="recipe-grid">
                        <RecipeCard
                            v-for="r in visibleRecipes"
                            :key="r.id"
                            :recipe="r"
                            :saved="library.saved.includes(r.id)"
                            @open="openRecipe"
                            @save="(r) => toggle('saved', r.id)"
                        />
                    </div>
                    <p v-if="!busy && !visibleRecipes.length" class="empty">
                        Não encontrámos receitas com estes filtros.
                    </p>
                </template>
            </template>
            <template v-else-if="page === 'publish'">
                <h2>O que vais partilhar?</h2>
                <button class="feature-banner publish-option" @click="openEditor()">
                    <FigmaIcon name="saved" /><span
                        ><strong>Nova receita</strong
                        ><small>Ingredientes, preparação e fotografia.</small></span
                    ><Icon name="chevron" />
                </button>
                <div class="panel sand">
                    <h2>Momentos à mesa</h2>
                    <p class="muted">
                        A publicação de momentos não está disponível no serviço atual.
                    </p>
                </div>
                <button class="list-link" @click="startDraft" :disabled="!library.draft">
                    <span><Icon name="book" /> Rascunhos {{ library.draft ? "(1)" : "(0)" }}</span
                    ><Icon name="chevron" />
                </button>
                <p v-if="library.draft" class="muted small">O rascunho fica neste dispositivo.</p>
                <button v-if="library.draft" class="text-btn" @click="clearDraft">
                    Eliminar rascunho
                </button>
            </template>
            <template v-else-if="page === 'saved'">
                <div class="chips tabs">
                    <button
                        v-for="[value, label] in [
                            ['saved', 'Guardadas'],
                            ['own', 'Minhas receitas'],
                            ['collections', 'Coleções'],
                        ]"
                        :key="value"
                        class="chip"
                        :class="{ active: savedPane === value }"
                        @click="
                            savedPane = value;
                            selectedCollectionId = null;
                            savedSearch = '';
                        "
                    >
                        {{ label }}
                    </button>
                </div>
                <button class="feature-banner" @click="navigate('plans')">
                    <span
                        ><strong>Planear a semana</strong
                        ><small>Os meus planos e listas de compras</small></span
                    ><Icon name="calendar" :size="34" /><Icon name="chevron" />
                </button>
                <p v-if="savedPane !== 'own'" class="muted small">
                    Guardados e coleções neste dispositivo.
                </p>
                <template v-if="savedPane === 'collections' && !selectedCollection">
                    <form class="search-field" @submit.prevent="createCollection">
                        <input
                            v-model="collectionName"
                            maxlength="60"
                            required
                            placeholder="Nome da coleção"
                            aria-label="Nome da coleção"
                        /><button class="icon-btn" aria-label="Criar coleção">
                            <Icon name="plus" />
                        </button>
                    </form>
                    <button
                        class="list-link"
                        v-for="c in library.collections"
                        :key="c.id"
                        @click="selectCollection(c)"
                    >
                        <span><Icon name="book" /> {{ c.name }} ({{ c.ids.length }})</span
                        ><Icon name="chevron" />
                    </button>
                    <p v-if="!library.collections.length" class="empty">
                        Cria uma coleção para organizar as receitas.
                    </p>
                </template>
                <template v-else-if="savedPane === 'collections' && selectedCollection">
                    <button class="text-btn" @click="selectedCollectionId = null">
                        <Icon name="left" /> Coleções
                    </button>
                    <div class="section-heading">
                        <h2>{{ selectedCollection.name }}</h2>
                        <button class="text-btn danger-text" @click="removeSelectedCollection">
                            Eliminar
                        </button>
                    </div>
                    <p class="muted small">
                        Seleciona as receitas guardadas que queres nesta coleção.
                    </p>
                    <label class="ingredient-line" v-for="r in savedRecipes" :key="r.id"
                        ><input
                            type="checkbox"
                            :checked="selectedCollection.ids.includes(r.id)"
                            @change="toggleCollection(selectedCollection.id, r.id)"
                        />{{ r.title }}</label
                    >
                    <p v-if="!savedRecipes.length" class="empty">
                        Guarda primeiro algumas receitas.
                    </p>
                    <div class="recipe-grid">
                        <RecipeCard
                            v-for="r in shownSaved"
                            :key="r.id"
                            :recipe="r"
                            :saved="true"
                            @open="openRecipe"
                            @save="(r) => toggle('saved', r.id)"
                        />
                    </div>
                </template>
                <template v-else>
                    <label class="search-field"
                        ><Icon name="search" /><input
                            v-model="savedSearch"
                            placeholder="Pesquisar receitas"
                            aria-label="Pesquisar nos guardados"
                    /></label>
                    <div class="recipe-grid">
                        <RecipeCard
                            v-for="r in shownSaved"
                            :key="r.id"
                            :recipe="r"
                            :saved="library.saved.includes(r.id)"
                            @open="openRecipe"
                            @save="(r) => toggle('saved', r.id)"
                        />
                    </div>
                    <p v-if="!shownSaved.length" class="empty">
                        {{
                            savedPane === "saved"
                                ? "Ainda não tens receitas guardadas."
                                : "Ainda não tens receitas nesta lista."
                        }}
                    </p>
                </template>
            </template>
            <template v-else-if="page === 'profile'">
                <div v-if="!user" class="auth-lead">
                    <div class="auth-illustration"><FigmaIcon name="profile" /></div>
                    <h2>O teu espaço à mesa</h2>
                    <p class="muted">
                        Entra na tua conta para gerires o teu perfil e as tuas receitas.
                    </p>
                    <button class="btn primary" @click="setAuth('login')">Entrar</button
                    ><button class="btn outline" @click="setAuth('register')">Criar conta</button>
                </div>
                <template v-else>
                    <div class="profile-lead">
                        <div class="profile-avatar">{{ user.name?.slice(0, 1).toUpperCase() }}</div>
                        <h2>{{ user.name }}</h2>
                        <p class="muted">{{ user.email }}</p>
                        <div class="profile-stats">
                            <span
                                ><strong>{{ ownRecipes.length }}</strong> Receitas</span
                            ><span
                                ><strong>{{ savedRecipes.length }}</strong> Guardadas</span
                            >
                        </div>
                    </div>
                    <div class="form-pair">
                        <button class="btn primary" @click="openAccount">Editar perfil</button
                        ><button class="btn outline" @click="openDialog('settings')">
                            Definições
                        </button>
                    </div>
                    <div
                        v-if="user.preferences?.length || user.restrictions?.length"
                        class="panel sage"
                    >
                        <h2>Preferências</h2>
                        <div class="chips">
                            <span
                                class="chip"
                                v-for="tag in [
                                    ...(user.preferences || []),
                                    ...(user.restrictions || []),
                                ]"
                                :key="tag"
                                >{{ tag }}</span
                            >
                        </div>
                    </div>
                    <div class="section-heading">
                        <h2>As minhas receitas</h2>
                        <button
                            class="text-btn"
                            @click="
                                navigate('saved');
                                savedPane = 'own';
                            "
                        >
                            Ver todas
                        </button>
                    </div>
                    <div class="recipe-grid">
                        <RecipeCard
                            v-for="r in ownRecipes"
                            :key="r.id"
                            :recipe="r"
                            :saved="library.saved.includes(r.id)"
                            @open="openRecipe"
                            @save="(r) => toggle('saved', r.id)"
                        />
                    </div>
                    <p v-if="!ownRecipes.length" class="empty">Publica a tua primeira receita.</p>
                </template>
            </template>
            <div v-if="page === 'plans'" v-show="!dialog" class="plan-content">
                <MealPlans
                    :user="user"
                    :token="token"
                    :catalog="catalog"
                    :demo="mode === 'demo'"
                    :recipe-to-add="planRecipe"
                    @login="setAuth('login')"
                    @open-recipe="openRecipe"
                />
            </div>
        </main>
        <BottomNav
            v-if="page !== 'welcome' && !dialog"
            :page="navPage"
            :user-name="user?.name"
            @navigate="navigate"
        />
        <div v-if="notice" class="toast" role="status">{{ notice }}</div>
    </div>
</template>
