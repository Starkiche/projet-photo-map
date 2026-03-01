<template>
  <BaseCard>
    <template #header-left>
      <div class="w-100 d-flex align-self-start gc-2">
        <v-row no-gutters>
          <v-col cols="12" sm="6" md="6" class="d-flex align-center">
            <BaseTypography :text="adresse.title" :variant="ITypographyVariant.h3" class="mr-2 font-weight-semiBold" />

            <div v-if="adresse.typeOfAdress.length > 0" class="mb-2">
              <v-chip
                v-for="typeofAdress in adresse.typeOfAdress"
                :key="typeofAdress"
                size="small"
                class="text-uppercase font-weight-bold ma-1"
                :color="getChipColor(typeofAdress)"
              >
                {{ typeofAdress }}
              </v-chip>
            </div>
          </v-col>

          <v-col cols="12" sm="6" md="3" class="d-flex align-center">
            <div v-if="adresse.noteConsomables !== undefined" class="d-flex align-center gap-2 mr-3">
              <BaseTypography text="Nourriture / Boissons:" :variant="ITypographyVariant.body2" />
              <div class="d-flex gap-2 mx-1">
                <div
                  v-for="i in 10"
                  :key="`consomable-${i}`"
                  :style="{
                    backgroundColor: i <= adresse.noteConsomables ? '#FFC107' : '#E0E0E0',
                    width: '12px',
                    height: '12px',
                    border: '1px solid #999'
                  }"
                  class="rounded-sm"
                />
              </div>
              <BaseTypography :text="`${adresse.noteConsomables}/10`" :variant="ITypographyVariant.body2" />
            </div>

            <div v-if="adresse.noteLieu !== undefined" class="d-flex align-center gap-2 ml-2">
              <BaseTypography text="Lieu:" :variant="ITypographyVariant.body2" />
              <div class="d-flex gap-2 mx-1">
                <div
                  v-for="i in 10"
                  :key="`lieu-${i}`"
                  :style="{
                    backgroundColor: i <= adresse.noteLieu ? '#FFC107' : '#E0E0E0',
                    width: '12px',
                    height: '12px',
                    border: '1px solid #999'
                  }"
                  class="rounded-sm"
                />
              </div>
              <BaseTypography :text="`${adresse.noteLieu}/10`" :variant="ITypographyVariant.body2" />
            </div>
          </v-col>
        </v-row>
      </div>
    </template>

    <template #header-right>
      <div class="d-none d-sm-flex align-self-start justify-end gc-2 h-100">
        <div v-if="isAuthenticated" class="d-flex flex-column">
          <BaseBtnPrimary
            text="Supprimer l'adresse"
            class="mb-1"
            :append-icon="mdiDelete"
            @click="deleteAdresse(props.adresse)"
          />
          <BaseBtnPrimary text="Modifier l'adresse" :append-icon="mdiPencil" @click="editAdresse(props.adresse)" />
        </div>
        <div class="d-flex align-center">
          <BaseBtnPrimary
            v-if="adresse.webSiteLink"
            text="Voir le site"
            :variant="ITypographyVariant.body2"
            :href="adresse.webSiteLink"
            target="_blank"
          />
          <BaseBtnPrimary
            v-if="adresse.googleMapsLink"
            text="Google Maps"
            :variant="ITypographyVariant.body2"
            :href="adresse.googleMapsLink"
            target="_blank"
          />
        </div>
      </div>
    </template>

    <template #body>
      <v-row class="pt-2 pb-2">
        <v-col cols="12" md="3" lg="2" class="d-flex flex-column justify-center pr-0 d-flex pt-1 pb-1 pt-md-3 pb-md-3">
          <div class="d-flex">
            <v-img
              :src="mainPicSrcOrDefault"
              :lazy-src="mainPicSrcOrDefault"
              aspect-ratio="1/1"
              cover
              class="rounded-lg align-self-center"
              width="200px"
              height="200px"
              max-height="200px"
              max-width="200px"
              style="flex-shrink: 0"
            />
          </div>
        </v-col>

        <v-col cols="12" md="3" lg="2" class="d-flex flex-column justify-center pr-0 d-flex pt-1 pb-1 pt-md-3 pb-md-3">
          <div v-if="adresse.pointsForts && adresse.pointsForts.length > 0" class="d-flex flex-row align-center ma-1">
            <BaseTypography
              text="Points forts:"
              :variant="ITypographyVariant.body2"
              class="mr-2 font-weight-semiBold"
            />
            <BaseTypography
              v-for="pointFort in adresse.pointsForts"
              :key="pointFort"
              :text="pointFort"
              :variant="ITypographyVariant.body2"
              class="font-weight-bold text-decoration-underline mx-1"
            />
          </div>

          <div v-if="adresse.country" class="d-flex flex-row">
            <BaseTypography
              text="Pays: "
              class="mx-2 text-grey-darken-1 font-weight-semibold"
              :variant="ITypographyVariant.body2"
            />
            <BaseTypography :text="adresse.country" :variant="ITypographyVariant.body2" />
          </div>
          <div v-if="adresse.city" class="d-flex flex-row">
            <BaseTypography
              text="Ville: "
              class="mx-2 text-grey-darken-1 font-weight-semibold"
              :variant="ITypographyVariant.body2"
            />
            <BaseTypography :text="adresse.city" :variant="ITypographyVariant.body2" />
          </div>
          <div v-if="parseAddress(adresse.locationName).street" class="d-flex flex-row">
            <BaseTypography
              text="Adresse: "
              class="mx-2 text-grey-darken-1 font-weight-semibold"
              :variant="ITypographyVariant.body2"
            />
            <BaseTypography :text="parseAddress(adresse.locationName).street" :variant="ITypographyVariant.body2" />
          </div>
        </v-col>

        <BaseDivider vertical class="mx-1" style="align-self: stretch" />

        <v-col v-if="true" cols="12" md="3" lg="5" class="d-flex flex-column gc-2">
          <BaseTypography
            :text="adresse.description"
            :is-html="true"
            :variant="ITypographyVariant.body1"
            class="my-3"
          />
          <div
            v-if="adresse.additionalPicsSrc && adresse.additionalPicsSrc.length > 0"
            class="d-flex gap-2 mt-2 flex-wrap mt-auto"
          >
            <v-img
              v-for="(pic, index) in adresse.additionalPicsSrc"
              :key="`additional-${index}`"
              :src="pic"
              :lazy-src="pic"
              aspect-ratio="1/1"
              cover
              class="rounded-lg cursor-pointer mr-1"
              max-width="80px"
              height="80px"
              @click="openImageModal(index)"
            />
          </div>
        </v-col>

        <v-col v-if="adresse.latitude && adresse.longitude" class="d-flex justify-end align-center gc-2">
          <BaseDivider vertical class="mx-4" style="align-self: stretch" />
          <div class="d-flex flex-column gap-3 right-side">
            <div
              :id="`map-${adresse.id}`"
              class="rounded-lg overflow-hidden mx-auto"
              style="height: 200px; width: 200px; border: 1px solid #ddd; flex-shrink: 0"
            />
          </div>
        </v-col>
      </v-row>
    </template>
  </BaseCard>

  <v-dialog v-model="isModalOpen" fullscreen>
    <div v-if="selectedImage" class="d-flex align-center justify-center w-screen h-screen">
      <div
        class="d-flex flex-column pa-3 rounded-lg position-relative"
        style="flex: 1; max-width: 40vw; max-height: 90vh"
      >
        <div class="d-flex align-center justify-center overflow-hidden rounded-md" style="flex: 1">
          <img :src="selectedImage" style="max-width: 100%; max-height: 100%; object-fit: contain; display: block" />
        </div>
        <v-btn
          :icon="mdiClose"
          color="red"
          size="small"
          style="position: absolute; top: 8px; right: 8px; z-index: 10"
          @click="isModalOpen = false"
        />
      </div>
    </div>
  </v-dialog>
