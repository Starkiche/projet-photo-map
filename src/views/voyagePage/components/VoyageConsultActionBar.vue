<template>
  <!-- Layout mobile -->
  <div v-if="mobile" class="d-flex flex-column pa-3 ga-3">
    <VoyageCard :card-infos="voyageInfo" />
    <div v-if="voyageInfo?.resume">
      <BaseTypography class="font-weight-semiBold text-black800" text="RÉSUMÉ" :variant="ITypographyVariant.body1" />
      <BaseTypography
        class="font-weight-semiBold text-black800 mt-1"
        :text="voyageInfo?.resume"
        :variant="ITypographyVariant.body2"
      />
    </div>
    <div v-if="photosWithLoc.length" style="height: 450px; overflow: hidden; margin: 0 -12px">
      <PhotoMap
        :key="`map-consult-mobile`"
        :photos="photosWithLoc"
        :is-evenement="voyageInfo?.type === 'evenement'"
        :height="450"
      />
    </div>
    <BaseBtnPrimary v-if="isAuthenticated" text="Modifier les informations du voyage" @click="editVoyage()" />
  </div>

  <!-- Layout desktop -->
  <AppLayoutActionBar v-else>
    <template #left-side>
      <div class="d-flex flex-column" style="max-width: 300px">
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

      <div
        v-if="props.photos && !lgAndDown"
        class="d-flex flex-column align-center justify-center"
        style="width: 500px; max-width: 500px"
      >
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
        <!-- Un bouton par lieu ayant des infos -->
        <BaseBtnPrimary
          v-for="lieu in lieuxDuVoyage"
          :key="lieu.id"
          class="mt-3"
          :text="`En savoir plus : ${lieu.nom}`"
          @click="openConsultLieu(lieu)"
        />
        <!-- Boutons ajout lieux manquants (admin seulement) -->
        <template v-if="isAuthenticated">
          <BaseBtnPrimary
            v-for="loc in locationsSansInfos"
            :key="loc"
            class="mt-2"
            variant="outlined"
            :text="`Ajouter les infos du lieu : ${loc}`"
            @click="openAddLieu(loc)"
          />
        </template>
      </div>
    </template>
  </AppLayoutActionBar>
</template>

<script setup lang="ts">
import AppLayoutActionBar from '@/components/app/AppLayoutActionBar.vue'
import PhotoMap from '@/components/app/PhotoMap.vue'
import { useGetLieux } from '@/composables/lieux/useGetLieux'
import type { ILieu } from '@/interfaces/ILieu'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { normalizeLocationName } from '@/services/lieuxService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import VoyageCard from '@/views/voyagesPage/components/VoyageCard.vue'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { computed, onMounted, toRef } from 'vue'
import { useDisplay } from 'vuetify'
import ModalAddInfoLieu from './ModalAddInfoLieu.vue'
import ModalConsultLieux from './ModalConsultLieux.vue'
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

const { lieux, fetchLieux } = useGetLieux()

onMounted(() => {
  fetchLieux()
})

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

// Lieux du voyage qui ont des infos enregistrées
const lieuxDuVoyage = computed((): ILieu[] => {
  if (!voyageInfo.value || !lieux.value.length) {
    return []
  }
  return voyageInfo.value.locations
    .map((loc) => lieux.value.find((l) => l.nomNormalise === normalizeLocationName(loc)))
    .filter((l): l is ILieu => l !== undefined)
})

// Locations du voyage sans infos enregistrées
const locationsSansInfos = computed((): string[] => {
  if (!voyageInfo.value) {
    return []
  }
  const normalises = lieux.value.map((l) => l.nomNormalise)
  return voyageInfo.value.locations.filter((loc) => !normalises.includes(normalizeLocationName(loc)))
})

const openConsultLieu = (lieu: ILieu) => {
  modalStore.open({
    component: ModalConsultLieux,
    componentProps: { lieu, onUpdated: () => fetchLieux(), onDeleted: () => fetchLieux() }
  })
}

const openAddLieu = (nomLieu: string) => {
  modalStore.open({
    component: ModalAddInfoLieu,
    componentProps: {
      nomLieu,
      onAdded: () => fetchLieux()
    }
  })
}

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
