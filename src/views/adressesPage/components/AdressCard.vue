<template>
  <AppLayoutActionBar>
    <template #left-side>
      <v-img
        :src="mainPicSrcOrDefault"
        :lazy-src="mainPicSrcOrDefault"
        aspect-ratio="1/1"
        cover
        class="rounded-lg ma-2"
        width="200px"
        height="200px"
        style="flex-shrink: 0"
      />
      <div class="d-flex flex-column gap-2 flex-grow-1 pa-4">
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

        <BaseTypography :text="adresse.title" :variant="ITypographyVariant.h3" class="my-2 font-weight-semiBold" />

        <div v-if="adresse.pointsForts && adresse.pointsForts.length > 0" class="d-flex flex-row align-center mb-1">
          <BaseTypography text="Points forts:" :variant="ITypographyVariant.body2" class="mr-2 font-weight-semiBold" />
          <BaseTypography
            v-for="pointFort in adresse.pointsForts"
            :key="pointFort"
            :text="pointFort"
            :variant="ITypographyVariant.body2"
            class="font-weight-bold text-decoration-underline mx-1"
          />
        </div>

        <div class="border d-flex flex-column">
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
        </div>
      </div>

      <BaseDivider vertical class="mx-4" style="align-self: stretch" />

      <div class="d-flex flex-column gap-1">
        <div class="d-flex flex-row align-center gap-4">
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

          <div v-if="adresse.noteLieu !== undefined" class="d-flex align-center gap-2">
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
        </div>

        <BaseTypography :text="adresse.description" :variant="ITypographyVariant.body1" class="my-3" />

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
            class="rounded-lg cursor-pointer"
            max-width="80px"
            height="80px"
            @click="openImageModal(index)"
          />
        </div>
      </div>
    </template>

    <template #right-side>
      <BaseDivider vertical class="mx-4" style="align-self: stretch" />

      <div class="d-flex flex-column gap-3" style="flex: 1; max-width: 300px; align-items: center">
        <!-- Carte Leaflet -->
        <div
          :id="`map-${adresse.id}`"
          class="rounded-lg overflow-hidden"
          style="width: 100%; height: 200px; border: 1px solid #ddd"
        />

        <BaseDivider />

        <div class="d-flex flex-row gap-2 justify-center flex-wrap">
          <BaseBtnTertiary
            v-if="adresse.webSiteLink"
            class="mx-1"
            text="Voir le site"
            :variant="ITypographyVariant.body2"
            :href="adresse.webSiteLink"
            target="_blank"
          />
          <BaseBtnTertiary
            v-if="adresse.googleMapsLink"
            class="mx-1"
            text="Google Maps"
            :variant="ITypographyVariant.body2"
            :href="adresse.googleMapsLink"
            target="_blank"
          />
        </div>
      </div>
    </template>
  </AppLayoutActionBar>

  <v-dialog v-model="isModalOpen" fullscreen>
    <div v-if="selectedImage" class="photo-viewer-adresse">
      <div class="photo-frame">
        <div class="photo-wrapper">
          <img :src="selectedImage" class="photo-img" />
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
import type { IAdresse } from '../interfaces/IAdresse'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import AppLayoutActionBar from '@/components/app/AppLayoutActionBar.vue'
import BaseDivider from '@/components/ui-kit/containment/BaseDivider.vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { onMounted, computed, ref } from 'vue'
import { ADRESSE_TYPE, type IAdresseType } from '../interfaces/IAdresseType'
import { mdiClose } from '@mdi/js'

interface Props {
  adresse: IAdresse
}

const props = defineProps<Props>()

const isModalOpen = ref(false)
const selectedImageIndex = ref<number | null>(null)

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

  const map = L.map(mapId).setView([props.adresse.latitude, props.adresse.longitude], 16)

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19
  }).addTo(map)

  L.marker([props.adresse.latitude, props.adresse.longitude]).addTo(map).bindPopup(props.adresse.title)
}

onMounted(() => {
  initializeMap()
})
</script>

<style scoped>
.photo-viewer-adresse {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100vw;
  height: 100vh;
  background: transparent;
}

.photo-frame {
  display: flex;
  flex-direction: column;
  padding: 12px;
  background: transparent;
  border-radius: 6px;
  position: relative;
  flex: 1;
  max-width: 40vw;
  max-height: 90vh;
}

.photo-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 4px;
  flex: 1;
}

.photo-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  display: block;
}
</style>
