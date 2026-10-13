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

        <template v-if="displayedVoyages.length">
          <div v-for="[year, groupedByYear] in voyagesByYear" :key="year">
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
        <v-row class="d-flex flex-column align-center justify-center mb-3" v-else>
          <v-icon :icon="mdiAlertCircleOutline" color="red500" size="large" />
          <BaseTypography
            class="text-red500 font-weight-bold"
            text="Aucun album ne correspond aux critères de recherche"
            :variant="ITypographyVariant.h2"
          />
          <BaseTypography
            class="text-black700 font-weight-bold"
            text="Si vous avez appliqué des filtres, essayez de les changer ou supprimez-les"
            :variant="ITypographyVariant.h4"
          />
          <img src="@/assets/images/ileDeserte.png" id="no_result_voyage" height="400px" alt="photo-no-result" />
        </v-row>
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
    <HelpButton v-if="isOwnProfile" page-key="albums" extra-raised />

    <!-- Même gabarit que HelpButton.vue (anneau + bouton circulaire élevé), positionné entre lui et
         ScrollToTopButton (position "raised" habituelle de HelpButton, repoussé à "extra-raised"
         ci-dessus pour lui laisser la place) — demande explicite, même traitement que le bouton
         "Ajouter une adresse" de AdressesPage.vue. -->
    <div
      v-if="isOwnProfile && allVoyages.length"
      class="add-voyage-fab-wrapper"
      :style="{ '--mobile-profile-tabs-offset': `${mobileProfileTabsOffset}px` }"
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
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import EmptyState from '@/components/app/EmptyState.vue'
import HelpButton from '@/components/app/HelpButton.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import BaseDivider from '@/components/ui-kit/containment/BaseDivider.vue'
import { getInterestByValue } from '@/constants/photographyInterests'
import { useGetVoyagesList } from '@/composables/voyages/useGetVoyagesList'
import { useMobileProfileTabsButtonOffset } from '@/composables/utils/useProfileNavItems'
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
import { getFlagUrl } from '@/helpers/Flag.helper'
import { getAllPays } from '@/services/paysService'
import { mdiAlertCircleOutline, mdiBagSuitcaseOutline, mdiMagnify, mdiPlus, mdiTune } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import VoyageCard from './components/VoyageCard.vue'
import type { IVoyage } from './interfaces/IVoyage'
import { useAuthStore } from '@/stores/authStore'

const props = defineProps<{ username: string }>()

// Variante "bouton flottant" (cf. useProfileNavItems.ts) : ScrollToTopButton/HelpButton juste
// au-dessus utilisent ce même offset réduit — un offset différent ici aurait décalé ce bouton "+"
// par rapport aux deux autres et cassé l'espacement régulier de la pile (bug déjà repéré : tuto et
// "+" se chevauchaient).
const mobileProfileTabsOffset = useMobileProfileTabsButtonOffset()
const { mobile } = useDisplay()
const profileSidebarCollapsed = useProfileSidebarCollapsed()
const { voyageListFilter } = storeToRefs(useFilterVoyagesStore())
const { setVoyageListFilter } = useFilterVoyagesStore()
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

const openFilters = () => {
  toggle_sidebar.value = true
}

const displayedVoyages = ref<IVoyage[]>([])
const allVoyages = ref<IVoyage[]>([])

// Pré-filtres mobiles (cf. template). `paysCodes` : nom de pays normalisé (sans accents ni casse,
// cf. normalizeText) → code ISO, pour afficher le drapeau. Les albums ne stockent que le nom, pas
// toujours orthographié comme dans la table `pays` (ex. "Etats-Unis" vs "États-Unis").
// Nations britanniques absentes de la table `pays` (seul "Royaume-Uni" y figure) : codes flagcdn.
const UK_NATION_CODES: Record<string, string> = {
  ecosse: 'gb-sct',
  angleterre: 'gb-eng',
  'pays de galles': 'gb-wls',
  'irlande du nord': 'gb-nir'
}
const searchQuery = ref<string | null>('')
const selectedYear = ref<number | null>(null)
const paysCodes = ref<Record<string, string>>({ ...UK_NATION_CODES })
const selectedCountry = computed(() => (voyageListFilter.value?.country ?? '').toUpperCase())

