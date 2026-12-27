<script setup>
import { ref, computed, onMounted } from "vue";
import Icon from "./components/Icon.vue";
import RecipeImage from "./components/RecipeImage.vue";
import RecipeCard from "./components/RecipeCard.vue";
import RecipeDetails from "./components/RecipeDetails.vue";
import RecipeEditor from "./components/RecipeEditor.vue";
import { projectPhoto } from "./lib/projectPhotos.js";
import { dateKey, monday, addDays, formatQuantity } from "./lib/planner.js";
import { useAccount } from "./composables/useAccount.js";
import { useRecipes } from "./composables/useRecipes.js";
import { useWeeklyPlan } from "./composables/useWeeklyPlan.js";

const pages = [
  ["recipes", "Receitas", "book"],
  ["plan", "Plano semanal", "calendar"],
  ["shopping", "Lista de compras", "basket"]
];
const page = ref("recipes");
const mobileNav = ref(false);
const dialog = ref(null),
  error = ref(""),
  notice = ref(""),
  saving = ref(false);
let toastTimer;
function toast(message) {
  notice.value = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (notice.value = ""), 3800);
}
function navigate(next) {
  page.value = next;
  mobileNav.value = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function openDialog(kind) {
  error.value = "";
  dialog.value = kind;
}
function closeDialog() {
  if (!saving.value) {
    dialog.value = null;
    error.value = "";
  }
}
const account = useAccount({ dialog, error, saving, openDialog, toast });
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
  deleteProfile
} = account;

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
  removeRecipe
} = useRecipes({
  authentication,
  user,
  openAccount,
  dialog,
  error,
  saving,
  openDialog,
  navigate,
  toast
});

const {
  week,
  days,
  weekLabel,
  slots,
  weekEntries,
  shopping,
  isPurchased,
  purchased,
  planForm,
  addToPlan,
  onRecipeChange,
  submitPlan,
  entriesFor,
  removeEntry,
  updateServings,
  toggleItem,
  clearChecklist,
  weekday,
  today
} = useWeeklyPlan({ catalog, page, dialog, error, openDialog, navigate, toast });

const authSwitchLabel = computed(() =>
  authMode.value === "login" ? "Ainda não tens conta? Regista-te." : "Já tens conta? Entra."
);
const coverPhoto = computed(() => projectPhoto("hero") || projectPhoto("demo-2"));

onMounted(() => {
  loadRecipes();
  refreshProfile();
});
</script>

