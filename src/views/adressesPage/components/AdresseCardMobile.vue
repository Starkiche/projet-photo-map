<template>
  <v-card class="mb-3 border-sm rounded" color="white">
    <!-- Header: image + titre + chips -->
    <v-card-item class="pa-3 pb-2 bg-primary">
      <div class="d-flex align-start ga-3">
        <v-img
          :src="mainPicSrcOrDefault"
          :lazy-src="mainPicSrcOrDefault"
          aspect-ratio="1/1"
          cover
          class="rounded-lg flex-shrink-0"
          width="72"
          height="72"
          max-width="72"
          max-height="72"
        />
        <div class="d-flex flex-column flex-grow-1 min-width-0">
          <BaseTypography
            :text="adresse.title"
            :variant="ITypographyVariant.h3"
            class="font-weight-semiBold text-truncate"
            text-color="white"
          />
          <div v-if="adresse.typeOfAdress.length > 0" class="d-flex flex-wrap ga-1 mt-1">
            <v-chip
              v-for="typeofAdress in adresse.typeOfAdress"
              :key="typeofAdress"
              size="x-small"
              class="text-uppercase font-weight-bold"
              :color="getAdresseTypeConfig(typeofAdress).vuetifyColor"
            >
              {{ typeofAdress }}
            </v-chip>
          </div>
        </div>
        <!-- Actions (auth only) -->
        <div v-if="isAuthenticated" class="d-flex flex-column ga-1 flex-shrink-0">
          <BaseBtnPrimary :icon="mdiPencil" size="x-small" @click="editAdresse(props.adresse)" />
          <BaseBtnPrimary :icon="mdiDelete" size="x-small" @click="deleteAdresse(props.adresse)" />
        </div>
      </div>
    </v-card-item>

    <v-divider />

    <!-- Body -->
    <v-card-text class="pa-3 pt-2">
      <!-- Notes -->
      <div class="d-flex flex-wrap ga-2 mb-2">
        <div v-if="adresse.noteConsomables !== undefined" class="d-flex align-center ga-1">
          <BaseTypography
            text="Nourriture:"
            :variant="ITypographyVariant.body2"
            class="text-grey-darken-1 font-weight-semibold"
          />
          <BaseTypography :text="`${adresse.noteConsomables}/10`" :variant="ITypographyVariant.body2" />
        </div>
        <div v-if="adresse.noteLieu !== undefined" class="d-flex align-center ga-1">
          <BaseTypography
            text="Lieu:"
            :variant="ITypographyVariant.body2"
            class="text-grey-darken-1 font-weight-semibold"
          />
          <BaseTypography :text="`${adresse.noteLieu}/10`" :variant="ITypographyVariant.body2" />
        </div>
      </div>

      <!-- Description -->
      <BaseTypography
        v-if="adresse.description"
        :text="adresse.description"
        :is-html="true"
        :variant="ITypographyVariant.body2"
        class="mb-2"
      />

      <!-- Photos supplémentaires -->
      <div v-if="adresse.additionalPicsSrc && adresse.additionalPicsSrc.length > 0" class="d-flex ga-1 flex-wrap mt-1">
        <v-img
          v-for="(pic, index) in adresse.additionalPicsSrc"
          :key="`additional-${index}`"
          :src="pic"
          :lazy-src="pic"
          aspect-ratio="1/1"
          cover
          class="rounded cursor-pointer"
          width="48"
          height="48"
          max-width="48"
          max-height="48"
          @click="openViewer(index)"
        />
      </div>
    </v-card-text>

    <!-- Footer: liens externes -->
    <div v-if="adresse.webSiteLink || adresse.googleMapsLink" class="d-flex ga-2 px-3 pb-3">
      <v-btn
        v-if="adresse.webSiteLink"
        :href="adresse.webSiteLink"
        target="_blank"
        size="small"
        variant="outlined"
        color="primary"
      >
        Site web
      </v-btn>
      <v-btn
        v-if="adresse.googleMapsLink"
        :href="adresse.googleMapsLink"
        target="_blank"
        size="small"
        variant="outlined"
        color="primary"
      >
        Google Maps
      </v-btn>
    </div>

    <AdressePhotoViewerDialog
      v-model="viewerOpen"
      :pics="adresse.additionalPicsSrc"
      :start-index="selectedImageIndex"
    />
  </v-card>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiDelete, mdiPencil } from '@mdi/js'
import { computed, ref } from 'vue'
import type { IAdresse } from '../interfaces/IAdresse'
import { getAdresseTypeConfig } from '../adresseTypeConfig'
import ModalDeleteAdresse from './ModalDeleteAdresse.vue'
import ModalEditAdresse from './ModalEditAdresse.vue'
import AdressePhotoViewerDialog from './AdressePhotoViewerDialog.vue'

interface Props {
  adresse: IAdresse
}

const props = defineProps<Props>()
const { open } = useModalStore()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const viewerOpen = ref(false)
const selectedImageIndex = ref(0)

const openViewer = (index: number) => {
  selectedImageIndex.value = index
  viewerOpen.value = true
}

const editAdresse = (adresse: IAdresse) => {
  open({ component: ModalEditAdresse, componentProps: { adresse } })
}

const deleteAdresse = (adresse: IAdresse) => {
  open({ component: ModalDeleteAdresse, componentProps: { adresse } })
}

const mainPicSrcOrDefault = computed(() => {
  return props.adresse.mainPicSrc || '/adresses/adressesPics/no-pic.png'
})
</script>
