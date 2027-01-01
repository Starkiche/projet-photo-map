<template>
  <v-container fluid class="pa-0 mb-5">
    <v-row class="align-start mt-4">
      <!-- Colonne contenu principal (pleine largeur : les filtres vivent désormais dans une
           sidebar masquée par défaut, cf. AppSidebar.vue, ouverte au clic sur "Filtres" ci-dessous
           — plus de colonne dédiée toujours visible sur PC, demande explicite). -->
      <v-col cols="12">
        <!-- "Ajouter un album" est un bouton flottant, voir plus bas. Sur desktop, "Filtres" est un
             onglet vertical collé à la sidebar profil (cf. .voyages-filters-tab plus bas). Sur
             mobile, pas de bouton "Filtres" (demande explicite) : la recherche et les pré-filtres
             ci-dessous le remplacent. -->

        <!-- Bandeau de la page : photo statique, titre, nombre d'albums. -->
        <PageHeroBanner
          :image="libraryBanner"
          :title="pageTitle"
          compact
          title-top
          focus="50% 60%"
          class="voyages-hero"
        >
          <div v-if="allVoyages.length" class="voyages-hero__stats">
            <span class="voyages-hero__stat"><strong>{{ allVoyages.length }}</strong> album{{ allVoyages.length > 1 ? 's' : '' }}</span>
          </div>
          <template v-if="isOwnProfile && allVoyages.length" #actions>
            <PmBtn :icon="mdiPlus" text="Nouvel album" @click="openAddVoyageModal" />
          </template>
        </PageHeroBanner>

        <!-- Barre collante en haut de la liste — recherche, choix de l'affichage, et sur mobile le bouton « Filtres » (ouvre la
             feuille du bas, VoyagesListSideFilter.vue ; sur PC, onglet vertical plus bas). Masquée pendant
             une sélection : sa barre prend la place. -->
        <div v-if="allVoyages.length && !selectedVoyages.length" class="mobile-filterbar">
          <div class="mobile-filterbar__top">
            <label class="mobile-search">
              <v-icon :icon="mdiMagnify" size="20" />
              <input v-model="searchQuery" type="search" class="mobile-search__input" placeholder="Rechercher un album" enterkeyhint="search" aria-label="Rechercher un album" />
              <button v-if="searchQuery" type="button" class="mobile-search__clear" aria-label="Effacer la recherche" @click.prevent="searchQuery = ''">
                <v-icon :icon="mdiClose" size="16" />
              </button>
            </label>
            <!-- Choix de l'affichage (ses propres albums) ; l'icône est celle de l'affichage en cours. -->
            <PmIconBtn
              v-if="isOwnProfile"
              :icon="VIEW_ICONS[viewMode]"
              label="Affichage"
              size="lg"
              variant="frost"
              aria-haspopup="dialog"
              @click="open({ component: ModalAlbumsView })"
            />
            <button v-if="mobile" type="button" class="mobile-filterbar__btn" :class="{ 'mobile-filterbar__btn--on': sheetFilterCount }" aria-label="Filtres" @click="openFilters()">
              <v-icon :icon="mdiTune" size="20" />
              <span v-if="sheetFilterCount" class="mobile-filterbar__badge">{{ sheetFilterCount }}</span>
            </button>
          </div>
        </div>

        <!-- Filtres actifs (PC uniquement : sur mobile, la pastille du bouton « Filtres » les résume). -->
        <div v-if="!mobile && activeFilterChips.length" class="d-flex flex-wrap ga-2 px-4 pb-2">
          <v-chip
            v-for="chip in activeFilterChips"
            :key="chip.key"
            closable
            size="small"
            color="pmSky"
            variant="flat"
            style="color: black"
            @click="removeFilter(chip.key)"
            @click:close="removeFilter(chip.key)"
          >
            {{ chip.label }}
          </v-chip>
        </div>

        <!-- Albums sélectionnés : barre d'action (modifier, partager, supprimer…) collée en haut. -->
        <VoyagesSelectionBar
          v-if="selectedVoyages.length"
          :selected="selectedVoyages"
          :is-own-profile="isOwnProfile"
          @clear="clearSelection"
          @voyage-updated="onVoyageUpdated"
          @voyages-deleted="onVoyagesDeleted"
        />

        <!-- Chargement : des tuiles grises à la place des albums. -->
        <div v-if="isListLoading" class="albums-list" :class="{ 'albums-list--styled': !simplified }">
          <SkeletonBlock v-for="n in 6" :key="n" :height="simplified ? '88px' : '290px'" radius="12px" />
        </div>
        <template v-else-if="allVoyages.length">
          <!-- Recherche ou filtres sans résultat. -->
          <div v-if="!displayedVoyages.length" class="voyages-no-result">
            <div class="voyages-no-result__title">Aucun album ne correspond à votre recherche</div>
            <PmBtn variant="outline" size="sm" text="Effacer les filtres" :icon="mdiFilterOffOutline" @click="clearAllFilters()" />
          </div>
          <!-- Liste par année (grille), ou une ligne défilante par année ou par pays. -->
          <section v-for="group in albumGroups" :key="`${viewMode}-${group.key}`" class="mb-4">
            <h2 class="albums-year">
              {{ group.label }}
              <span class="albums-year__count">{{ group.voyages.length }}</span>
            </h2>
            <component
              :is="showRows ? AlbumsRow : 'div'"
              v-bind="showRows ? { styled: !simplified, scrollKey: `${viewMode}-${group.key}` } : {}"
              :class="{ 'albums-list': !showRows, 'albums-list--styled': !showRows && !simplified }"
            >
              <template v-if="!simplified">
                <AlbumStyledTile
                  v-for="voyage in group.voyages"
                  :key="voyage.id"
                  :data-scroll-anchor="voyage.id"
                  :voyage="voyage"
                  :is-own-profile="isOwnProfile"
                  :selectable="canManageSomeAlbum"
                  :selected="selectedIds.has(voyage.id)"
                  :selection-mode="selectedIds.size > 0"
                  @voyage-updated="onVoyageUpdated"
                  @toggle-select="toggleSelect(voyage.id)"
                  @long-press="selectedIds.add(voyage.id)"
                />
              </template>
              <AlbumListRow
                v-for="voyage in simplified ? group.voyages : []"
                :key="voyage.id"
                :data-scroll-anchor="voyage.id"
                :voyage="voyage"
                :tile="showRows"
                :size-mb="albumSizes ? (albumSizes[voyage.folder] ?? 0) : undefined"
                :selectable="canManageSomeAlbum"
                :selected="selectedIds.has(voyage.id)"
                :selection-mode="selectedIds.size > 0"
                :eager="!showRows && eagerCoverIds.has(voyage.id)"
                @toggle-select="toggleSelect(voyage.id)"
                @long-press="selectedIds.add(voyage.id)"
              />
            </component>
          </section>
        </template>
        <EmptyState
          v-else
          :icon="mdiBagSuitcaseOutline"
          :title="isOwnProfile ? 'Vous n\'avez pas encore d\'album' : 'Aucun album pour l\'instant'"
          :subtitle="isOwnProfile ? 'Créez votre premier album pour y ajouter vos photos et le partager.' : undefined"
          :cta-text="isOwnProfile ? 'Créer un album' : undefined"
          :cta-icon="mdiPlus"
          class="mb-3"
          @cta-click="openAddVoyageModal"
        />
      </v-col>
    </v-row>
    <!-- Onglet vertical "Filtres", collé au bord droit de la sidebar profil (repli sur son état
         réduit/déployé, même logique que .adresses-filters-overlay dans AdressesPage.vue). -->
    <button
      v-if="!mobile"
      type="button"
      class="pm-btn-reset voyages-filters-tab"
      :style="{ left: `${profileSidebarCollapsed ? PROFILE_SIDEBAR_RAIL_WIDTH : PROFILE_SIDEBAR_WIDTH}px` }"
      @click="openFilters()"
    >
      <v-icon :icon="mdiTune" size="18" />
      <span class="voyages-filters-tab__label">Filtres</span>
    </button>

    <!-- Bouton flottant « Nouvel album », juste au-dessus de « remonter en haut ». Masqué pendant
         une sélection, comme la barre de recherche. -->
    <PmIconBtn
      v-if="isOwnProfile && allVoyages.length && !selectedVoyages.length"
      :icon="mdiPlus"
      label="Nouvel album"
      size="xl"
      variant="solid"
      class="add-album-fab"
      :to="{ name: RouteName.ADD_ALBUM, params: { username } }"
    />
    <ScrollToTopButton />
  </v-container>
