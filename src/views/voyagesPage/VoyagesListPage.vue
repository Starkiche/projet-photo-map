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

        <!-- Bandeau de la page : photo statique, titre, chiffres clés de la bibliothèque. -->
        <PageHeroBanner
          v-if="!embedded"
          :image="libraryBanner"
          :title="pageTitle"
          :subtitle="isOwnProfile ? 'Tous vos voyages, rangés comme des livres sur une étagère.' : 'Les voyages partagés, rangés comme des livres sur une étagère.'"
          eyebrow="Bibliothèque d'albums"
          :icon="mdiBookshelf"
          compact
          focus="50% 60%"
          class="voyages-hero"
        >
          <div v-if="allVoyages.length" class="voyages-hero__stats">
            <span class="voyages-hero__stat"><strong>{{ allVoyages.length }}</strong> album{{ allVoyages.length > 1 ? 's' : '' }}</span>
            <span v-if="countryPrefilters.length" class="voyages-hero__stat"><strong>{{ countryPrefilters.length }}</strong> pays</span>
          </div>
          <template v-if="isOwnProfile && allVoyages.length" #actions>
            <PmBtn :icon="mdiPlus" text="Nouvel album" @click="openAddVoyageModal" />
          </template>
        </PageHeroBanner>

        <!-- Mobile : barre collante en haut de la liste — recherche + bouton « Filtres » (ouvre la feuille
             du bas, VoyagesListSideFilter.vue). Masquée pendant une sélection : la barre d'actions (VoyagesSelectionBar)
             prend sa place, sinon les deux se superposeraient en haut de l'écran. -->
        <div v-if="mobile && !embedded && allVoyages.length && !selectedVoyages.length" class="mobile-filterbar">
          <div class="mobile-filterbar__top">
            <label class="mobile-search">
              <v-icon :icon="mdiMagnify" size="20" />
              <input v-model="searchQuery" type="search" class="mobile-search__input" placeholder="Rechercher un album" enterkeyhint="search" aria-label="Rechercher un album" />
              <button v-if="searchQuery" type="button" class="mobile-search__clear" aria-label="Effacer la recherche" @click.prevent="searchQuery = ''">
                <v-icon :icon="mdiClose" size="16" />
              </button>
            </label>
            <button type="button" class="mobile-filterbar__btn" :class="{ 'mobile-filterbar__btn--on': sheetFilterCount }" aria-label="Filtres" @click="openFilters()">
              <v-icon :icon="mdiTune" size="20" />
              <span v-if="sheetFilterCount" class="mobile-filterbar__badge">{{ sheetFilterCount }}</span>
            </button>
          </div>
        </div>

        <!-- Filtres actifs (PC uniquement : sur mobile, la pastille du bouton « Filtres » les résume). -->
        <div v-if="!mobile && !embedded && activeFilterChips.length" class="d-flex flex-wrap ga-2 px-4 pb-2">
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

        <!-- Chargement : des formes de livres à la place des albums. -->
        <div v-if="isListLoading" class="voyages-grid voyages-grid--skeleton">
          <div v-for="n in 3" :key="n" class="voyages-grid__item voyage-skeleton">
            <SkeletonBlock width="22px" height="100%" radius="6px 0 0 6px" class="voyage-skeleton__spine" />
            <div class="voyage-skeleton__body">
              <SkeletonBlock height="220px" radius="0 10px 0 0" />
              <SkeletonBlock width="55%" height="16px" />
              <SkeletonBlock width="80%" height="12px" />
              <SkeletonBlock width="70%" height="12px" />
              <SkeletonBlock height="40px" radius="10px" class="mt-auto" />
            </div>
          </div>
        </div>
        <template v-else-if="displayedVoyages.length">
          <!-- Une année d'albums n'est dessinée qu'à l'approche de l'écran (content-visibility). -->
          <div v-for="[year, groupedByYear] in voyagesByYear" :key="year" class="voyages-year">
            <v-row class="my-6 justify-center">
              <v-col class="text-center">
                <BaseDivider class="ma-5" />
                <BaseTypography :text="String(year)" :variant="ITypographyVariant.h1" class="font-weight-bold" />
              </v-col>
            </v-row>
            <!-- Grille flex à cartes de largeur fixe (360px, jamais réduite) plutôt qu'un v-row/
                 v-col en pourcentage : avec des colonnes à %, une carte plafonnée à 360px flottait
                 dans une colonne bien plus large dès que peu de colonnes tenaient sur la ligne (ex.
                 2 colonnes à 50% sur un écran de 1300px), laissant un vide énorme de part et
                 d'autre. Ici chaque carte garde toujours sa largeur maximale ; c'est le nombre de
                 colonnes par ligne qui s'ajuste naturellement à la largeur disponible. -->
            <div class="voyages-grid" :class="{ 'voyages-grid--embedded': embedded }">
              <div v-for="voyage in groupedByYear" :key="voyage.id" class="voyages-grid__item">
                <VoyageCard
                  :card-infos="voyage"
                  :max-width="360"
                  :min-height="420"
                  :is-own-profile="isOwnProfile"
                  :selectable="canManageSomeAlbum"
                  :selected="selectedIds.has(voyage.id)"
                  :selection-mode="selectedIds.size > 0"
                  @image-settled="onImageSettled"
                  @voyage-updated="onVoyageUpdated"
                  @toggle-select="toggleSelect(voyage.id)"
                  @long-press="selectedIds.add(voyage.id)"
                />
              </div>
            </div>
          </div>
        </template>
        <EmptyState
          v-else-if="!allVoyages.length"
          :icon="mdiBagSuitcaseOutline"
          :title="isOwnProfile ? 'Vous n\'avez pas encore d\'album' : 'Aucun album pour l\'instant'"
          :subtitle="isOwnProfile ? 'Créez votre premier album pour y ajouter vos photos et le partager.' : undefined"
          :cta-text="isOwnProfile ? 'Créer un album' : undefined"
          :cta-icon="mdiPlus"
          class="mb-3"
          @cta-click="openAddVoyageModal"
        />
        <!-- Aucun résultat avec les filtres : bloc compact (image réduite, textes qui passent à la
             ligne) — l'ancien titre h2 rouge et l'image de 400px débordaient sur mobile. -->
        <div v-else class="voyages-no-result">
          <img src="@/assets/images/ileDeserte.png" alt="" class="voyages-no-result__img" />
          <div class="voyages-no-result__title">Aucun album ne correspond à votre recherche</div>
          <div class="voyages-no-result__text">Essayez d'autres filtres, ou effacez-les pour revoir tous les albums.</div>
          <PmBtn variant="outline" text="Effacer les filtres" :icon="mdiFilterOffOutline" class="mt-2" @click="clearAllFilters()" />
        </div>
      </v-col>
    </v-row>
    <!-- Onglet vertical "Filtres", collé au bord droit de la sidebar profil (repli sur son état
         réduit/déployé, même logique que .adresses-filters-overlay dans AdressesPage.vue). -->
    <div
      v-if="!mobile && !embedded"
      class="voyages-filters-tab"
      :style="{ left: `${profileSidebarCollapsed ? PROFILE_SIDEBAR_RAIL_WIDTH : PROFILE_SIDEBAR_WIDTH}px` }"
      @click="openFilters()"
    >
      <v-icon :icon="mdiTune" size="18" />
      <span class="voyages-filters-tab__label">Filtres</span>
    </div>

    <ScrollToTopButton v-if="!embedded" />
  </v-container>