</template>

<script setup lang="ts">
import BaseCard from '@/components/app/brand/BaseCard.vue'
import BaseDivider from '@/components/ui-kit/containment/BaseDivider.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiClose, mdiDelete, mdiPencil } from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type { IAdresse } from '../interfaces/IAdresse'
import { ADRESSE_TYPE, type IAdresseType } from '../interfaces/IAdresseType'
import ModalDeleteAdresse from './ModalDeleteAdresse.vue'
import ModalEditAdresse from './ModalEditAdresse.vue'

interface Props {
  adresse: IAdresse
}

const props = defineProps<Props>()
const { open } = useModalStore()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const isModalOpen = ref(false)
const selectedImageIndex = ref<number | null>(null)
const mapInstance = ref<L.Map | null>(null)

const editAdresse = (adresse: IAdresse) => {
  open({ component: ModalEditAdresse, componentProps: { adresse } })
}

const deleteAdresse = (adresse: IAdresse) => {
  open({ component: ModalDeleteAdresse, componentProps: { adresse } })
}

const selectedImage = computed(() => {
  if (selectedImageIndex.value !== null && props.adresse.additionalPicsSrc) {
    return props.adresse.additionalPicsSrc[selectedImageIndex.value]
  }
  return null
})

const openImageModal = (index: number) => {
  selectedImageIndex.value = index
  isModalOpen.value = true
}