<template>
  <div class="app-shell" @keydown.esc="closeDialog">
    <header class="site-header">
      <div class="header-inner">
        <button class="brand" @click="navigate('recipes')" aria-label="Tá no Tacho, página inicial">
          <span class="brand-mark">
            <Icon name="pot" :size="27" />
          </span>
          <span>
            tá no
            <em>tacho.</em>
          </span>
        </button>
        <nav :class="{ open: mobileNav }" aria-label="Navegação principal">
          <button v-for="[key, label, icon] in pages" :key="key" :class="{ active: page === key }"
            :aria-current="page === key ? 'page' : undefined" @click="navigate(key)">
            <Icon :name="icon" :size="18" />
            {{ label }}
          </button>
        </nav>
        <div class="header-actions">
          <button class="account-btn" @click="openAccount">
            <Icon name="user" :size="19" />
            <span>{{ user ? user.name.split(" ")[0] : "Entrar" }}</span>
          </button>
          <button class="menu-btn" @click="mobileNav = !mobileNav" aria-label="Menu" :aria-expanded="mobileNav">
            <Icon name="menu" />
          </button>
        </div>
      </div>
    </header>
    <main class="container">
      <div v-if="mode === 'demo'" class="system-note">
        <span class="status-dot"></span>
        <span>
          <strong>Modo demonstração.</strong>
          Receitas de exemplo e dados guardados neste navegador. O catálogo real está
          desligado.
        </span>
        <button class="text-btn" :disabled="busy" @click="loadRecipes">
          <Icon name="refresh" :size="16" />
          Tentar ligação
        </button>
      </div>
      <template v-if="page === 'recipes'">
        <section class="hero">
          <div class="hero-copy">
            <p class="eyebrow">
              <span></span>
              Receitas e planeamento
            </p>
            <h1>
              O que vamos
              <br />
              meter no
              <em>tacho?</em>
            </h1>
            <p>
              Pesquisa receitas, organiza as refeições da semana e cria a tua lista de compras.
            </p>
            <div class="hero-actions">
              <button class="btn primary" @click="navigate('plan')">
                Planear a semana
                <Icon name="arrow" :size="18" />
              </button>
              <button class="btn outline" @click="openEditor()">
                <Icon name="plus" :size="18" />
                Nova receita
              </button>
            </div>
          </div>
          <div class="hero-art">
            <RecipeImage :src="coverPhoto" alt="Fotografia de capa" />
          </div>
        </section>
        <section class="catalog-section" aria-labelledby="catalog-heading">
          <div class="section-head">
            <div>
              <h2 id="catalog-heading">Receitas</h2>
            </div>
            <span class="result-count">
              {{ filtered.length }}
              {{ filtered.length === 1 ? "receita" : "receitas" }}
            </span>
          </div>
          <div class="filters">
            <label class="search-input">
              <Icon name="search" :size="20" />
              <input v-model="search" type="search" placeholder="Pesquisa por nome ou ingrediente"
                aria-label="Pesquisar receitas ou ingredientes" />
            </label>
            <label class="filter-label">
              Tempo
              <select v-model="maxTime">
                <option value="">Qualquer tempo</option>
                <option value="20">Até 20 min</option>
                <option value="30">Até 30 min</option>
                <option value="45">Até 45 min</option>
              </select>
            </label>
            <label class="filter-label">
              Alimentação
              <select v-model="restriction">
                <option value="">Todas</option>
                <option v-for="r in restrictions" :key="r" :value="r">
                  {{ r }}
                </option>
              </select>
            </label>
          </div>
          <div class="category-row" aria-label="Categorias">
            <button v-for="cat in categories" :key="cat" :class="{ selected: category === cat }"
              @click="category = cat">
              {{ cat }}
            </button>
          </div>
          <div v-if="busy" class="empty-state">A carregar receitas…</div>
          <div v-else-if="!filtered.length" class="empty-state">
            <Icon name="search" :size="32" />
            <h3>Nenhuma receita encontrada</h3>
            <p>Experimenta mudar os filtros ou criar uma nova receita.</p>
            <button class="btn outline" @click="resetFilters">Limpar filtros</button>
          </div>
          <div v-else class="recipe-grid">
            <RecipeCard v-for="recipe in filtered" :key="recipe.id" :recipe="recipe" @open="openRecipe"
              @plan="addToPlan" />
          </div>
        </section>
      </template>
      <template v-else>
        <section class="page-heading">
          <div>
            <p class="eyebrow">Organiza a tua semana</p>
            <h1>{{ page === "plan" ? "Plano semanal" : "Lista de compras" }}</h1>
            <p>
              {{
                page === "plan"
                  ? "Escolhe as receitas para cada dia."
                  : "Consulta os ingredientes necessários para a semana."
              }}
            </p>
          </div>
          <button class="btn primary" @click="page === 'plan' ? addToPlan() : navigate('plan')">
            <Icon :name="page === 'plan' ? 'plus' : 'calendar'" />
            {{ page === "plan" ? "Adicionar refeição" : "Ver plano semanal" }}
          </button>
        </section>
        <div class="system-note local-note">
          <Icon name="calendar" :size="17" />
          <span>
            <strong>Rascunho local.</strong>
            Os dados ficam neste navegador até o serviço de planeamento estar ligado.
          </span>
        </div>
        <div class="week-bar">
          <button class="icon-btn" aria-label="Semana anterior" @click="week = addDays(week, -7)">
            <Icon name="left" />
          </button>
          <strong>{{ weekLabel }}</strong>
          <button class="icon-btn" aria-label="Semana seguinte" @click="week = addDays(week, 7)">
            <Icon name="chevron" />
          </button>
          <button class="text-btn today-btn" @click="week = monday()">Esta semana</button>
        </div>
        <template v-if="page === 'plan'">
          <div class="plan-grid">
            <article v-for="day in days" :key="dateKey(day)" class="day-column"
              :class="{ today: dateKey(day) === today }">
              <header>
                <span>{{ weekday(day) }}</span>
                <strong>{{ day.getDate() }}</strong>
              </header>
              <section v-for="meal in slots" :key="meal" class="meal-slot">
                <p>{{ meal }}</p>
                <div v-for="entry in entriesFor(day, meal)" :key="entry.id" class="meal-entry">
                  <strong>{{ entry.recipe.title }}</strong>
                  <label>
                    Porções
                    <input v-model.number="entry.servings" type="number" min="1" max="1000" @blur="updateServings(entry)" />
                  </label>
                  <button class="text-btn" @click="removeEntry(entry.id)">
                    Retirar
                  </button>
                </div>
                <button class="add-slot" @click="addToPlan(null, dateKey(day), meal)"
                  :aria-label="'Adicionar ' + meal + ' de ' + weekday(day)">
                  <Icon name="plus" :size="17" />
                  Adicionar
                </button>
              </section>
            </article>
          </div>
          <div class="plan-summary">
            <div>
              <strong>{{ weekEntries.length }} refeições planeadas</strong>
              <p>A tua lista de compras é calculada automaticamente.</p>
            </div>
            <button class="btn primary" @click="navigate('shopping')">
              <Icon name="basket" />
              Ver lista de compras
              <Icon name="arrow" />
            </button>
          </div>
        </template>
        <template v-else>
          <div class="shopping-layout">
            <section class="shopping-list">
              <div class="shopping-header">
                <div>
                  <h2>Ingredientes</h2>
                  <p>
                    {{ purchased }} de {{ shopping.length }} ingredientes comprados
                  </p>
                </div>
                <button v-if="shopping.length" class="text-btn" @click="clearChecklist">
                  Desmarcar todos
                </button>
              </div>
              <div v-if="!shopping.length" class="empty-state">
                <Icon name="basket" :size="34" />
                <h3>A lista está vazia</h3>
                <p>Adiciona receitas ao plano para calcular os ingredientes.</p>
                <button class="btn outline" @click="navigate('plan')">
                  Planear refeições
                </button>
              </div>
              <label v-for="item in shopping" :key="item.key" class="shopping-row"
                :class="{ done: isPurchased(item) }">
                <input type="checkbox" :checked="isPurchased(item)"
                  @change="toggleItem(item)" />
                <span>{{ item.name }}</span>
                <strong>{{ formatQuantity(item.quantity) }} {{ item.unit }}</strong>
              </label>
            </section>
            <aside class="shopping-aside">
              <Icon name="basket" :size="32" />
              <h3>Resumo da semana</h3>
              <p>
                As quantidades são ajustadas às porções escolhidas e os ingredientes
                com unidades compatíveis são somados.
              </p>
              <div class="mini-stat">
                <strong>{{ weekEntries.length }}</strong>
                <span>refeições da semana</span>
              </div>
            </aside>
          </div>
        </template>
      </template>
    </main>
    <footer class="footer">
      <div class="container footer-inner">
        <span class="footer-brand">
          <Icon name="pot" :size="22" />
          tá no tacho.
        </span>
        <span>Licenciatura em Tecnologias e Desenvolvimento Web - Serviços e Interface para a Cloud 2026/2027</span>
        <span>Grupo 11 - Gonçalo Abreu, Gonçalo Chaves, Sérgio Gonçalves e Sílvia Meder</span>
      </div>
    </footer>
    <Transition>
      <div v-if="notice" class="toast" role="status">
        <Icon name="check" />
        {{ notice }}
      </div>
    </Transition>
    <div v-if="dialog" class="overlay" @click.self="closeDialog">
      <section class="dialog" :class="{ wide: dialog === 'editor' || dialog === 'detail' }" role="dialog"
        aria-modal="true" aria-labelledby="dialog-title">
        <button class="close-btn icon-btn" aria-label="Fechar" @click="closeDialog">
          <Icon name="close" />
        </button>
        <RecipeDetails v-if="dialog === 'detail' && selected" :selected="selected" :editable="canEdit(selected)"
          :error="error" :saving="saving" @plan="addToPlan" @edit="openEditor" @remove="removeRecipe" />
        <div v-else class="dialog-body">
          <template v-if="dialog === 'auth'">
            <p class="eyebrow">A tua conta</p>
            <h2 id="dialog-title">
              {{ authMode === "login" ? "Bem-vindo de volta." : "Cria a tua conta." }}
            </h2>
            <p v-if="mode === 'demo'" class="muted small">
              Para entrar, o serviço de utilizadores tem de estar disponível.
            </p>
            <form class="stack-form" @submit.prevent="submitAuth">
              <label v-if="authMode === 'register'">
                Nome
                <input v-model="authForm.name" autocomplete="name" required maxlength="100" />
              </label>
              <label>
                Email
                <input v-model="authForm.email" type="email" autocomplete="email" required />
              </label>
              <label>
                Palavra-passe
                <input v-model="authForm.password" type="password" :autocomplete="authMode === 'register'
                  ? 'new-password'
                  : 'current-password'
                  " :minlength="authMode === 'register' ? 15 : undefined" required />
              </label>
              <p v-if="authMode === 'register'" class="muted small">
                Usa pelo menos 15 caracteres.
              </p>
              <p v-if="error" class="error" role="alert">{{ error }}</p>
              <button class="btn primary" :disabled="saving">
                {{
                  saving
                    ? "Aguarda…"
                    : authMode === "login"
                      ? "Entrar"
                      : "Criar conta"
                }}
              </button>
              <button type="button" class="text-btn" @click="
                authMode = authMode === 'login' ? 'register' : 'login';
              error = '';
              ">
                {{ authSwitchLabel }}
              </button>
            </form>
          </template>
          <template v-else-if="dialog === 'profile'">
            <p class="eyebrow">Perfil</p>
            <h2 id="dialog-title">O meu perfil</h2>
            <form class="stack-form" @submit.prevent="updateProfile">
              <label>
                Nome
                <input v-model="profileForm.name" required maxlength="100" />
              </label>
              <label>
                Email
                <input v-model="profileForm.email" type="email" required />
              </label>
              <label>
                Preferências (separadas por vírgula)
                <input v-model="profileForm.preferences" placeholder="Massas, sopas" />
              </label>
              <label>
                Restrições (separadas por vírgula)
                <input v-model="profileForm.restrictions" placeholder="Vegetariano, sem glúten" />
              </label>
              <p v-if="error" class="error" role="alert">{{ error }}</p>
              <button class="btn primary" :disabled="saving">Guardar</button>
              <div class="dialog-actions">
                <button type="button" class="btn outline" @click="signOut">
                  Terminar sessão
                </button>
                <button type="button" class="btn danger" :disabled="saving" @click="deleteProfile">
                  Eliminar conta
                </button>
              </div>
            </form>
          </template>

          <RecipeEditor v-else-if="dialog === 'editor'" :form="form" :editing="editing" :mode="mode"
            :photo-busy="photoBusy" v-model:photo-error="photoError" :error="error" :saving="saving"
            @submit="submitRecipe" @select-photo="selectPhoto" />
          <template v-else-if="dialog === 'plan'">
            <p class="eyebrow">Plano semanal</p>
            <h2 id="dialog-title">Adicionar refeição</h2>
            <form class="stack-form" @submit.prevent="submitPlan">
              <label>
                Receita
                <select v-model="planForm.recipeId" required @change="onRecipeChange">
                  <option value="" disabled>Escolher receita</option>
                  <option v-for="r in catalog" :key="r.id" :value="String(r.id)">
                    {{ r.title }}
                  </option>
                </select>
              </label>

              <label>
                Dia
                <input v-model="planForm.date" type="date" required />
              </label>

              <label>
                Refeição
                <select v-model="planForm.meal">
                  <option v-for="meal in slots" :key="meal">{{ meal }}</option>
                </select>
              </label>
              <label>
                Porções
                <input v-model.number="planForm.servings" type="number" min="1" max="1000" required />
              </label>
              <p v-if="error" role="alert" class="error">{{ error }}</p>
              <button class="btn primary">Adicionar ao plano</button>
            </form>
          </template>
        </div>
      </section>
    </div>
  </div>
</template>