</template>

<script setup lang="ts">
import PageHeroBanner from '@/components/app/PageHeroBanner.vue'
import libraryBanner from '@/assets/images/banners/library-reading-nook.webp'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { useScrollRestore } from '@/composables/utils/scrollRestore'
import { useAlbumsViewMode } from '@/composables/utils/useAlbumsViewMode'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import EmptyState from '@/components/app/EmptyState.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import { groupByCountry, groupByYear, sortByRecent } from '@/helpers/AlbumGroups.helper'
import { getInterestByValue } from '@/constants/photographyInterests'
import { useGetVoyagesList } from '@/composables/voyages/useGetVoyagesList'
import useModalStore from '@/stores/modalStore'
import {
  PROFILE_SIDEBAR_RAIL_WIDTH,
  PROFILE_SIDEBAR_WIDTH,
  useProfileSidebarCollapsed
} from '@/composables/utils/useProfileSidebarCollapsed'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { useGlobalStore } from '@/stores/globalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { matchVoyage } from '@/helpers/VoyageFilter.helper'
import { usersService } from '@/services/usersService'
import { mdiBagSuitcaseOutline, mdiClose, mdiFilterOffOutline, mdiMagnify, mdiPlus, mdiTune, mdiViewGridOutline, mdiViewStreamOutline } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import AlbumListRow from './components/AlbumListRow.vue'
import AlbumStyledTile from './components/AlbumStyledTile.vue'
import AlbumsRow from './components/AlbumsRow.vue'
import ModalAlbumsView from './components/ModalAlbumsView.vue'
import VoyagesSelectionBar from './components/VoyagesSelectionBar.vue'
import type { IVoyage } from './interfaces/IVoyage'
import { useAuthStore } from '@/stores/authStore'