const mainPicSrcOrDefault = computed(() => {
  return props.adresse.mainPicSrc || '/adresses/adressesPics/no-pic.png'
})

const parseAddress = (locationName: string): { street?: string; city?: string; country?: string } => {
  if (!locationName) return {}

  const addressStr = Array.isArray(locationName) ? locationName.join(', ') : locationName
  const parts = addressStr.split(',').map((p) => p.trim())

  const result: { street?: string; city?: string; country?: string } = {}

  // Pour les adresses comme "74 Bd Jean XXIII, 69008 Lyon"
  if (parts.length >= 1) {
    result.street = parts[0]
  }

  // Chercher la ville - elle est souvent à la fin après un code postal
  parts.forEach((part, index) => {
    // Si c'est un code postal suivi d'une ville
    if (/^\d{5}$/.test(part.trim()) && index + 1 < parts.length) {
      result.city = parts[index + 1]?.trim()
    }
  })

  // Si on n'a pas trouvé la ville et qu'il y a plusieurs parties
  if (!result.city && parts.length > 1) {
    result.city = parts[parts.length - 1]
  }

  // Ajouter le pays par défaut (France) - à adapter si nécessaire
  result.country = 'France'

  return result
}

const getChipColor = (type?: IAdresseType): string => {
  switch (type) {
    case ADRESSE_TYPE.BAR:
      return 'blue'
    case ADRESSE_TYPE.CAFE:
      return 'brown'
    case ADRESSE_TYPE.MUSEE:
      return 'purple'
    case ADRESSE_TYPE.RESTAURANT:
      return 'red'
    case ADRESSE_TYPE.BAR_DANSANT:
      return 'blue800'
    case ADRESSE_TYPE.A_VISITER:
      return 'orange'
    case ADRESSE_TYPE.FAST_FOOD:
      return 'yellow700'
    case ADRESSE_TYPE.PATISSERIE:
      return 'brown300'
    default:
      return 'grey'
  }
}

const initializeMap = () => {
  const mapId = `map-${props.adresse.id}`
  const container = document.getElementById(mapId)

  if (!container) {
    return
  }

  // Détruire la carte existante si elle est déjà initialisée
  if (mapInstance.value) {
    mapInstance.value.remove()
    mapInstance.value = null
  }

  mapInstance.value = L.map(mapId).setView([props.adresse.latitude, props.adresse.longitude], 16)

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }).addTo(mapInstance.value as any)

  L.marker([props.adresse.latitude, props.adresse.longitude])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .addTo(mapInstance.value as any)
    .bindPopup(props.adresse.title)
}

onMounted(async () => {
  await nextTick()
  initializeMap()
})

onBeforeUnmount(() => {
  if (mapInstance.value) {
    mapInstance.value.remove()
    mapInstance.value = null
  }
})
</script>
