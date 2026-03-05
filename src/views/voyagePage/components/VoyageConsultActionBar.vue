<template>
  <!-- Layout mobile -->
  <div v-if="mobile" class="d-flex flex-column pa-3 ga-3">
    <VoyageCard :card-infos="voyageInfo" hide-picture />
    <div v-if="voyageInfo?.resume">
      <BaseTypography class="font-weight-semiBold text-black800" text="RÉSUMÉ" :variant="ITypographyVariant.body1" />
      <BaseTypography
        class="font-weight-semiBold text-black800 mt-1"
        :text="voyageInfo?.resume"
        :variant="ITypographyVariant.body2"
      />
    </div>
    <BaseBtnPrimary v-if="isAuthenticated" text="Modifier les informations du voyage" @click="editVoyage()" />
  </div>

  <!-- Layout desktop -->
  <AppLayoutActionBar v-else>
    <template #left-side>
      <div class="d-flex flex-column">
        <VoyageCard :card-infos="voyageInfo" />
        <BaseBtnPrimary
          v-if="isAuthenticated"
          class="mt-2"
          text="Modifier les informations du voyage"
          @click="editVoyage()"
        />
      </div>
      <BaseDivider vertical class="mx-4" style="align-self: stretch" />

      <div class="d-flex flex-column mt-5" style="flex: 1; min-width: 0">
        <BaseTypography class="font-weight-semiBold text-black800" text="RÉSUMÉ" :variant="ITypographyVariant.body1" />
        <BaseTypography
          class="font-weight-semiBold text-black800 mt-2"
          :text="voyageInfo?.resume"
          :variant="ITypographyVariant.body2"
        />
      </div>
    </template>

    <template #right-side>
      <BaseDivider vertical class="mx-4" style="align-self: stretch" />

      <div v-if="props.photos && !lgAndDown" class="d-flex flex-column align-center justify-center">
        <PhotoMap :key="`map-consult`" :photos="photosWithLoc" :is-evenement="voyageInfo?.type === 'evenement'" />
      </div>
      <BaseDivider v-if="props.photos && !lgAndDown" vertical class="mx-4" style="align-self: stretch" />
      <div class="d-flex flex-column">
        <BaseTypography
          class="font-weight-semiBold justify-center text-black800 mt-5"
          :text="voyageInfo?.country.toUpperCase() + ','"
          :variant="ITypographyVariant.body1"
        />
        <BaseTypography
          class="font-weight-semiBold justify-center text-black800"
          :text="voyageInfo?.locations[0]?.toUpperCase()"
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
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import VoyageCard from '@/views/voyagesPage/components/VoyageCard.vue'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { computed, toRef } from 'vue'
import { useDisplay } from 'vuetify'
import ModalEditVoyage from './ModalEditVoyage.vue'

const { lgAndDown, mobile } = useDisplay()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)
const modalStore = useModalStore()

interface IProps {
  photos: IPhoto[]
  voyageInfo?: IVoyage
}

const props = defineProps<IProps>()
const voyageInfo = toRef(props, 'voyageInfo')

const mapImagePath = computed(() => {
  if (!voyageInfo.value) {
    return ''
  }
  const removeAccents = (str: string) => {
    return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  }
  const cityName = removeAccents(voyageInfo.value.locations[0]?.toLowerCase() || '')
  return new URL(`../../../assets/map/${cityName}.png`, import.meta.url).href
})

const photosWithLoc = computed(() => {
  if (!props.photos) {
    return []
  }
  return props.photos.filter((photo) => photo.latitude !== 0 && photo.longitude !== 0)
})

const editVoyage = () => {
  modalStore.open({
    component: ModalEditVoyage,
    componentProps: {
      voyage: voyageInfo
    }
  })
}

defineEmits(['reload-list'])
</script>