</template>

<script setup lang="ts">
import PageHeroBanner from '@/components/app/PageHeroBanner.vue'
import libraryBanner from '@/assets/images/banners/library-reading-nook.webp'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import EmptyState from '@/components/app/EmptyState.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import BaseDivider from '@/components/ui-kit/containment/BaseDivider.vue'
import { getInterestByValue } from '@/constants/photographyInterests'
import { useGetVoyagesList } from '@/composables/voyages/useGetVoyagesList'
import {
  PROFILE_SIDEBAR_RAIL_WIDTH,
  PROFILE_SIDEBAR_WIDTH,
  useProfileSidebarCollapsed
} from '@/composables/utils/useProfileSidebarCollapsed'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { useGlobalStore } from '@/stores/globalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { albumDate, getVoyageYear, matchVoyage } from '@/helpers/VoyageFilter.helper'
import { usersService } from '@/services/usersService'
import { mdiBagSuitcaseOutline, mdiBookshelf, mdiClose, mdiFilterOffOutline, mdiMagnify, mdiPlus, mdiTune } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import VoyageCard from './components/VoyageCard.vue'
import VoyagesSelectionBar from './components/VoyagesSelectionBar.vue'
import type { IVoyage } from './interfaces/IVoyage'
import { useAuthStore } from '@/stores/authStore'