const normalizeText = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
const getVoyageYear = (voyage: IVoyage) => Number(voyage.startDate?.split('-')[2]) || 0

const countryPrefilters = computed(() => {
  const names = new Map<string, string>()
  allVoyages.value.forEach((v) => (v.countries ?? []).forEach((c) => names.set(c.toUpperCase(), c)))
  return Array.from(names, ([value, label]) => ({ value, label, code: paysCodes.value[normalizeText(label).trim()] }))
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

const settledCount = ref(0)
let loaderTimeout: ReturnType<typeof setTimeout> | null = null

const onImageSettled = () => {
  settledCount.value++
  if (settledCount.value >= displayedVoyages.value.length) {
    if (loaderTimeout) clearTimeout(loaderTimeout)
    loaderStore.hide()
  }
}

const voyagesByYear = computed(() => {
  const grouped: Record<number, IVoyage[]> = {}

  displayedVoyages.value.forEach((voyage) => {
    const parseDate = (dateStr: string) => {
      const parts = dateStr.split('-').map(Number)
      return parts[2] || 0
    }
    const year = parseDate(voyage.startDate)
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

bus.on(EventBusName.TRIGGER_SEARCH_VOYAGES, async () => {
  reloadList()
})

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

  // Trier par date de début du plus récent au plus ancien
  displayedVoyages.value.sort((a: IVoyage, b: IVoyage) => {
    const parseDate = (dateStr: string) => {
      const [day, month, year] = dateStr.split('-').map(Number)
      return new Date(year || 0, (month || 1) - 1, day || 1).getTime()
    }
    return parseDate(b.startDate) - parseDate(a.startDate)
  })
}

watch(voyageListFilter, () => updateFilters(), { deep: true })
watch([searchQuery, selectedYear], () => updateFilters())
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
    .then(
      (pays) =>
        (paysCodes.value = {
          ...Object.fromEntries(pays.map((p) => [normalizeText(p.nom).trim(), p.code])),
          ...UK_NATION_CODES
        })
    )
    .catch(() => {})
  loaderStore.show()
  await reloadList()
  if (!displayedVoyages.value.length) {
    loaderStore.hide()
    return
  }
  loaderTimeout = setTimeout(() => loaderStore.hide(), 10_000)
})

onUnmounted(() => {
  if (loaderTimeout) {
    clearTimeout(loaderTimeout)
  }
})
</script>

<style scoped lang="scss">
.voyages-grid {
  display: flex;
  flex-wrap: wrap;
  /* Les cartes ont déjà un padding-right/bottom interne (VoyageCard.vue), mais il est occupé par
     les pseudo-éléments qui dessinent les pages du livre en profondeur — visuellement, deux cartes
     adjacentes n'ont donc aucun vrai blanc entre elles. Ce gap ajoute un espace réellement visible. */
  gap: 12px;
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

/* Occupe la position "raised" habituelle de HelpButton (repoussé à "extra-raised" ci-dessus) —
   mêmes dimensions/construction que .help-btn-wrapper / .add-adresse-fab-wrapper (AdressesPage.vue). */
.add-voyage-fab-wrapper {
  position: fixed !important;
  bottom: 96px;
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

@media (max-width: 1023px) {
  /* `--mobile-profile-tabs-offset` (posée en inline style) : remonte ce bouton au-dessus de
     AppProfileMobileTabs.vue (barre fixe juste au-dessus du bottom nav sur les pages profil,
     toujours affichée ici puisque VOYAGES en fait partie), sinon il se retrouve caché derrière. */
  .add-voyage-fab-wrapper {
    bottom: calc(152px + var(--mobile-profile-tabs-offset, 0px));
  }
}
</style>