// Albums d'un profil (/u/:username/albums, le sien comme celui d'un autre). Chez soi, trois affichages au choix
// (bouton « Affichage », useAlbumsViewMode) : liste par année (par défaut), une ligne défilante par
// année, ou une par pays (du plus au moins d'albums). « Affichage simplifié » (même fenêtre, activé par
// défaut) : tuiles simples ; désactivé : chaque album avec son design (AlbumStyledTile.vue). Chez un autre :
// lignes par année et designs, sans choix. Recherche, filtres et sélection dans tous.
const props = defineProps<{ username: string }>()

const { mobile } = useDisplay()
const authStore = useAuthStore()
const isOwnProfile = computed(() => authStore.currentUsername === props.username)
const { mode: ownViewMode, simplified: ownSimplified } = useAlbumsViewMode()
// Chez un autre : toujours une ligne par année, chaque album avec son design.
const viewMode = computed(() => (isOwnProfile.value ? ownViewMode.value : 'years'))
const simplified = computed(() => isOwnProfile.value && ownSimplified.value)
const VIEW_ICONS = { list: mdiViewGridOutline, years: mdiViewStreamOutline, countries: mdiViewStreamOutline }
// Une ligne défilante par année ou par pays (sinon : grille par année).
const showRows = computed(() => viewMode.value === 'years' || viewMode.value === 'countries')
const profileSidebarCollapsed = useProfileSidebarCollapsed()
const { voyageListFilter, voyageSearch: searchQuery } = storeToRefs(useFilterVoyagesStore())
const { setVoyageListFilter, resetVoyageListFilter } = useFilterVoyagesStore()
const { toggle_sidebar, sidebarProps } = storeToRefs(useGlobalStore())

// Le sidebar mobile (drawer générique piloté par `meta.sidebar`) instancie
// `VoyagesListSideFilter` séparément de la colonne desktop ci-dessus — il a besoin
// des albums du profil consulté, déjà chargés par cette page (cf. watch sur `allVoyages`).
sidebarProps.value = { voyages: [] }

