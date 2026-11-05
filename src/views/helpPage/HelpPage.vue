<template>
  <!-- Centre d'aide : recherche, puis cartes carrées par catégorie (un sujet par carte). Admins :
       « Mode édition » pour ajouter / modifier / réordonner catégories et sujets. -->
  <div class="help-page">
    <header class="help-header">
      <span class="help-header__icon"><v-icon :icon="mdiLifebuoy" size="26" /></span>
      <div class="flex-grow-1">
        <h1 class="help-header__title">Aide</h1>
        <p class="help-header__sub">Tout savoir sur Photo Map, sujet par sujet.</p>
      </div>
      <label v-if="authStore.isAdmin" class="help-header__edit">
        <v-switch v-model="editMode" color="primary" density="compact" hide-details inset />
        <span>Mode édition</span>
      </label>
    </header>

    <v-text-field
      v-model="search"
      :prepend-inner-icon="mdiMagnify"
      placeholder="Rechercher dans l'aide"
      variant="solo-filled"
      rounded="pill"
      flat
      clearable
      hide-details
      class="help-search"
    />

    <div v-if="isLoading" class="d-flex justify-center py-10">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <!-- Résultats de recherche -->
    <section v-else-if="isSearching" class="help-category">
      <h2 class="help-category__title">
        {{ searchResults.length ? `${searchResults.length} résultat${searchResults.length > 1 ? 's' : ''}` : 'Aucun résultat' }}
      </h2>
      <div class="help-grid">
        <router-link v-for="topic in searchResults" :key="topic.id" :to="topicRoute(topic)" class="help-card">
          <span class="help-card__icon"><v-icon :icon="helpIcon(topic.icon)" size="28" /></span>
          <span class="help-card__title">{{ topic.title }}</span>
          <span class="help-card__summary">{{ topic.summary }}</span>
        </router-link>
      </div>
    </section>

    <template v-else>
      <section v-for="(category, index) in categories" :key="category.id" class="help-category">
        <div class="help-category__head">
          <span class="help-category__icon"><v-icon :icon="helpIcon(category.icon)" size="20" /></span>
          <h2 class="help-category__title">{{ category.title }}</h2>
          <template v-if="editMode">
            <v-btn :icon="mdiArrowUp" size="small" variant="text" :disabled="index === 0" aria-label="Monter" @click="moveCategory(index, -1)" />
            <v-btn
              :icon="mdiArrowDown"
              size="small"
              variant="text"
              :disabled="index === categories.length - 1"
              aria-label="Descendre"
              @click="moveCategory(index, 1)"
            />
            <v-btn :icon="mdiPencilOutline" size="small" variant="text" aria-label="Modifier la catégorie" @click="openCategoryEditor(category)" />
          </template>
        </div>

        <draggable
          v-model="category.topics"
          item-key="id"
          class="help-grid"
          :disabled="!editMode"
          :animation="180"
          ghost-class="help-card--ghost"
          @end="saveTopicOrder(category)"
        >
          <template #item="{ element: topic }">
            <router-link
              :to="topicRoute(topic)"
              class="help-card"
              :class="{ 'help-card--draft': !topic.published, 'help-card--editing': editMode }"
              @click="editMode && onEditClick($event, topic)"
            >
              <span v-if="!topic.published" class="help-card__badge">Brouillon</span>
              <span class="help-card__icon"><v-icon :icon="helpIcon(topic.icon)" size="28" /></span>
              <span class="help-card__title">{{ topic.title }}</span>
              <span class="help-card__summary">{{ topic.summary }}</span>
              <span v-if="editMode" class="help-card__edit"><v-icon :icon="mdiPencilOutline" size="16" /></span>
            </router-link>
          </template>
          <template v-if="editMode" #footer>
            <button type="button" class="help-card help-card--add" @click="openTopicEditor(undefined, category.id)">
              <v-icon :icon="mdiPlus" size="28" />
              <span class="help-card__title">Ajouter un sujet</span>
            </button>
          </template>
        </draggable>
      </section>

      <BaseBtnPrimary
        v-if="editMode"
        text="Nouvelle catégorie"
        variant="outlined"
        :prepend-icon="mdiPlus"
        class="mt-2"
        @click="openCategoryEditor()"
      />
      <p v-if="editMode" class="help-edit-hint">
        Glissez les cartes pour les réordonner. Un clic sur une carte ouvre son éditeur ; les brouillons ne sont visibles que des admins.
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import useToast from '@/composables/utils/useToast'
import RouteName from '@/router/RouteName'
import { helpErrorOf, helpService, type HelpCategory, type HelpTopicSummary } from '@/services/helpService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import { mdiArrowDown, mdiArrowUp, mdiLifebuoy, mdiMagnify, mdiPencilOutline, mdiPlus } from '@mdi/js'
import { computed, onMounted, ref, watch } from 'vue'
import draggable from 'vuedraggable'
import ModalHelpCategoryEditor from './components/ModalHelpCategoryEditor.vue'
import ModalHelpTopicEditor from './components/ModalHelpTopicEditor.vue'
import { helpIcon } from './helpIcons'