// `embedded` : liste de l'onglet Albums du profil (HomePage.vue) — sans bandeau, filtres, recherche
// ni écran de chargement global (l'en-tête du profil est déjà au-dessus).
const props = defineProps<{ username: string; embedded?: boolean }>()

const { mobile } = useDisplay()
const profileSidebarCollapsed = useProfileSidebarCollapsed()
const { voyageListFilter, voyageSearch: searchQuery } = storeToRefs(useFilterVoyagesStore())
const { setVoyageListFilter, resetVoyageListFilter } = useFilterVoyagesStore()
const { toggle_sidebar, sidebarProps } = storeToRefs(useGlobalStore())

// Le sidebar mobile (drawer générique piloté par `meta.sidebar`) instancie
// `VoyagesListSideFilter` séparément de la colonne desktop ci-dessus — il a besoin
// du même `username` pour scoper ses filtres au bon profil.
if (!props.embedded) sidebarProps.value = { username: props.username }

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
const authStore = useAuthStore()
const isOwnProfile = computed(() => authStore.currentUsername === props.username)

// Nom d'affichage du profil consulté (titre "Bibliothèque de …") — le pseudo en attendant ou à défaut.
const profileDisplayName = ref<string | undefined>()
const loadProfileDisplayName = () => {
  profileDisplayName.value = undefined
  if (!props.username || isOwnProfile.value) return
  usersService
    .getByUsername(props.username)
    .then((profile) => (profileDisplayName.value = profile.displayName))
    .catch(() => {})
}
watch(() => props.username, loadProfileDisplayName, { immediate: true })
const pageTitle = computed(() =>
  isOwnProfile.value ? 'Ma bibliothèque' : `Bibliothèque de ${profileDisplayName.value || props.username}`
)

const openFilters = () => {
  toggle_sidebar.value = true
}

// Squelette affiché tant que la liste n'est pas arrivée (sinon « aucun album » s'affichait un instant).
const isListLoading = ref(true)
const displayedVoyages = ref<IVoyage[]>([])
const allVoyages = ref<IVoyage[]>([])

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

// Pays présents dans les albums du profil (chiffre clé du bandeau).
const countryPrefilters = computed(() => {
  const names = new Map<string, string>()
  allVoyages.value.forEach((v) => (v.countries ?? []).forEach((c) => names.set(c.toUpperCase(), c)))
  return Array.from(names, ([value, label]) => ({ value, label }))
})

// Écran de chargement masqué dès les premières couvertures chargées (pas toutes celles de la
// bibliothèque, souvent hors de l'écran).
const FIRST_COVERS_TO_WAIT = 6
const settledCount = ref(0)
let loaderTimeout: ReturnType<typeof setTimeout> | null = null

const onImageSettled = () => {
  settledCount.value++
  if (settledCount.value >= Math.min(displayedVoyages.value.length, FIRST_COVERS_TO_WAIT)) {
    if (loaderTimeout) clearTimeout(loaderTimeout)
    loaderStore.hide()
  }
}

const voyagesByYear = computed(() => {
  const grouped: Record<number, IVoyage[]> = {}

  displayedVoyages.value.forEach((voyage) => {
    const year = getVoyageYear(voyage)
    if (!grouped[year]) {
      grouped[year] = []
    }
    grouped[year].push(voyage)
  })

  // Trier les années par ordre décroissant (plus récent d'abord)
  return Object.keys(grouped)
    .map(Number)
    .sort((a, b) => b - a)
    .reduce(
      (result: [number, IVoyage[]][], year) => {
        result.push([year, grouped[year]!])
        return result
      },
      [] as [number, IVoyage[]][]
    )
})

// Album créé / supprimé ailleurs : liste rechargée (écouteur retiré en quittant la page).
const onTriggerSearch = () => void reloadList()
bus.on(EventBusName.TRIGGER_SEARCH_VOYAGES, onTriggerSearch)

const reloadList = async () => {
  allVoyages.value = await getVoyagesList(props.username)
  // `displayedVoyages` (ce qui est réellement affiché) n'est peuplé que par updateFilters() — sans
  // cet appel, un album supprimé reste visible tant que allVoyages a changé mais pas les filtres.
  await updateFilters()
}

