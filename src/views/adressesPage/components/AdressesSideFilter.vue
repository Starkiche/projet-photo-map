<template>
  <!-- Panneau repliable (PC) : bandeau vert en haut et « Fermer » collé en bas, comme le tiroir des
       filtres sur téléphone (AppSidebar.vue, qui fournit lui-même bandeau et bouton). -->
  <div class="d-flex flex-column" :class="{ 'filters-panel': closable }">
    <header v-if="closable" class="filters-header">
      <div class="filters-header__badge">
        <v-icon :icon="mdiTune" size="24" color="primaryText" />
      </div>
      <h2 class="filters-title">Filtres</h2>
      <PmIconBtn :icon="mdiClose" label="Replier les filtres" size="sm" tone="light" @click="emit('close')" />
    </header>

  <div class="d-flex flex-column pa-4 ga-5" :class="{ 'filters-body': closable }">
    <!-- Compteur de résultats + remise à zéro globale -->
    <div v-if="resultCount !== undefined || activeFiltersCount" class="d-flex align-center justify-space-between ga-2">
      <span v-if="resultCount !== undefined" class="filters-count">
        {{ resultCount }} adresse{{ resultCount > 1 ? 's' : '' }} sur {{ allAdresses.length }}
      </span>
      <PmBtn variant="outline" size="sm" v-if="activeFiltersCount" :icon="mdiFilterRemoveOutline" :text="`Effacer (${activeFiltersCount})`" class="ms-auto" @click="clearAllFilters()" />
    </div>

    <!-- Recherche par titre -->
    <v-autocomplete
      v-model="tempAdressesFilter.title"
      :items="optionsTitle"
      item-title="label"
      item-value="value"
      :prepend-inner-icon="mdiMagnify"
      placeholder="Rechercher une adresse"
      variant="solo-filled"
      flat
      rounded="pill"
      density="comfortable"
      hide-details
      clearable
      no-data-text="Aucune adresse trouvée"
      @click:clear="clearTitleFilter()"
    />

    <!-- Type d'adresse -->
    <section class="d-flex flex-column ga-3">
      <div class="d-flex align-center justify-space-between">
        <div class="d-flex align-center ga-2">
          <v-icon :icon="mdiTagOutline" size="20" color="primaryText" />
          <span class="section-title">Type d'adresse</span>
        </div>
        <PmBtn variant="text" size="sm" v-if="tempAdressesFilter.typeOfAdress.length" text="Effacer" class="text-decoration-underline" @click="clearTypeFilter()" />
      </div>
      <div v-for="group in typeGroups" :key="group.label" class="d-flex flex-column ga-1">
        <div class="d-flex align-center ga-1 group-label">
          <v-icon :icon="group.icon" size="14" />
          <span>{{ group.label }}</span>
        </div>
        <div class="d-flex flex-wrap ga-2">
          <v-chip
            v-for="option in group.types"
            :key="option.value"
            :color="isTypeSelected(option.value) ? option.hexColor : undefined"
            :variant="isTypeSelected(option.value) ? 'flat' : 'outlined'"
            size="small"
            rounded="pill"
            class="filter-chip"
            @click="toggleType(option.value)"
          >
            <v-icon
              :icon="option.icon"
              :color="isTypeSelected(option.value) ? undefined : option.hexColor"
              size="16"
              start
            />
            {{ option.label }}
          </v-chip>
        </div>
      </div>
    </section>

    <v-divider />

    <!-- Notes minimales -->
    <section class="d-flex flex-column ga-3">
      <div class="d-flex align-center justify-space-between">
        <div class="d-flex align-center ga-2">
          <v-icon :icon="mdiStarHalfFull" size="20" color="primaryText" />
          <span class="section-title">Notes minimales</span>
        </div>
        <PmBtn variant="text" size="sm" v-if="tempAdressesFilter.minNoteLieu !== undefined || tempAdressesFilter.minNoteConsomables !== undefined" text="Effacer" class="text-decoration-underline" @click="clearNoteFilters()" />
      </div>
      <div v-for="noteFilter in noteFilters" :key="noteFilter.key" class="d-flex flex-column ga-1">
        <div class="d-flex align-center ga-1">
          <v-icon :icon="noteFilter.icon" size="16" class="text-medium-emphasis" />
          <span class="note-label">{{ noteFilter.label }}</span>
        </div>
        <div class="d-flex flex-wrap ga-1">
          <v-chip
            v-for="option in NOTE_OPTIONS"
            :key="`${noteFilter.key}-${option.label}`"
            :color="tempAdressesFilter[noteFilter.key] === option.value ? 'primary' : undefined"
            :variant="tempAdressesFilter[noteFilter.key] === option.value ? 'flat' : 'outlined'"
            size="small"
            rounded="pill"
            class="filter-chip"
            @click="tempAdressesFilter[noteFilter.key] = option.value"
          >
            {{ option.label }}
          </v-chip>
        </div>
      </div>
    </section>

    <v-divider />

    <!-- Points forts -->
    <section class="d-flex flex-column ga-3">
      <div class="d-flex align-center justify-space-between">
        <div class="d-flex align-center ga-2">
          <v-icon :icon="mdiStarFourPointsOutline" size="20" color="primaryText" />
          <span class="section-title">Points forts</span>
        </div>
        <PmBtn variant="text" size="sm" v-if="tempAdressesFilter.pointsForts.length" text="Effacer" class="text-decoration-underline" @click="clearPointsFortsFilter()" />
      </div>
      <div class="d-flex flex-wrap ga-2">
        <v-chip
          v-for="option in optionsPointsForts"
          :key="option.value"
          :color="isPointFortSelected(option.value) ? 'primary' : undefined"
          :variant="isPointFortSelected(option.value) ? 'flat' : 'outlined'"
          size="small"
          rounded="pill"
          class="filter-chip"
          @click="togglePointFort(option.value)"
        >
          <v-icon :icon="option.icon" size="16" start />
          {{ option.label }}
        </v-chip>
      </div>
    </section>
  </div>

    <footer v-if="closable" class="filters-footer">
      <PmBtn block @click="emit('close')">Fermer</PmBtn>
    </footer>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { useFilterAdressesStore } from '@/stores/filterAdressesStore'