const activeFilterChips = computed(() => {
  const f = voyageListFilter.value
  if (!f) return []
  const chips: { key: string; label: string }[] = []
  if (f.country) chips.push({ key: 'country', label: f.country })
  if (f.location) chips.push({ key: 'location', label: f.location })
  if (f.startDate && f.endDate) chips.push({ key: 'dates', label: `${f.startDate} → ${f.endDate}` })
  else if (f.startDate) chips.push({ key: 'dates', label: `À partir du ${f.startDate}` })
  f.tags.forEach((t) => chips.push({ key: `tag:${t}`, label: getInterestByValue(t)?.label ?? t }))
  return chips
})

// Filtres de la feuille (pays, lieu, dates, thèmes) : pastille de compteur sur le bouton « Filtres » mobile.
const sheetFilterCount = computed(() => {
  const f = voyageListFilter.value
  if (!f) return 0
  return [f.country, f.location, f.startDate || f.endDate, f.tags.length].filter(Boolean).length
})

const removeFilter = (key: string) => {
  const f = { ...voyageListFilter.value! }
  if (key === 'country') {
    f.country = ''
    f.location = ''
  } else if (key === 'location') f.location = ''
  else if (key === 'dates') {
    f.startDate = ''
    f.endDate = ''
  } else if (key.startsWith('tag:')) f.tags = f.tags.filter((t) => `tag:${t}` !== key)
  setVoyageListFilter(f)
}
const loaderStore = useLoaderStore()
const { getVoyagesList } = useGetVoyagesList()

// Nom d'affichage du profil consulté (titre « Albums de … » ; le pseudo en attendant ou à défaut).
const profileDisplayName = ref<string | undefined>()
const loadProfile = () => {
  profileDisplayName.value = undefined
  if (!props.username) return
  usersService
    .getByUsername(props.username)
    .then((profile) => (profileDisplayName.value = profile.displayName))
    .catch(() => {})
}
watch(() => props.username, loadProfile, { immediate: true })
const pageTitle = computed(() =>
  isOwnProfile.value ? 'Mes albums' : `Albums de ${profileDisplayName.value || props.username}`
)

const openFilters = () => {
  toggle_sidebar.value = true
}

// Squelette affiché tant que la liste n'est pas arrivée (sinon « aucun album » s'affichait un instant).
const isListLoading = ref(true)
const displayedVoyages = ref<IVoyage[]>([])
const allVoyages = ref<IVoyage[]>([])
watch(allVoyages, (voyages) => (sidebarProps.value = { voyages }))

// Album modifié depuis sa carte (bouton Modifier, ModalEditVoyage.vue) : mis à jour sur place.
// Fusion avec l'existant : la réponse du backend ne contient pas les champs calculés de la liste
// (nombre de photos, propriétaire…).
// Album supprimé : sa carte disparaît aussitôt.
const onVoyagesDeleted = (ids: number[]) => {
  allVoyages.value = allVoyages.value.filter((v) => !ids.includes(v.id))
  displayedVoyages.value = displayedVoyages.value.filter((v) => !ids.includes(v.id))
  ids.forEach((id) => selectedIds.delete(id))
}

// Sélection d'albums (case sur PC, appui long sur mobile) : l'état vit ici, les actions dans
// VoyagesSelectionBar.vue. Réservée à qui peut agir sur au moins un album de la liste (propriétaire,
// ou admin pour la suppression).
const selectedIds = reactive(new Set<number>())
const canManageSomeAlbum = computed(() => isOwnProfile.value || authStore.isAdmin)
const selectedVoyages = computed(() => displayedVoyages.value.filter((v) => selectedIds.has(v.id)))
const toggleSelect = (id: number) => {
  if (selectedIds.has(id)) selectedIds.delete(id)
  else selectedIds.add(id)
}
const clearSelection = () => selectedIds.clear()
// Échap quitte la sélection (PC).
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && selectedIds.size && !document.querySelector('.v-overlay--active')) clearSelection()
}
window.addEventListener('keydown', onKeydown)
// Un album masqué par un filtre ne reste pas sélectionné (l'action porterait sur du caché).
watch(displayedVoyages, (list) => {
  const visible = new Set(list.map((v) => v.id))
  selectedIds.forEach((id) => !visible.has(id) && selectedIds.delete(id))
})

