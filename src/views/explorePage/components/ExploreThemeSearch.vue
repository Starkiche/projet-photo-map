<template>
  <div>
    <!-- Quelles photos apparaissent ici, et invitation à taguer les siennes pour y figurer. -->
    <aside class="theme-info">
      <span class="theme-info__icon"><v-icon :icon="mdiTagHeartOutline" size="20" /></span>
      <div class="theme-info__text">
        <strong>Vos photos aussi peuvent apparaître ici</strong>
        <span>
          On y trouve toutes les photos publiques des albums publics qui ont au moins un tag (les photos de vitrine passent en premier dans
          les recherches). Ajoutez des tags à vos photos publiques pour que la communauté les découvre en cherchant « plage », « montagne »
          ou « coucher de soleil ».
        </span>
      </div>
      <PmBtn variant="outline" v-if="authStore.currentUsername" text="Taguer mes photos" :icon="mdiTagPlusOutline" class="theme-info__cta" @click="router.push({ name: RouteName.MY_PHOTOS, params: { username: authStore.currentUsername }, query: { untagged: '1' } })" />
    </aside>

    <div class="d-flex justify-center mb-4">
      <div style="width: min(500px, 100%)">
        <v-combobox
          v-model="selectedTags"
          v-model:search="tagSearchText"
          :items="tagSuggestions"
          label="Rechercher des tags"
          hint="Combinaison en ET : les photos doivent avoir tous les tags saisis"
          persistent-hint
          multiple
          chips
          closable-chips
          clearable
          :delimiters="[',']"
          :prepend-inner-icon="mdiTagOutline"
          density="comfortable"
          variant="outlined"
          rounded
        >
          <!-- Remplace la ligne par défaut (case à cocher + libellé, jugée trop basique) par une
               puce # + coche à droite seulement si sélectionné, fond teinté au survol/sélection.
               `item` ici est déjà la chaîne brute (Vuetify passe `item: item.raw` à ce slot, cf.
               VSelect.js — pas l'objet interne {title, value, raw}, contrairement à d'autres slots
               Vuetify). -->
          <template #item="{ item: tag, props: itemProps }">
            <v-list-item
              v-bind="itemProps"
              :title="undefined"
              class="theme-search-suggestion"
              :class="{ 'theme-search-suggestion--active': selectedTags.includes(tag) }"
            >
              <template #prepend>
                <v-icon :icon="mdiPound" size="16" class="theme-search-suggestion-icon" />
              </template>
              <span class="theme-search-suggestion-text">{{ tag }}</span>
              <template #append>
                <v-icon v-if="selectedTags.includes(tag)" :icon="mdiCheck" size="16" color="primaryText" />
              </template>
            </v-list-item>
          </template>
        </v-combobox>
        <BaseTypography
          text="Un tag peut contenir des espaces (ex : « coucher de soleil »). Seule une virgule sépare deux tags."
          :variant="ITypographyVariant.caption"
          class="mt-1 text-medium-emphasis font-italic"
          style="font-size: var(--pm-text-2xs)"
        />
      </div>
    </div>

    <!-- Suggestions de tags populaires, défilement continu droite → gauche (jamais interactif au
         clavier/lecteur d'écran, purement une invitation à cliquer) — s'arrête au survol pour
         faciliter le clic. Masqué tant que la liste n'est pas chargée, et une fois qu'au moins un
         tag est sélectionné (l'utilisateur regarde alors les résultats, plus les suggestions). -->
    <div v-if="popularTags.length && selectedTags.length === 0" class="theme-marquee mb-6">
      <div v-for="track in 2" :key="track" class="theme-marquee-track" :aria-hidden="track === 2">
        <button
          v-for="(tag, index) in popularTags"
          :key="`${track}-${tag}`"
          type="button"
          class="theme-marquee-tag"
          :style="{ background: gradientFor(index) }"
          :tabindex="track === 2 ? -1 : 0"
          @click="addTag(tag)"
        >
          {{ tag }}
        </button>
      </div>
    </div>

    <!-- Sans tag choisi : photos taguées au hasard, tous thèmes confondus (nouveau tirage à chaque
         visite). -->
    <div v-if="activeTags.length === 0 && photos.length" class="theme-random-head">
      <v-icon :icon="mdiShuffleVariant" size="18" />
      <span>Au hasard, tous thèmes confondus</span>
      <PmChip :icon="mdiRefresh" class="theme-random-head__reshuffle" :disabled="isLoading" @click="search([])">Nouveau tirage</PmChip>
    </div>

    <div v-if="isLoading && photos.length === 0" class="d-flex justify-center py-8">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div v-else-if="photos.length === 0" class="text-center py-8">
      <BaseTypography
        :text="activeTags.length ? `Aucune photo avec ${activeTagsLabel}` : 'Aucune photo taguée pour l’instant'"
        :variant="ITypographyVariant.body1"
        class="text-medium-emphasis"
      />
    </div>

    <template v-else>
      <div class="theme-masonry" :style="{ '--theme-cols': columnCount }">
        <div v-for="(column, colIndex) in columns" :key="colIndex" :ref="(el) => setColumnEl(el, colIndex)">
          <div v-for="item in column" :key="photoKey(item.photo)" class="theme-masonry__item">
            <ExploreThemePhotoCard :photo="item.photo" :results="photos" :index="item.index" />
          </div>
        </div>
      </div>

      <!-- Repère en bas de la liste : arrivé dessus (400 px avant), la page suivante se charge. -->
      <div v-if="hasMore()" ref="sentinel" class="d-flex justify-center py-6">
        <v-progress-circular v-if="isLoading" indeterminate color="primary" size="28" />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useTagSearch } from '@/composables/feed/useTagSearch'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import { mdiCheck, mdiPound, mdiRefresh, mdiShuffleVariant, mdiTagHeartOutline, mdiTagOutline, mdiTagPlusOutline } from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import type { IFeedPhoto } from '@/services/feedService'
import ExploreThemePhotoCard from './ExploreThemePhotoCard.vue'
import { PALETTE } from '@/assets/styles/palette'

// Cycle de dégradés gris (demande explicite : pas de couleur) pour les puces du bandeau défilant —
// légère variation de nuance entre puces plutôt qu'un aplat unique. Valeurs fixes (pas des
// couleurs de thème type grey700/black500) : ces dernières s'inversent entre thème clair/sombre
// (cf. vuetify.ts), un gradient "toujours gris" ne doit pas se retrouver presque blanc en mode
// sombre — même choix déjà fait pour les couleurs de palier des badges (ProfileBadges.vue).
const MARQUEE_GRADIENTS = [
  `linear-gradient(135deg, ${PALETTE.pmSlate}, ${PALETTE.pmGraphite})`,
  `linear-gradient(135deg, ${PALETTE.pmGray}, ${PALETTE.pmSlate})`,
  `linear-gradient(135deg, ${PALETTE.pmSlate}, ${PALETTE.pmGraphite})`
]
const gradientFor = (index: number) => MARQUEE_GRADIENTS[index % MARQUEE_GRADIENTS.length]

const { isLoading, photos, popularTags, activeTags, hasMore, loadPopularTags, search, loadMore } = useTagSearch()

const authStore = useAuthStore()

const selectedTags = ref<string[]>([])
const tagSearchText = ref('')
let debounceTimeout: ReturnType<typeof setTimeout> | null = null

// Aucune proposition tant que rien n'est tapé (liste des 30 tags populaires jugée trop longue à
// afficher d'un bloc) — dès 2 caractères, on ne propose que les tags qui matchent réellement.
const tagSuggestions = computed(() => {
  const query = tagSearchText.value.trim().toLowerCase()
  if (query.length < 2) return []
  return popularTags.value.filter((tag) => tag.toLowerCase().includes(query))
})

watch(selectedTags, (tags) => {
  if (debounceTimeout) clearTimeout(debounceTimeout)
  debounceTimeout = setTimeout(() => search(tags), 300)
}, { deep: true })

const activeTagsLabel = computed(() =>
  activeTags.value.length === 1 ? `le tag « ${activeTags.value[0]} »` : `la combinaison ${activeTags.value.map((t) => `« ${t} »`).join(' + ')}`
)

// Clic sur une puce du bandeau défilant : ajoute le tag comme s'il avait été saisi dans le champ
// (même `selectedTags`, donc même recherche déclenchée par le watcher ci-dessus).
const addTag = (tag: string) => {
  if (!selectedTags.value.includes(tag)) {
    selectedTags.value = [...selectedTags.value, tag]
  }
}

// Cascade en colonnes fixes : chaque photo est rangée une fois pour toutes dans une colonne (la
// plus courte au moment où elle arrive) et n'en bouge plus — les pages suivantes s'ajoutent en bas
// sans réordonner ce qui est déjà affiché (`column-count` en CSS, utilisé avant, redistribuait tout
// à chaque ajout). Seul un changement du nombre de colonnes (redimensionnement) range à nouveau.
const { width } = useDisplay()
const columnCount = computed(() => (width.value < 560 ? 2 : width.value < 1024 ? 3 : width.value < 1280 ? 4 : 5))
// `index` : position dans `photos` (ordre d'arrivée), pour passer d'une photo à la suivante dans le détail.
const columns = ref<{ photo: IFeedPhoto; index: number }[][]>([])
const columnEls: (HTMLElement | null)[] = []
const setColumnEl = (el: unknown, index: number) => {
  columnEls[index] = el instanceof HTMLElement ? el : null
}
const photoKey = (photo: IFeedPhoto) => photo.dbId ?? `${photo.folder}-${photo.id}`
let placedCount = 0

const placePhotos = () => {
  const count = columnCount.value
  // Nouvelle recherche (liste vidée/remplacée) ou nombre de colonnes changé : on repart de zéro.
  if (photos.value.length < placedCount || columns.value.length !== count) {
    columns.value = Array.from({ length: count }, () => [])
    columnEls.length = 0
    placedCount = 0
  }
  if (placedCount >= photos.value.length) return
  // Hauteur réelle des colonnes déjà affichées ; les photos du lot en cours (pas encore rendues)
  // comptent pour une hauteur estimée (portrait léger).
  const heights = columns.value.map((_, i) => columnEls[i]?.offsetHeight ?? 0)
  const estimate = (columnEls[0]?.offsetWidth || 200) * 1.25
  const next = columns.value.map((col) => [...col])
  photos.value.slice(placedCount).forEach((photo, offset) => {
    const target = heights.indexOf(Math.min(...heights))
    next[target]?.push({ photo, index: placedCount + offset })
    heights[target] = (heights[target] ?? 0) + estimate
  })
  placedCount = photos.value.length
  columns.value = next
}

watch(photos, placePhotos, { immediate: true })
watch(columnCount, placePhotos)

// Défilement infini : la page suivante se charge quand le repère de fin de liste approche.
const sentinel = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

const observeSentinel = () => {
  observer?.disconnect()
  if (!sentinel.value) return
  observer ??= new IntersectionObserver(
    async (entries) => {
      if (!entries.some((entry) => entry.isIntersecting) || isLoading.value) return
      await loadMore()
      // Repère encore visible (grand écran) : le ré-observer relance la vérification.
      observeSentinel()
    },
    { rootMargin: '400px 0px' }
  )
  observer.observe(sentinel.value)
}

watch(sentinel, () => observeSentinel())

// Tags dans l'adresse (?tags=plage,montagne — ex. tag cliqué dans le détail d'une photo).
const route = useRoute()
const tagsFromRoute = () =>
  typeof route.query.tags === 'string'
    ? route.query.tags.split(',').map((t) => t.trim()).filter(Boolean)
    : []
watch(
  () => route.query.tags,
  () => {
    const tags = tagsFromRoute()
    if (tags.length) selectedTags.value = tags
  }
)

onMounted(() => {
  loadPopularTags()
  const tags = tagsFromRoute()
  // Par défaut : un tirage au hasard parmi toutes les photos taguées.
  if (tags.length) selectedTags.value = tags
  else search([])
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
  if (debounceTimeout) clearTimeout(debounceTimeout)
})
</script>

<style scoped>
/* Cascade façon Unsplash plutôt qu'une grille régulière de petites vignettes carrées — chaque photo
   garde ses proportions naturelles. Colonnes construites en JS (placePhotos) pour que l'ordre ne
   bouge pas quand les pages suivantes arrivent ; leur nombre (5 grand écran, 4, 3, 2 sur mobile,
   seuils de la charte) vient de columnCount. */
.theme-masonry {
  display: grid;
  grid-template-columns: repeat(var(--theme-cols), minmax(0, 1fr));
  column-gap: 14px;
  align-items: start;
}

.theme-masonry__item {
  margin-bottom: 14px;
}

/* Mobile : 2 colonnes serrées, plus « liste » qu'une photo par ligne. */
@media (max-width: 559px) {
  .theme-masonry {
    column-gap: 10px;
  }

  .theme-masonry__item {
    margin-bottom: 10px;
  }
}

/* Encart : quelles photos apparaissent, et invitation à taguer les siennes. */
.theme-info {
  max-width: 1160px;
  margin-left: auto;
  margin-right: auto;
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 22px;
  padding: 14px 18px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.theme-info__icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.theme-info__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-size: var(--pm-text-sm);
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.theme-info__text strong {
  font-size: var(--pm-text-md);
  color: rgb(var(--v-theme-on-surface));
}

.theme-info__cta {
  flex-shrink: 0;
}

@media (max-width: 559px) {
  .theme-info {
    flex-wrap: wrap;
    align-items: flex-start;
    padding: 14px;
  }

  .theme-info__text {
    flex-basis: calc(100% - 56px);
  }

  .theme-info__cta {
    width: 100%;
  }
}

/* Intitulé du tirage au hasard (sans tag choisi) et bouton pour un nouveau tirage. */
.theme-random-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.theme-random-head__reshuffle {
  margin-left: auto;
}

/* Bandeau de tags défilant en continu, droite → gauche : 2 copies identiques du même contenu
   côte à côte, animées ensemble sur exactement 100% de la largeur d'UNE copie — boucle sans
   accroc, motif classique. Masque en fondu sur les bords pour que l'entrée/sortie ne soit pas
   une coupure nette. */
.theme-marquee {
  display: flex;
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to right, transparent, black 6%, black 94%, transparent);
  mask-image: linear-gradient(to right, transparent, black 6%, black 94%, transparent);
}

.theme-marquee-track {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  padding-right: 10px;
  animation: theme-marquee-scroll 32s linear infinite;
}

.theme-marquee:hover .theme-marquee-track {
  animation-play-state: paused;
}

@keyframes theme-marquee-scroll {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(-100%);
  }
}

