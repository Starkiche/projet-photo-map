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

        <!-- Titre de la page : "Ma bibliothèque" sur son profil, "Bibliothèque de <nom>" sinon (nom d'affichage
             du profil, pseudo en attendant / à défaut), avec le nombre d'albums et de pays. -->
        <header class="voyages-title">
          <span class="voyages-title__icon"><v-icon :icon="mdiBookshelf" size="22" /></span>
          <div class="voyages-title__text">
            <h1 class="voyages-title__heading">{{ pageTitle }}</h1>
            <p v-if="allVoyages.length" class="voyages-title__sub">
              {{ allVoyages.length }} album{{ allVoyages.length > 1 ? 's' : '' }}
              <template v-if="countryPrefilters.length">
                · {{ countryPrefilters.length }} pays
              </template>
            </p>
          </div>
        </header>

        <!-- Mobile : recherche par nom + pré-filtres en un tap (pays et années réellement présents
             dans les albums du profil). Le pays passe par le même filtre que la sidebar (store), la
             recherche et l'année sont propres à cette page. -->
        <div v-if="mobile && allVoyages.length" class="px-4 pt-2 pb-2">
          <v-text-field
            v-model="searchQuery"
            :prepend-inner-icon="mdiMagnify"
            placeholder="Rechercher un album"
            density="compact"
            variant="solo-filled"
            rounded="pill"
            flat
            clearable
            hide-details
            class="mb-2"
          />
          <div v-if="countryPrefilters.length > 1" class="prefilters-row d-flex ga-2 mb-2">
            <v-chip
              v-for="country in countryPrefilters"
              :key="country.value"
              size="small"
              color="primary"
              :variant="selectedCountry === country.value ? 'flat' : 'outlined'"
              class="flex-shrink-0"
              :title="country.label"
              :aria-label="country.label"
              @click="toggleCountry(country.value)"
            >
              <!-- Drapeau seul ; le nom ne s'affiche qu'à défaut de drapeau connu. -->
              <img v-if="country.code" :src="getFlagUrl(country.code)" width="24" height="18" class="rounded-sm" alt="" />
              <template v-else>{{ country.label }}</template>
            </v-chip>
          </div>
          <div v-if="yearPrefilters.length > 1" class="prefilters-row d-flex ga-2">
            <v-chip
              v-for="year in yearPrefilters"
              :key="year"
              size="small"
              color="primary"
              :variant="selectedYear === year ? 'flat' : 'outlined'"
              class="flex-shrink-0"
              @click="selectedYear = selectedYear === year ? null : year"
            >
              {{ year }}
            </v-chip>
          </div>
        </div>

        <!-- Filtres actifs -->
        <div v-if="activeFilterChips.length" class="d-flex flex-wrap ga-2 px-4 pb-2">
          <v-chip
            v-for="chip in activeFilterChips"
            :key="chip.key"
            closable
            size="small"
            color="#4a90d9"
            variant="flat"
            style="color: black"
            @click="removeFilter(chip.key)"
            @click:close="removeFilter(chip.key)"
          >
            {{ chip.label }}
          </v-chip>
        </div>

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
            <div class="voyages-grid">
              <div v-for="voyage in groupedByYear" :key="voyage.id" class="voyages-grid__item">
                <VoyageCard
                  :card-infos="voyage"
                  :max-width="360"
                  :min-height="420"
                  :is-own-profile="isOwnProfile"
                  @image-settled="onImageSettled"
                  @voyage-updated="onVoyageUpdated"
                  @voyage-deleted="onVoyageDeleted"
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
          <BaseBtnPrimary text="Effacer les filtres" variant="outlined" :prepend-icon="mdiFilterOffOutline" class="mt-2" @click="clearAllFilters()" />
        </div>
      </v-col>
    </v-row>
    <!-- Onglet vertical "Filtres", collé au bord droit de la sidebar profil (repli sur son état
         réduit/déployé, même logique que .adresses-filters-overlay dans AdressesPage.vue). -->
    <div
      v-if="!mobile"
      class="voyages-filters-tab"
      :style="{ left: `${profileSidebarCollapsed ? PROFILE_SIDEBAR_RAIL_WIDTH : PROFILE_SIDEBAR_WIDTH}px` }"
      @click="openFilters()"
    >
      <v-icon :icon="mdiTune" size="18" />
      <span class="voyages-filters-tab__label">Filtres</span>
    </div>

    <ScrollToTopButton />

    <!-- Bouton "Ajouter un album" : même gabarit que ScrollToTopButton.vue (anneau + bouton
         circulaire élevé), même traitement que le bouton "Ajouter une adresse" de AdressesPage.vue. -->
    <div
      v-if="isOwnProfile && allVoyages.length"
      class="add-voyage-fab-wrapper"
    >
      <svg class="add-voyage-fab-ring" width="56" height="56" viewBox="0 0 56 56">
        <circle class="add-voyage-fab-ring__circle" cx="28" cy="28" r="26" fill="none" stroke-width="3" />
      </svg>
      <v-btn
        :icon="mdiPlus"
        class="add-voyage-fab"
        size="44"
        variant="elevated"
        color="primary"
        title="Ajouter un album"
        @click="openAddVoyageModal"
      />
    </div>
  </v-container>