const authStore = useAuthStore()
const modalStore = useModalStore()
const toast = useToast()

const categories = ref<HelpCategory[]>([])
const isLoading = ref(true)
const editMode = ref(false)
const search = ref<string | null>('')
const searchResults = ref<HelpTopicSummary[]>([])
const isSearching = computed(() => (search.value?.trim().length ?? 0) >= 2)

const topicRoute = (topic: HelpTopicSummary) => ({ name: RouteName.HELP_TOPIC, params: { slug: topic.slug } })

const load = async () => {
  try {
    categories.value = await helpService.list()
  } catch (err) {
    toast.displayError({ message: helpErrorOf(err, "Impossible de charger l'aide.") })
  } finally {
    isLoading.value = false
    useLoaderStore().hide()
  }
}
onMounted(load)

let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (q) => {
  clearTimeout(searchTimer)
  if (!isSearching.value) {
    searchResults.value = []
    return
  }
  searchTimer = setTimeout(async () => {
    searchResults.value = await helpService.search(q!.trim()).catch(() => [])
  }, 250)
})

// ─── Mode édition (admin) ───
const onEditClick = (e: MouseEvent, topic: HelpTopicSummary) => {
  e.preventDefault()
  openTopicEditor(topic)
}

const openTopicEditor = (topic?: HelpTopicSummary, categoryId?: number) => {
  modalStore.open({
    component: ModalHelpTopicEditor,
    componentProps: { categories: categories.value, topic, categoryId, onSaved: load }
  })
}

const openCategoryEditor = (category?: HelpCategory) => {
  modalStore.open({ component: ModalHelpCategoryEditor, componentProps: { category, onSaved: load } })
}

const saveTopicOrder = async (category: HelpCategory) => {
  try {
    await helpService.reorderTopics(category.topics.map((t) => t.id))
  } catch (err) {
    toast.displayError({ message: helpErrorOf(err, "L'ordre n'a pas pu être enregistré.") })
  }
}

const moveCategory = async (index: number, delta: number) => {
  const list = [...categories.value]
  const [moved] = list.splice(index, 1)
  list.splice(index + delta, 0, moved!)
  categories.value = list
  try {
    await helpService.reorderCategories(list.map((c) => c.id))
  } catch (err) {
    toast.displayError({ message: helpErrorOf(err, "L'ordre n'a pas pu être enregistré.") })
  }
}
</script>

<style scoped>
.help-page {
  max-width: 1100px;
  margin: 0 auto;
  padding: 24px 16px 96px;
}

.help-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  margin-bottom: 18px;
}

.help-header__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.help-header__title {
  margin: 0;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1.2;
}

.help-header__sub {
  margin: 2px 0 0;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.help-header__edit {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--pm-text-md);
  font-weight: 700;
  cursor: pointer;
}

.help-search {
  margin-bottom: 26px;
}

.help-category {
  margin-bottom: 30px;
}

.help-category__head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.help-category__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
}

.help-category__title {
  flex: 1 1 auto;
  margin: 0;
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.help-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 12px;
}

@media (max-width: 600px) {
  .help-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
}

/* Carte carrée : icône, titre, résumé. */
.help-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  aspect-ratio: 1;
  padding: 16px;
  overflow: hidden;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-md);
  color: inherit;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease,
    border-color 0.15s ease;
}

.help-card:hover {
  border-color: rgba(var(--v-theme-primary), var(--pm-alpha-50));
  box-shadow: var(--pm-shadow-md);
  transform: translateY(-2px);
}

.help-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: 4px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
}

.help-card__title {
  font-size: var(--pm-text-lg);
  font-weight: 800;
  line-height: 1.25;
}

.help-card__summary {
  display: -webkit-box;
  overflow: hidden;
  font-size: var(--pm-text-sm);
  line-height: 1.35;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

@media (max-width: 600px) {
  .help-card {
    padding: 12px;
  }

  .help-card__icon {
    width: 40px;
    height: 40px;
  }

  .help-card__title {
    font-size: var(--pm-text-md);
  }

  .help-card__summary {
    -webkit-line-clamp: 2;
  }
}

.help-card--draft {
  border-style: dashed;
  opacity: var(--pm-alpha-75);
}

.help-card--editing {
  cursor: grab;
}

.help-card--ghost {
  opacity: var(--pm-alpha-35);
}

.help-card__badge {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 2px 8px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-warning), var(--pm-alpha-18));
  font-size: var(--pm-text-2xs);
  font-weight: 700;
}

.help-card__edit {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.help-card--add {
  align-items: center;
  justify-content: center;
  border: 2px dashed rgba(var(--v-theme-primary), var(--pm-alpha-50));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
  box-shadow: none;
  color: rgb(var(--v-theme-primary));
  text-align: center;
}

.help-edit-hint {
  margin-top: 12px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
