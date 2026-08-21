<template>
  <!-- Layout mobile -->
  <div v-if="mobile" class="d-flex flex-column pa-3 ga-3">
    <VoyageCard :card-infos="voyageInfo" />
    <div v-if="voyageInfo?.resume">
      <BaseTypography class="font-weight-semiBold text-black800" text="RÉSUMÉ" :variant="ITypographyVariant.body1" />
      <div class="d-flex flex-wrap ga-3 mt-1">
        <div v-if="voyageInfo?.countries.length" class="d-flex align-center ga-1">
          <v-icon :icon="mdiEarth" size="16" color="grey" />
          <BaseTypography :text="voyageInfo.countries.join(', ')" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
        </div>
        <div v-if="voyageInfo?.locations.length" class="d-flex align-center ga-1">
          <v-icon :icon="mdiMapMarkerOutline" size="16" color="grey" />
          <BaseTypography :text="voyageInfo.locations.join(', ')" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
        </div>
      </div>
      <BaseTypography
        class="font-weight-semiBold text-black800 mt-2"
        :text="voyageInfo?.resume"
        :variant="ITypographyVariant.body2"
      />
    </div>
    <div v-if="photosWithLoc.length" style="height: 450px; overflow: hidden; margin: 0 -12px">
      <PhotoMap
        :key="`map-consult-mobile`"
        :photos="photosWithLoc"
        :height="450"
      />
    </div>
    <BaseBtnPrimary v-if="isAuthenticated" text="Modifier les informations de l'album" @click="editVoyage()" />
  </div>

  <!-- Layout desktop -->
  <AppLayoutActionBar v-else>
    <template #left-side>
      <div class="d-flex flex-column" style="max-width: 300px">
        <VoyageCard :card-infos="voyageInfo" />
        <BaseBtnPrimary
          v-if="isAuthenticated"
          class="mt-2"
          text="Modifier les informations de l'album"
          @click="editVoyage()"
        />
      </div>
      <BaseDivider vertical class="mx-4" style="align-self: stretch" />

      <div class="d-flex flex-column mt-5" style="flex: 1; min-width: 0">
        <BaseTypography class="font-weight-semiBold text-black800" text="RÉSUMÉ" :variant="ITypographyVariant.body1" />
        <div class="d-flex flex-wrap ga-3 mt-1">
          <div v-if="voyageInfo?.countries.length" class="d-flex align-center ga-1">
            <v-icon :icon="mdiEarth" size="16" color="grey" />
            <BaseTypography :text="voyageInfo.countries.join(', ')" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
          </div>
          <div v-if="voyageInfo?.locations.length" class="d-flex align-center ga-1">
            <v-icon :icon="mdiMapMarkerOutline" size="16" color="grey" />
            <BaseTypography :text="voyageInfo.locations.join(', ')" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
          </div>
        </div>
        <BaseTypography
          class="font-weight-semiBold text-black800 mt-2"
          :text="voyageInfo?.resume"
          :variant="ITypographyVariant.body2"
        />
      </div>
    </template>

    <template #right-side>
      <BaseDivider vertical class="mx-4" style="align-self: stretch" />

      <div
        v-if="photosWithLoc.length && !lgAndDown"
        class="d-flex flex-column align-center justify-center"
        style="width: 500px; max-width: 500px"
      >
        <PhotoMap :key="`map-consult`" :photos="photosWithLoc" />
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
import { mdiEarth, mdiMapMarkerOutline } from '@mdi/js'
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
      voyage: voyageInfo,
      onModified: (updated: IVoyage) => emit('voyage-modified', updated)
    }
  })
}

const emit = defineEmits<{ (e: 'voyage-modified', voyage: IVoyage): void }>()
</script>