import {
  mdiBed,
  mdiBinoculars,
  mdiCamera,
  mdiClose,
  mdiCoffee,
  mdiDramaMasks,
  mdiFilterRemoveOutline,
  mdiGlassMugVariant,
  mdiHomeRoof,
  mdiMagnify,
  mdiMapMarkerOutline,
  mdiPool,
  mdiShopping,
  mdiSilverwareForkKnife,
  mdiSofaOutline,
  mdiSpa,
  mdiStarFourPointsOutline,
  mdiStarHalfFull,
  mdiTableChair,
  mdiTagOutline,
  mdiTune
} from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { getAdresseTypeConfig } from '../adresseTypeConfig'
import type { IAdresse } from '../interfaces/IAdresse'
import type { IAdressesFilter } from '../interfaces/IAdressesFilter'
import { ADRESSE_TYPE, type IAdresseType } from '../interfaces/IAdresseType'
import { POINT_FORT, type IPointsForts } from '../interfaces/IPointsForts'

const { adressesFilter } = storeToRefs(useFilterAdressesStore())
const { setAdressesFilter } = useFilterAdressesStore()

const emit = defineEmits(['update-filters', 'close'])

const defaultAdressesFilter: IAdressesFilter = {
  typeOfAdress: [],
  pointsForts: [],
  title: '',
  minNoteLieu: undefined,
  minNoteConsomables: undefined
}

const tempAdressesFilter = ref<IAdressesFilter>({ ...defaultAdressesFilter })