</template>

<script setup lang="ts">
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
import { buildCountryCodeLookup, getFlagUrl } from '@/helpers/Flag.helper'
import { getAllPays } from '@/services/paysService'
import { usersService } from '@/services/usersService'
import { mdiBagSuitcaseOutline, mdiBookshelf, mdiFilterOffOutline, mdiMagnify, mdiPlus, mdiTune } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import VoyageCard from './components/VoyageCard.vue'
import type { IVoyage } from './interfaces/IVoyage'
import { useAuthStore } from '@/stores/authStore'

const props = defineProps<{ username: string }>()

const { mobile } = useDisplay()
const profileSidebarCollapsed = useProfileSidebarCollapsed()
const { voyageListFilter } = storeToRefs(useFilterVoyagesStore())
const { setVoyageListFilter, resetVoyageListFilter } = useFilterVoyagesStore()
const { toggle_sidebar, sidebarProps } = storeToRefs(useGlobalStore())

// Le sidebar mobile (drawer générique piloté par `meta.sidebar`) instancie
// `VoyagesListSideFilter` séparément de la colonne desktop ci-dessus — il a besoin
// du même `username` pour scoper ses filtres au bon profil.
sidebarProps.value = { username: props.username }

const activeFilterChips = computed(() => {
  const f = voyageListFilter.value
  if (!f) return []
  const chips: { key: string; label: string }[] = []
  // Sur mobile, le pays choisi est déjà mis en évidence dans les pré-filtres : pas de doublon.
  if (f.country && !(mobile.value && countryPrefilters.value.length > 1)) chips.push({ key: 'country', label: f.country })
  if (f.location) chips.push({ key: 'location', label: f.location })
  if (f.startDate && f.endDate) chips.push({ key: 'dates', label: `${f.startDate} → ${f.endDate}` })
  else if (f.startDate) chips.push({ key: 'dates', label: `À partir du ${f.startDate}` })
  f.tags.forEach((t) => chips.push({ key: `tag:${t}`, label: getInterestByValue(t)?.label ?? t }))
  return chips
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
const onVoyageDeleted = (id: number) => {
  allVoyages.value = allVoyages.value.filter((v) => v.id !== id)
  displayedVoyages.value = displayedVoyages.value.filter((v) => v.id !== id)
}

const onVoyageUpdated = (updated: IVoyage) => {
  allVoyages.value = allVoyages.value.map((v) => (v.id === updated.id ? { ...v, ...updated } : v))
  // Ce qui est affiché (`displayedVoyages`) n'est recalculé que par updateFilters() (cf. reloadList).
  updateFilters()
}

// Pré-filtres mobiles (cf. template). Drapeau d'un pays d'après son nom : les albums ne stockent que
// le nom, pas toujours orthographié comme dans la table `pays` (ex. "Etats-Unis" vs "États-Unis") —
// correspondance tolérante et nations du Royaume-Uni, cf. buildCountryCodeLookup (Flag.helper.ts).
const searchQuery = ref<string | null>('')
const selectedYear = ref<number | null>(null)
const countryCodeOf = ref(buildCountryCodeLookup([]))
const selectedCountry = computed(() => (voyageListFilter.value?.country ?? '').toUpperCase())

const normalizeText = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
// Date de référence d'un album ("DD-MM-YYYY") : sa date de fin, sinon de début — un album de 2023 à
// 2026 est rangé en 2026 (année, ordre dans la liste, filtre par année).
const albumDate = (voyage: IVoyage) => voyage.endDate || voyage.startDate || ''
const getVoyageYear = (voyage: IVoyage) => Number(albumDate(voyage).split('-')[2]) || 0

const countryPrefilters = computed(() => {
  const names = new Map<string, string>()
  allVoyages.value.forEach((v) => (v.countries ?? []).forEach((c) => names.set(c.toUpperCase(), c)))
  return Array.from(names, ([value, label]) => ({ value, label, code: countryCodeOf.value(label) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
})

const yearPrefilters = computed(() =>
  Array.from(new Set(allVoyages.value.map(getVoyageYear).filter(Boolean))).sort((a, b) => b - a)
)

const toggleCountry = (value: string) => {
  const current = voyageListFilter.value ?? useFilterVoyagesStore().defaultVoyageListFilter
  // Changer de pays invalide le lieu éventuellement choisi dans la sidebar (même règle que removeFilter).
  setVoyageListFilter({ ...current, country: selectedCountry.value === value ? '' : value, location: '' })
}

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
  const filterTags = voyageListFilter.value?.tags ?? []
  const filterCountry = (voyageListFilter.value?.country ?? '').toUpperCase()
  const filterLocation = (voyageListFilter.value?.location ?? '').toUpperCase()
  const filterStartDate = voyageListFilter.value?.startDate ?? ''
  const filterEndDate = voyageListFilter.value?.endDate ?? ''
  const filterSearch = normalizeText((searchQuery.value ?? '').trim())

  displayedVoyages.value = allVoyages.value.filter((voyage: IVoyage) => {
    let match = true
    // Recherche par nom (pré-filtres mobiles) : insensible à la casse et aux accents
    if (filterSearch) {
      match = match && normalizeText(voyage.title ?? '').includes(filterSearch)
    }
    // Année de début (pré-filtres mobiles), la même que celle des intertitres de la liste
    if (selectedYear.value) {
      match = match && getVoyageYear(voyage) === selectedYear.value
    }
    // Tags : l'album doit avoir au moins un des tags sélectionnés (élargit la recherche
    // plutôt que de restreindre à une intersection stricte)
    if (filterTags.length) {
      match = match && filterTags.some((t: string) => voyage.tags?.includes(t))
    }
    // Pays
    if (filterCountry) {
      match = match && (voyage.countries ?? []).some((c) => c.toUpperCase() === filterCountry)
    }
    // Lieu
    if (filterLocation && Array.isArray(voyage.locations)) {
      const voyageLocations = voyage.locations.map((l) => l.toUpperCase())
      match = match && voyageLocations.includes(filterLocation)
    }
    // Dates (accepte format DD-MM-YYYY ou DD/MM/YYYY)
    // Vérifier le chevauchement: voyage doit finir après le début du filtre ET commencer avant la fin du filtre
    if (filterStartDate && voyage.endDate) {
      const norm = (d: string) => d.replace(/\//g, '-')
      const [d1, m1, y1] = norm(filterStartDate).split('-')
      const [d2, m2, y2] = norm(voyage.endDate).split('-')
      const filterDate = new Date(`${y1}-${m1}-${d1}`)
      const voyageEndDate = new Date(`${y2}-${m2}-${d2}`)
      match = match && voyageEndDate >= filterDate
    }
    if (filterEndDate && voyage.startDate) {
      const norm = (d: string) => d.replace(/\//g, '-')
      const [d1, m1, y1] = norm(filterEndDate).split('-')
      const [d2, m2, y2] = norm(voyage.startDate).split('-')
      const filterDate = new Date(`${y1}-${m1}-${d1}`)
      const voyageStartDate = new Date(`${y2}-${m2}-${d2}`)
      match = match && voyageStartDate <= filterDate
    }
    return match
  })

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
watch([searchQuery, selectedYear], () => updateFilters())

const clearAllFilters = () => {
  searchQuery.value = ''
  selectedYear.value = null
  resetVoyageListFilter()
}
// Recherche et année n'ont d'interface que sur mobile : on les vide en passant en desktop, sinon
// elles resteraient appliquées sans aucun moyen de les retirer.
watch(mobile, (isMobile) => {
  if (isMobile) return
  searchQuery.value = ''
  selectedYear.value = null
})

onMounted(async () => {
  // Drapeaux des pré-filtres pays : sans incidence sur la liste si l'appel échoue (chips sans drapeau).
  getAllPays()
    .then((pays) => (countryCodeOf.value = buildCountryCodeLookup(pays)))
    .catch(() => {})
  loaderStore.show()
  try {
    await reloadList()
  } finally {
    isListLoading.value = false
  }
  if (!displayedVoyages.value.length) {
    loaderStore.hide()
    return
  }
  loaderTimeout = setTimeout(() => loaderStore.hide(), 10_000)
})

onUnmounted(() => {
  bus.off(EventBusName.TRIGGER_SEARCH_VOYAGES, onTriggerSearch)
  if (loaderTimeout) {
    clearTimeout(loaderTimeout)
  }
})
</script>

<style scoped lang="scss">
.voyages-title {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 4px 16px 12px;
}

.voyages-title__icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.12);
}

.voyages-title__text {
  min-width: 0;
}

.voyages-title__heading {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.voyages-title__sub {
  margin: 2px 0 0;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

@media (max-width: 600px) {
  .voyages-title__heading {
    font-size: 1.4rem;
  }

  .voyages-title__icon {
    width: 38px;
    height: 38px;
    border-radius: 12px;
  }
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
  font-size: 1.1rem;
  font-weight: 700;
  line-height: 1.3;
}

.voyages-no-result__text {
  font-size: 0.875rem;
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

/* Rangée de pré-filtres (mobile) : défile horizontalement si elle dépasse, sans barre visible. */
.prefilters-row {
  overflow-x: auto;
  scrollbar-width: none;
}

.prefilters-row::-webkit-scrollbar {
  display: none;
}

/* flex: 0 0 360px fige la largeur à son maximum (jamais étirée, jamais réduite) — max-width: 100%
   ne sert qu'à éviter un dépassement horizontal sur un viewport plus étroit que 360px. */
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
  border-radius: 0 10px 10px 0;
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

/* Menu ⋮ ouvert sur une carte de cette année : rendu normal, sinon la carte reste sous le voile flou
   (la mise en cache de l'année l'empêche de passer au premier plan). */
.voyages-year:has(.book-wrapper--menu-open, .styled-wrapper--menu-open) {
  content-visibility: visible;
}

.voyages-grid__item {
  flex: 0 0 360px;
  max-width: 100%;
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
  border-radius: 0 10px 10px 0;
  background: rgb(var(--v-theme-primary));
  color: white;
  cursor: pointer;
  box-shadow: 2px 2px 8px rgba(0, 0, 0, 0.2);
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
  font-size: 0.8rem;
}

/* 2e étage des boutons flottants, juste au-dessus de ScrollToTopButton (`--fab-bottom` +
   `--fab-step`, calculés par AppLayoutDefault.vue d'après les barres fixes du bas). */
.add-voyage-fab-wrapper {
  position: fixed !important;
  bottom: calc(var(--fab-bottom, 24px) + var(--fab-step, 66px));
  right: 16px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

.add-voyage-fab-ring {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.add-voyage-fab-ring__circle {
  stroke: rgba(128, 128, 128, 0.25);
}

.add-voyage-fab {
  position: absolute;
  top: 6px;
  left: 6px;
}

</style>