const openAddVoyageModal = () => {
  router.push({ name: RouteName.ADD_ALBUM, params: { username: props.username } })
}

const updateFilters = async () => {
  // Onglet du profil : aucun filtre (ceux de la bibliothèque, gardés dans le store, n'y ont pas
  // d'interface pour être retirés).
  displayedVoyages.value = props.embedded
    ? [...allVoyages.value]
    : allVoyages.value.filter((voyage: IVoyage) => matchVoyage(voyage, { filter: voyageListFilter.value, search: searchQuery.value }))

  // Du plus récent au plus ancien, par date de fin (sinon de début)
  displayedVoyages.value.sort((a: IVoyage, b: IVoyage) => {
    const parseDate = (dateStr: string) => {
      const [day, month, year] = dateStr.split('-').map(Number)
      return new Date(year || 0, (month || 1) - 1, day || 1).getTime()
    }
    return parseDate(albumDate(b)) - parseDate(albumDate(a))
  })
}

watch(voyageListFilter, () => updateFilters(), { deep: true })
watch(searchQuery, () => updateFilters())

const clearAllFilters = () => {
  searchQuery.value = ''
  resetVoyageListFilter()
}
// Recherche et année n'ont d'interface que sur mobile : on les vide en passant en desktop, sinon
// elles resteraient appliquées sans aucun moyen de les retirer.
watch(mobile, (isMobile) => {
  if (isMobile) return
  searchQuery.value = ''
})

onMounted(async () => {
  if (!props.embedded) loaderStore.show()
  try {
    await reloadList()
  } finally {
    isListLoading.value = false
  }
  if (props.embedded) return
  if (!displayedVoyages.value.length) {
    loaderStore.hide()
    return
  }
  loaderTimeout = setTimeout(() => loaderStore.hide(), 10_000)
})

onUnmounted(() => {
  bus.off(EventBusName.TRIGGER_SEARCH_VOYAGES, onTriggerSearch)
  window.removeEventListener('keydown', onKeydown)
  if (loaderTimeout) {
    clearTimeout(loaderTimeout)
  }
})
</script>

<style scoped lang="scss">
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

.voyages-no-result {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  max-width: 420px;
  margin: 8px auto 24px;
  padding: 0 8px;
  text-align: center;
}

.voyages-no-result__img {
  width: min(220px, 60vw);
  height: auto;
  margin-bottom: 4px;
}

.voyages-no-result__title {
  font-size: var(--pm-text-xl);
  font-weight: 700;
  line-height: 1.3;
}

.voyages-no-result__text {
  font-size: var(--pm-text-md);
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.voyages-grid {
  display: flex;
  flex-wrap: wrap;
  /* Les cartes ont déjà un padding-right/bottom interne (VoyageCard.vue), mais il est occupé par
     les pseudo-éléments qui dessinent les pages du livre en profondeur — visuellement, deux cartes
     adjacentes n'ont donc aucun vrai blanc entre elles. Ce gap ajoute un espace réellement visible
     (un peu plus entre deux lignes qu'entre deux cartes d'une même ligne). */
  gap: 24px 12px;
  padding: 0 16px;
}

/* Barre collante mobile, la plus fine possible : juste la recherche et le bouton Filtres, sans fond
   (le champ et le bouton ont leur propre fond). */
.mobile-filterbar {
  position: sticky;
  top: 0;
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
  color: rgb(var(--v-theme-primary));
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

.voyage-skeleton {
  display: flex;
  height: 440px;
  padding: 0 18px 18px 0;
}

.voyage-skeleton__body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 12px;
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0;
  border: 1px solid rgba(var(--v-border-color), 0.12);
  overflow: hidden;
}

.voyage-skeleton__body > :not(:first-child) {
  margin-left: 12px;
  margin-right: 12px;
}

/* Années hors écran : pas dessinées (défilement fluide avec beaucoup d'albums) ; la place est
   réservée (dernière hauteur connue, sinon ~900 px). Par année et non par carte : le menu des
   cartes déborde de la carte et serait rogné. */
.voyages-year {
  content-visibility: auto;
  contain-intrinsic-size: auto 900px;
}

.voyages-grid__item {
  flex: 0 0 360px;
  max-width: 100%;
}

/* Onglet du profil : la colonne du profil a déjà ses marges ; cartes centrées. */
.voyages-grid--embedded {
  justify-content: center;
  padding: 0;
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