interface IProps {
  allAdresses?: IAdresse[]
  // Nombre d'adresses après filtrage — optionnel : l'instance mobile (AppSidebar, via
  // globalStore.sidebarProps) le reçoit aussi, mais rien ne casse s'il manque.
  resultCount?: number
  // Panneau repliable (PC, page Adresses) : croix de fermeture dans l'en-tête, qui émet `close`.
  closable?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  allAdresses: () => [],
  resultCount: undefined,
  closable: false
})

const TYPE_GROUPS = [
  {
    label: 'Se restaurer',
    icon: mdiSilverwareForkKnife,
    types: [ADRESSE_TYPE.RESTAURANT, ADRESSE_TYPE.FAST_FOOD, ADRESSE_TYPE.PIZZERIA]
  },
  {
    label: 'Boire un verre',
    icon: mdiGlassMugVariant,
    types: [ADRESSE_TYPE.BAR, ADRESSE_TYPE.BAR_DANSANT, ADRESSE_TYPE.CLUB]
  },
  {
    label: 'Pause gourmande',
    icon: mdiCoffee,
    types: [ADRESSE_TYPE.CAFE, ADRESSE_TYPE.BOULANGERIE, ADRESSE_TYPE.PATISSERIE, ADRESSE_TYPE.GLACIER]
  },
  {
    label: 'Visiter',
    icon: mdiCamera,
    types: [ADRESSE_TYPE.MUSEE, ADRESSE_TYPE.A_VISITER, ADRESSE_TYPE.VILLE, ADRESSE_TYPE.PARC]
  },
  {
    label: 'Se détendre',
    icon: mdiSpa,
    types: [ADRESSE_TYPE.SPA, ADRESSE_TYPE.PLAGE]
  },
  {
    label: 'Dormir',
    icon: mdiBed,
    types: [ADRESSE_TYPE.HOTEL]
  },
  {
    label: 'Shopping',
    icon: mdiShopping,
    types: [ADRESSE_TYPE.MAGASIN]
  }
]

const POINT_FORT_ICONS: Record<POINT_FORT, string> = {
  [POINT_FORT.TERRASSE]: mdiTableChair,
  [POINT_FORT.POINT_DE_VUE]: mdiBinoculars,
  [POINT_FORT.ROOFTOP]: mdiHomeRoof,
  [POINT_FORT.DECORATION]: mdiSofaOutline,
  [POINT_FORT.PISCINE]: mdiPool,
  [POINT_FORT.CULTURE]: mdiDramaMasks
}

// Paliers de note : seules les bonnes notes (7+) servent vraiment à filtrer (demande utilisateur), d'où ce choix réduit
// plutôt que les 10 cases d'avant.
const NOTE_OPTIONS: { label: string; value: number | undefined }[] = [
  { label: 'Toutes', value: undefined },
  { label: '7+', value: 7 },
  { label: '8+', value: 8 },
  { label: '9+', value: 9 }
]

const noteFilters: { key: 'minNoteLieu' | 'minNoteConsomables'; label: string; icon: string }[] = [
  { key: 'minNoteLieu', label: 'Note du lieu', icon: mdiMapMarkerOutline },
  { key: 'minNoteConsomables', label: 'Nourriture / boissons', icon: mdiSilverwareForkKnife }
]