const onVoyageUpdated = (updated: IVoyage) => {
  allVoyages.value = allVoyages.value.map((v) => (v.id === updated.id ? { ...v, ...updated } : v))
  // Ce qui est affiché (`displayedVoyages`) n'est recalculé que par updateFilters() (cf. reloadList).
  updateFilters()
}

// Liste de ses propres albums : place occupée par ses photos dans chaque album (dossier → Mo), même
// calcul que Paramètres › Stockage utilisé. Null tant que non chargée (ou en cas d'erreur : rien d'affiché).
const albumSizes = ref<Record<string, number> | null>(null)
const loadAlbumSizes = () => {
  if (!isOwnProfile.value) return
  usersService
    .getMeStorageAlbums()
    .then((details) => (albumSizes.value = Object.fromEntries(details.albums.map((a) => [a.folder, a.usedMb]))))
    .catch(() => {})
}

// Albums affichés (déjà du plus récent au plus ancien) regroupés par année, ou par pays.
const albumGroups = computed(() =>
  viewMode.value === 'countries' ? groupByCountry(displayedVoyages.value) : groupByYear(displayedVoyages.value)
)

// Liste : couvertures des premiers albums chargées dès l'ouverture, les suivantes à l'approche
// (AlbumListRow.vue).
const EAGER_COVERS = 12
const eagerCoverIds = computed(() => new Set(displayedVoyages.value.slice(0, EAGER_COVERS).map((voyage) => voyage.id)))

const { open } = useModalStore()

// Album créé / supprimé ailleurs : liste rechargée (écouteur retiré en quittant la page).
const onTriggerSearch = () => void reloadList()
bus.on(EventBusName.TRIGGER_SEARCH_VOYAGES, onTriggerSearch)

const reloadList = async () => {
  const voyages = await getVoyagesList(props.username)
  allVoyages.value = voyages
  loadAlbumSizes()
  // `displayedVoyages` (ce qui est réellement affiché) n'est peuplé que par updateFilters() — sans
  // cet appel, un album supprimé reste visible tant que allVoyages a changé mais pas les filtres.
  await updateFilters()
}

const openAddVoyageModal = () => {
  router.push({ name: RouteName.ADD_ALBUM, params: { username: props.username } })
}

const updateFilters = async () => {
  displayedVoyages.value = allVoyages.value.filter((voyage: IVoyage) =>
    matchVoyage(voyage, { filter: voyageListFilter.value, search: searchQuery.value })
  )

  // Du plus récent au plus ancien, par date de fin (sinon de début)
  displayedVoyages.value = sortByRecent(displayedVoyages.value)
}

watch(voyageListFilter, () => updateFilters(), { deep: true })
watch(searchQuery, () => updateFilters())

const clearAllFilters = () => {
  searchQuery.value = ''
  resetVoyageListFilter()
}
// Retour depuis un album : la liste là où on l'avait quittée.
const { restoreScroll } = useScrollRestore()

onMounted(async () => {
  loaderStore.show()
  try {
    await reloadList()
  } finally {
    isListLoading.value = false
    // Petites miniatures chargées au fil du défilement, inutile de les attendre.
    loaderStore.hide()
  }
  await restoreScroll()
})

