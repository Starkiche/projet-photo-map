<template>
  <AppLayoutActionBar :class="mdAndDown ? ' position-absolute top-0 left-0 rounded-t-0' : ''">
    <template #left-side>
      <VoyageCard :card-infos="selectedVoyage" />
      <BaseDivider vertical class="mx-4" style="align-self: stretch" />

      <div class="d-flex j flex-column mt-5">
        <BaseTypography class="font-weight-semiBold text-black800" text="RÉSUMÉ" :variant="ITypographyVariant.body1" />
        <BaseTypography
          class="font-weight-semiBold text-black800 mt-2"
          :text="selectedVoyage?.resume"
          :variant="ITypographyVariant.body2"
        />
      </div>
    </template>

    <template #right-side>
      <BaseDivider vertical class="mx-4" style="align-self: stretch" />

      <div v-if="props.folder" class="d-flex flex-column align-center justify-center">
        <PhotoMap
          :folder="props.folder"
          :is-single-picture="false"
          :is-evenement="selectedVoyage?.type === 'evenement'"
        />
      </div>
      <BaseDivider v-if="props.folder" vertical class="mx-4" style="align-self: stretch" />
      <div class="d-flex flex-column">
        <BaseTypography
          class="font-weight-semiBold justify-center text-black800 mt-5"
          :text="selectedVoyage?.country.toUpperCase() + ','"
          :variant="ITypographyVariant.body1"
        />
        <BaseTypography
          class="font-weight-semiBold justify-center text-black800"
          :text="selectedVoyage?.locations[0]?.toUpperCase()"
          :variant="ITypographyVariant.body1"
        />
        <v-img
          class="justify-center"
          v-if="mapImagePath"
          :src="mapImagePath"
          height="200"
          width="200"
          alt="photo-map"
        />
      </div>
    </template>
  </AppLayoutActionBar>
</template>

<script setup lang="ts">
import AppLayoutActionBar from '@/components/app/AppLayoutActionBar.vue'
import PhotoMap from '@/components/app/PhotoMap.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import VoyageCard from '@/views/voyagesPage/components/VoyageCard.vue'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { computed, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'

const { mdAndDown } = useDisplay()

interface IProps {
  folder: string
}

const props = withDefaults(defineProps<IProps>(), {
  folder: ''
})

const selectedVoyage = ref<IVoyage>()

const mapImagePath = computed(() => {
  if (!selectedVoyage.value) {
    return ''
  }
  const removeAccents = (str: string) => {
    return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  }
  const cityName = removeAccents(selectedVoyage.value.locations[0]?.toLowerCase() || '')
  return `/map/${cityName}.png`
})

defineEmits(['reload-list'])

onMounted(async () => {
  const dataVoyages = await fetch('/voyages/dataVoyages.json')
  const formattedDataVoyages = await dataVoyages.json()
  selectedVoyage.value = formattedDataVoyages.find((voyage: IVoyage) => voyage.folder === props.folder)
})
</script>
