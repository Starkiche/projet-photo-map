<template>
  <v-row class="d-flex flex-column ma-4 justify-center ga-1">
    <div class="d-flex flex-column align-center mt-5">
      <BaseTypography
        :variant="ITypographyVariant.body1"
        text="Filtrer les adresses"
        class="my-1 ml-1 font-weight-semiBold text-black800"
      />
      <v-icon :icon="mdiArrowDownThin" color="primary" class="mr-3" />
    </div>

    <BaseExpansionPanels
      class="filter-panel"
      :open="true"
      disabled
      color="primary"
      border-color="primary"
      :hide-actions="true"
    >
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiTag" color="black800" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Type d'adresse"
            class="ml-2 font-weight-semiBold text-black800"
          />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="d-flex flex-column ga-2">
          <div v-for="group in typeGroups" :key="group.label">
            <div class="d-flex align-center mb-1">
              <v-icon :icon="group.icon" size="15" color="primary" class="mr-1" />
              <BaseTypography
                :text="group.label"
                :variant="ITypographyVariant.caption"
                class="font-weight-bold text-primary text-uppercase"
              />
            </div>
            <BaseInputCheckboxes
              v-for="option in group.types"
              :id="`filter-type-adress-field-${option.label}`"
              :key="`filter-type-adress-field-${option.label}`"
              v-model="tempAdressesFilter.typeOfAdress"
              :label="option.label"
              :value="option.value"
              :icon="option.icon"
              :density="DENSITY.COMPACT"
              color="primary"
              hide-details="auto"
            />
          </div>
        </div>
        <div v-if="tempAdressesFilter.typeOfAdress.length" class="d-flex flex-column justify-center w-100 mt-2">
          <BaseDivider class="mb-2" />
          <BaseBtnSecondary
            :prepend-icon="mdiClose"
            text="Supprimer ce filtre"
            density="compact"
            color="transparent"
            class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
            style="background: transparent; border: none; box-shadow: none; min-width: unset"
            @click="clearTypeFilter()"
          />
        </div>
      </template>
    </BaseExpansionPanels>

    <BaseExpansionPanels
      class="filter-panel"
      :open="true"
      disabled
      color="primary"
      border-color="primary"
      :hide-actions="true"
    >
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiStarHalfFull" color="black800" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Notes minimales"
            class="ml-2 font-weight-semiBold text-black800"
          />
        </div>
      </template>
      <template #expansion-panel-text>
        <div class="d-flex flex-column ga-3">
          <div class="d-flex flex-column ga-1">
            <BaseTypography
              :variant="ITypographyVariant.body2"
              text="Note du lieu"
              class="font-weight-bold text-black800"
            />
            <div class="d-flex flex-row ga-1">
              <div
                v-for="n in 10"
                :key="n"
                class="note-cell"
                :class="{
                  'note-cell--active':
                    tempAdressesFilter.minNoteLieu !== undefined && n <= tempAdressesFilter.minNoteLieu
                }"
                @click="setMinNoteLieu(n)"
              >
                {{ n }}
              </div>
            </div>
          </div>
          <BaseDivider />
          <div class="d-flex flex-column ga-1">
            <BaseTypography
              :variant="ITypographyVariant.body2"
              text="Note de la nourriture / des boissons"
              class="font-weight-bold text-black800"
            />
            <div class="d-flex flex-row ga-1">
              <div
                v-for="n in 10"
                :key="n"
                class="note-cell"
                :class="{
                  'note-cell--active':
                    tempAdressesFilter.minNoteConsomables !== undefined && n <= tempAdressesFilter.minNoteConsomables
                }"
                @click="setMinNoteConsomables(n)"
              >
                {{ n }}
              </div>
            </div>
          </div>
          <div
            v-if="tempAdressesFilter.minNoteLieu !== undefined || tempAdressesFilter.minNoteConsomables !== undefined"
            class="d-flex flex-column justify-center w-100"
          >
            <BaseDivider class="mb-2" />
            <BaseBtnSecondary
              :prepend-icon="mdiClose"
              text="Supprimer ce filtre"
              density="compact"
              color="transparent"
              class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
              style="background: transparent; border: none; box-shadow: none; min-width: unset"
              @click="clearNoteFilters()"
            />
          </div>
        </div>
      </template>
    </BaseExpansionPanels>

    <BaseExpansionPanels
      class="filter-panel"
      :open="true"
      disabled
      color="primary"
      border-color="primary"
      :hide-actions="true"
    >
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiFileDocumentOutline" color="black800" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Titre"
            class="ml-2 font-weight-semiBold text-black800"
          />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="d-flex flex-column mb-2 ga-3">
          <BaseInputAutocomplete
            v-model="tempAdressesFilter.title"
            :items="optionsTitle"
            label="Sélectionner un titre"
            :density="DENSITY.COMFORTABLE"
            hide-details="auto"
            no-data-text="Aucune donnée disponible"
          />
        </div>
        <div v-if="tempAdressesFilter.title?.length" class="d-flex justify-center w-100 mt-2">
          <BaseBtnSecondary
            :prepend-icon="mdiClose"
            text="Supprimer ce filtre"
            density="compact"
            color="transparent"
            class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
            style="background: transparent; border: none; box-shadow: none; min-width: unset"
            @click="clearTitleFilter()"
          />
        </div>
      </template>
    </BaseExpansionPanels>

    <BaseExpansionPanels
      class="filter-panel"
      :open="true"
      disabled
      color="primary"
      border-color="primary"
      :hide-actions="true"
    >
      <template #expansion-panel-title>
        <div class="d-flex align-center w-100">
          <v-icon :icon="mdiStar" color="black800" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Points forts"
            class="ml-2 font-weight-semiBold text-black800"
          />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="d-flex flex-column">
          <BaseInputCheckboxes
            v-for="option in optionsPointsForts"
            :id="`filter-points-forts-field-${option.label}`"
            :key="`filter-points-forts-field-${option.label}`"
            v-model="tempAdressesFilter.pointsForts"
            :label="option.label"
            :value="option.value"
            :density="DENSITY.COMPACT"
            color="primary"
            hide-details="auto"
          />
        </div>
        <div v-if="tempAdressesFilter.pointsForts.length" class="d-flex flex-column justify-center w-100 mt-2">
          <BaseDivider class="mb-2" />
          <BaseBtnSecondary
            :prepend-icon="mdiClose"
            text="Supprimer ce filtre"
            density="compact"
            color="transparent"
            class="pa-0 ma-0 text-decoration-underline border-0 shadow-none bg-transparent"
            style="background: transparent; border: none; box-shadow: none; min-width: unset"
            @click="clearPointsFortsFilter()"
          />
        </div>
      </template>
    </BaseExpansionPanels>
  </v-row>