const buildTitleOptions = () => {
  const titles = new Set<string>()
  props.allAdresses.forEach((adresse: IAdresse) => {
    if (adresse.title) {
      titles.add(adresse.title)
    }
  })
  return Array.from(titles)
    .map((title) => ({
      label: title,
      value: title.toUpperCase()
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
}

const typeGroups = computed(() =>
  TYPE_GROUPS.map((group) => ({
    ...group,
    types: group.types.map((type) => ({
      label: type,
      value: type,
      icon: getAdresseTypeConfig(type).icon,
      hexColor: getAdresseTypeConfig(type).hexColor
    }))
  }))
)
const optionsTitle = computed(() => buildTitleOptions())
const optionsPointsForts = computed(() =>
  Object.values(POINT_FORT)
    .map((point) => ({ label: point, value: point, icon: POINT_FORT_ICONS[point] }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
)

const activeFiltersCount = computed(
  () =>
    tempAdressesFilter.value.typeOfAdress.length +
    tempAdressesFilter.value.pointsForts.length +
    (tempAdressesFilter.value.title ? 1 : 0) +
    (tempAdressesFilter.value.minNoteLieu !== undefined ? 1 : 0) +
    (tempAdressesFilter.value.minNoteConsomables !== undefined ? 1 : 0)
)

const isTypeSelected = (type: IAdresseType) => tempAdressesFilter.value.typeOfAdress.includes(type)

const isPointFortSelected = (point: IPointsForts) => tempAdressesFilter.value.pointsForts.includes(point)

// Nouveaux tableaux (pas de push/splice) : le watch ci-dessous observe les références.
const toggleType = (type: IAdresseType) => {
  const current = tempAdressesFilter.value.typeOfAdress
  tempAdressesFilter.value.typeOfAdress = current.includes(type)
    ? current.filter((t) => t !== type)
    : [...current, type]
}

const togglePointFort = (point: IPointsForts) => {
  const current = tempAdressesFilter.value.pointsForts
  tempAdressesFilter.value.pointsForts = current.includes(point)
    ? current.filter((p) => p !== point)
    : [...current, point]
}

const clearTypeFilter = () => {
  tempAdressesFilter.value.typeOfAdress = []
}

const clearPointsFortsFilter = () => {
  tempAdressesFilter.value.pointsForts = []
}

const clearTitleFilter = () => {
  tempAdressesFilter.value.title = ''
}

const clearNoteFilters = () => {
  tempAdressesFilter.value.minNoteLieu = undefined
  tempAdressesFilter.value.minNoteConsomables = undefined
}

const clearAllFilters = () => {
  tempAdressesFilter.value = { ...defaultAdressesFilter, typeOfAdress: [], pointsForts: [] }
}

onMounted(() => {
  tempAdressesFilter.value = { ...(adressesFilter.value ?? defaultAdressesFilter) }
})

watch(
  () => [
    tempAdressesFilter.value.typeOfAdress,
    tempAdressesFilter.value.pointsForts,
    tempAdressesFilter.value.title,
    tempAdressesFilter.value.minNoteLieu,
    tempAdressesFilter.value.minNoteConsomables
  ],
  () => {
    setAdressesFilter({ ...tempAdressesFilter.value, title: tempAdressesFilter.value.title ?? '' })
    emit('update-filters')
  }
)
</script>

<style scoped>
/* Typo locale plutôt que BaseTypography : celui-ci force une couleur inline (black900) qui casse le
   thème sombre et les nuances d'emphase voulues ici. */
.filters-panel {
  height: 100%;
}

.filters-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12px;
  padding: 16px 12px 16px 16px;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

/* Même pastille et même titre que le panneau « Carnets des membres » (AdressesCommunityPanel.vue). */
.filters-header__badge {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-sm);
}

.filters-title {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: var(--pm-text-xl);
  font-weight: 800;
  line-height: 1.2;
}

.filters-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: none;
}

.filters-body::-webkit-scrollbar {
  display: none;
}

.filters-footer {
  flex-shrink: 0;
  padding: 12px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

.filters-count {
  white-space: nowrap;
  font-size: var(--pm-text-sm);
  opacity: var(--pm-alpha-60);
}

.section-title {
  font-size: var(--pm-text-lg);
  font-weight: 700;
}

.group-label {
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  opacity: var(--pm-alpha-60);
}

.note-label {
  font-size: var(--pm-text-sm);
  font-weight: 600;
}

.filter-chip {
  transition:
    background 0.15s ease,
    transform 0.1s ease;
}

.filter-chip:active {
  transform: scale(0.96);
}
</style>