onUnmounted(() => {
  bus.off(EventBusName.TRIGGER_SEARCH_VOYAGES, onTriggerSearch)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped lang="scss">
/* 2e étage des boutons flottants : même place, ombre et survol que ScrollToTopButton, un cran au-dessus
   (`--fab-bottom` + `--fab-step`, calculés par AppLayoutDefault.vue). */
.add-album-fab {
  position: fixed;
  right: 16px;
  bottom: calc(var(--fab-bottom, 24px) + var(--fab-step, 66px));
  z-index: 1002;
  box-shadow: var(--pm-shadow-strong);
  transition:
    translate 0.2s ease,
    box-shadow 0.2s ease;
}

.add-album-fab:hover {
  translate: 0 -2px;
}

.voyages-hero {
  margin: 4px 16px 16px;
}

/* PC : bandeau plus haut pour laisser respirer la photo. */
@media (min-width: 1024px) {
  .voyages-hero {
    min-height: 400px;
  }
}

.voyages-hero__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.voyages-hero__stat {
  padding: 6px 14px;
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-35));
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  backdrop-filter: blur(6px);
  font-size: var(--pm-text-sm);
}

.voyages-hero__stat strong {
  font-weight: 800;
}

/* Aucun album ne correspond à la recherche ou aux filtres. */
.voyages-no-result {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px 16px;
  margin: 0 16px 12px;
  padding: 10px 16px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  text-align: center;
}

.voyages-no-result__title {
  font-size: var(--pm-text-md);
  font-weight: 700;
  line-height: 1.3;
}

/* Liste « Mes albums » : deux tuiles par ligne sur téléphone, une ligne d'album par rangée sur
   tablette, deux colonnes sur PC. */
.albums-list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  padding: 0 16px;
}

@media (max-width: 559px) {
  .albums-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
}

@media (min-width: 1024px) {
  .albums-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 12px;
  }

  /* PC : la recherche ne s'étire pas sur toute la largeur. */
  .mobile-filterbar__top {
    max-width: 480px;
  }
}

/* Albums avec leur design : un par ligne sur téléphone, autant que la place le permet au-delà. */
.albums-list.albums-list--styled {
  grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
  align-items: start;
  gap: 28px 20px;
  padding-block: 16px 24px;
}

.albums-year {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 8px 16px 8px;
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.albums-year__count {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-sm);
  font-weight: 600;
}

/* Barre collante mobile, la plus fine possible : juste la recherche et le bouton Filtres, sans fond
   (le champ et le bouton ont leur propre fond). Sous le bandeau « Albums de B » s'il est affiché. */
.mobile-filterbar {
  position: sticky;
  top: var(--profile-bar-h, 0px);
  z-index: 5;
  padding: 8px 16px;
  pointer-events: none;
}

.mobile-filterbar > * {
  pointer-events: auto;
}

.mobile-filterbar__top {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* Champ de recherche maison (pilule pleine, ombre légère) : le v-text-field de Vuetify laissait un
   carré blanc visible autour de la pilule. */
.mobile-search {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 44px;
  padding: 0 8px 0 14px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.mobile-search:focus-within {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-ring-focus);
}

.mobile-search__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
  font-size: var(--pm-text-lg);
  appearance: none;
}

.mobile-search__input::placeholder {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.mobile-search__input::-webkit-search-cancel-button {
  display: none;
}

.mobile-search__clear {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: inherit;
  cursor: pointer;
}

.mobile-filterbar__btn {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: 50%;
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  cursor: pointer;
}

.mobile-filterbar__btn--on {
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-primaryText));
}

.mobile-filterbar__btn:focus-visible {
  outline: none;
  box-shadow: var(--pm-ring-focus);
}

.mobile-filterbar__badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  line-height: 18px;
  text-align: center;
}

/* Onglet vertical "Filtres", collé au bord droit de la sidebar profil (position gérée en inline
   style ci-dessus, dépend de son état réduit/déployé) — centré verticalement dans le viewport,
   indépendant du scroll de page. */
.voyages-filters-tab {
  position: fixed;
  top: 50%;
  transform: translateY(-50%);
  z-index: 900;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 14px 8px;
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0;
  background: rgb(var(--v-theme-primary));
  color: white;
  cursor: pointer;
  box-shadow: var(--pm-shadow-md);
  transition:
    left 0.2s ease,
    padding 0.15s ease;
}

.voyages-filters-tab:hover {
  padding-right: 12px;
}

.voyages-filters-tab__label {
  writing-mode: vertical-rl;
  letter-spacing: 0.04em;
  font-weight: 600;
  font-size: var(--pm-text-sm);
}

</style>