.theme-marquee-tag {
  flex-shrink: 0;
  border: none;
  border-radius: var(--pm-radius-pill);
  padding: 6px 16px;
  font-size: var(--pm-text-sm);
  font-weight: 600;
  color: rgb(var(--v-theme-pmWhite));
  text-shadow: 0 1px 2px rgba(var(--v-theme-pmBlack), var(--pm-alpha-25));
  cursor: pointer;
  transition: transform 0.15s ease;
}

.theme-marquee-tag:hover {
  transform: translateY(-1px);
}
</style>

<!-- Non scopé, volontairement : le menu déroulant de v-combobox (slot #item) est téléporté hors de
     l'arbre DOM de ce composant par v-menu/v-overlay (même contrainte que AuthModal.vue) — un <style scoped> ne l'atteindrait jamais. Classes suffisamment
     spécifiques pour ne pas fuiter sur le reste de l'app. -->
<style>
.theme-search-suggestion {
  border-radius: var(--pm-radius-sm);
  margin: 2px 6px;
}

.theme-search-suggestion .theme-search-suggestion-icon {
  opacity: var(--pm-alpha-60);
}

.theme-search-suggestion-text {
  font-size: var(--pm-text-md);
}

.theme-search-suggestion--active {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.theme-search-suggestion--active .theme-search-suggestion-text {
  font-weight: 600;
  color: rgb(var(--v-theme-primaryText));
}

.theme-search-suggestion--active .theme-search-suggestion-icon {
  opacity: 1;
  color: rgb(var(--v-theme-primaryText));
}
</style>