</template>

<script setup lang="ts">
import { DENSITY } from '@/interfaces/Density'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useFilterAdressesStore } from '@/stores/filterAdressesStore'
import {
  mdiArrowDownThin,
  mdiBed,
  mdiCamera,
  mdiClose,
  mdiCoffee,
  mdiFileDocumentOutline,
  mdiGlassMugVariant,
  mdiShopping,
  mdiSilverwareForkKnife,
  mdiSpa,
  mdiStar,
  mdiStarHalfFull,
  mdiTag
} from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { getAdresseTypeConfig } from '../adresseTypeConfig'
import type { IAdresse } from '../interfaces/IAdresse'
import type { IAdressesFilter } from '../interfaces/IAdressesFilter'
import { ADRESSE_TYPE } from '../interfaces/IAdresseType'
import { POINT_FORT } from '../interfaces/IPointsForts'

const { adressesFilter } = storeToRefs(useFilterAdressesStore())
const { setAdressesFilter } = useFilterAdressesStore()

const emit = defineEmits(['update-filters'])

const defaultAdressesFilter: IAdressesFilter = {
  typeOfAdress: [],
  pointsForts: [],
  title: '',
  minNoteLieu: undefined,
  minNoteConsomables: undefined
}

const tempAdressesFilter = ref<IAdressesFilter>({ ...defaultAdressesFilter })

const clearNoteFilters = () => {
  tempAdressesFilter.value.minNoteLieu = undefined
  tempAdressesFilter.value.minNoteConsomables = undefined
}

interface IProps {
  allAdresses?: IAdresse[]
}

const props = withDefaults(defineProps<IProps>(), {
  allAdresses: () => []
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

const buildPointsFortsOptions = () => {
  return Object.values(POINT_FORT)
    .map((point) => ({
      label: point,
      value: point
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'))
}

const typeGroups = computed(() =>
  TYPE_GROUPS.map((group) => ({
    ...group,
    types: group.types.map((type) => ({
      label: type,
      value: type,
      icon: getAdresseTypeConfig(type).icon
    }))
  }))
)
const optionsTitle = computed(() => buildTitleOptions())
const optionsPointsForts = computed(() => buildPointsFortsOptions())

const clearTypeFilter = () => {
  tempAdressesFilter.value.typeOfAdress = []
}

const clearPointsFortsFilter = () => {
  tempAdressesFilter.value.pointsForts = []
}

const clearTitleFilter = () => {
  tempAdressesFilter.value.title = ''
}

const setMinNoteLieu = (n: number) => {
  tempAdressesFilter.value.minNoteLieu = tempAdressesFilter.value.minNoteLieu === n ? undefined : n
}

const setMinNoteConsomables = (n: number) => {
  tempAdressesFilter.value.minNoteConsomables = tempAdressesFilter.value.minNoteConsomables === n ? undefined : n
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
    setAdressesFilter(tempAdressesFilter.value)
    emit('update-filters')
  }
)
</script>

<style scoped>
.filter-panel {
  border-width: 3px !important;
  border-color: rgb(var(--v-theme-primary)) !important;
}

.note-cell {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  border: 1.5px solid rgb(var(--v-theme-primary));
  border-radius: 4px;
  cursor: pointer;
  color: rgb(var(--v-theme-primary));
  transition:
    background 0.15s,
    color 0.15s;
  user-select: none;
}

.note-cell--active {
  background: rgb(var(--v-theme-primary));
  color: white;
}

.note-cell:hover {
  opacity: 0.75;
}
</style>
