<template>
  <BaseCard header-bg-class="bg-primary">
    <template #header-left>
      <div class="d-flex flex-column gap-1">
        <BaseTypography
          :text="adresse.title"
          :variant="ITypographyVariant.h3"
          class="font-weight-semiBold"
          text-color="white"
          component="span"
        />
        <div class="d-flex flex-row gap-2">
          <v-chip
            v-for="typeofAdress in adresse.typeOfAdress"
            :key="typeofAdress"
            size="small"
            class="text-uppercase font-weight-semiBold"
            :color="getAdresseTypeConfig(typeofAdress).vuetifyColor"
          >
            {{ typeofAdress }}
          </v-chip>
        </div>
      </div>
    </template>

    <template #header-right>
      <div class="d-flex align-center justify-end ga-4 h-100">
        <div class="d-flex align-center ga-3">
          <div v-if="adresse.noteConsomables !== undefined" class="d-flex flex-column align-center gap-1">
            <BaseTypography
              :text="`Nourriture/Boissons: ${adresse.noteConsomables}/10`"
              :variant="ITypographyVariant.body2"
              text-color="white"
            />
            <div class="d-flex gap-2">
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
          </div>

          <div v-if="adresse.noteLieu !== undefined" class="d-flex flex-column align-center gap-1">
            <BaseTypography
              :text="`Lieu: ${adresse.noteLieu}/10`"
              :variant="ITypographyVariant.body2"
              text-color="white"
            />
            <div class="d-flex gap-2">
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
          </div>
        </div>

        <div v-if="isAuthenticated" class="d-flex flex-column ga-1">
          <BaseBtnPrimary :icon="mdiDelete" size="small" @click="deleteAdresse(props.adresse)" />
          <BaseBtnPrimary :icon="mdiPencil" size="small" @click="editAdresse(props.adresse)" />
        </div>
      </div>
    </template>

    <template #footer>
      <div class="d-flex align-center justify-space-between w-100 ga-2 mt-1">
        <div class="d-flex flex-column">
          <div v-if="adresse.locationName" class="d-flex flex-row ga-1">
            <BaseTypography text="Adresse:" :variant="ITypographyVariant.body2" class="font-weight-semiBold ml-2" />
            <BaseTypography
              :text="[adresse.locationName, adresse.city, adresse.country].filter(Boolean).join(', ')"
              :variant="ITypographyVariant.body2"
            />
          </div>
        </div>
        <div class="d-flex ga-2">
          <BaseBtnPrimary v-if="adresse.webSiteLink" text="Voir le site" :href="adresse.webSiteLink" target="_blank" />
          <BaseBtnPrimary
            v-if="adresse.googleMapsLink"
            text="Google Maps"
            :href="adresse.googleMapsLink"
            target="_blank"
          />
        </div>
      </div>
    </template>

    <template #body>
      <v-row class="pt-2 pb-2">
        <v-col
          cols="12"
          md="3"
          lg="2"
          xl="2"
          class="d-flex flex-column justify-center pr-0 d-flex pt-1 pb-1 pt-md-3 pb-md-3"
        >
          <div class="d-flex">
            <v-img
              :src="mainPicSrcOrDefault"
              :lazy-src="mainPicSrcOrDefault"
              aspect-ratio="1/1"
              cover
              class="rounded-lg align-self-center"
              width="100%"
              max-height="200px"
              max-width="200px"
            />
          </div>
        </v-col>

        <v-col
          v-if="adresse.description || adresse.additionalPicsSrc || adresse.pointsForts"
          cols="12"
          md="9"
          lg="10"
          xl="10"
          class="d-flex border-left-divider"
        >
          <div class="d-flex flex-column gc-2 flex-grow-1">
            <BaseTypography
              :text="adresse.description"
              :is-html="true"
              :variant="ITypographyVariant.body2"
              class="mb-3"
            />

            <div
              v-if="adresse.additionalPicsSrc && adresse.additionalPicsSrc.length > 0"
              class="d-flex flex-wrap mt-auto"
            >
              <div v-if="adresse.pointsForts && adresse.pointsForts.length > 0" class="d-flex flex-column mr-3">
                <BaseTypography text="Points forts:" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
                <BaseTypography
                  v-for="pointFort in adresse.pointsForts"
                  :key="pointFort"
                  :text="pointFort"
                  :variant="ITypographyVariant.body2"
                  class="font-weight-bold text-decoration-underline"
                />
              </div>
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
                @click="selectedImageSrc = pic"
              />
            </div>

            <v-dialog
              :model-value="!!selectedImageSrc"
              fullscreen
              scrim="rgba(0,0,0,0.85)"
              @update:model-value="selectedImageSrc = null"
            >
              <div class="d-flex align-center justify-center w-screen h-screen">
                <div
                  class="d-flex flex-column pa-3 rounded-lg position-relative"
                  style="flex: 1; max-width: 40vw; max-height: 90vh"
                >
                  <div class="d-flex align-center justify-center overflow-hidden rounded-md" style="flex: 1">
                    <img
                      :src="selectedImageSrc ?? ''"
                      style="max-width: 100%; max-height: 100%; object-fit: contain; display: block"
                    />
                  </div>
                  <v-btn
                    :icon="mdiClose"
                    color="red"
                    size="small"
                    style="position: absolute; top: 8px; right: 8px; z-index: 10"
                    @click="selectedImageSrc = null"
                  />
                </div>
              </div>
            </v-dialog>
          </div>

          <div
            v-if="adresse.latitude && adresse.longitude && !lgAndDown"
            class="d-flex flex-column justify-center align-center border-left-divider ml-3 pl-3"
            style="flex-shrink: 0"
          >
            <div
              :id="`map-${adresse.id}`"
              class="rounded-lg overflow-hidden"
              style="height: 200px; width: 200px; border: 1px solid #ddd"
            />
          </div>
        </v-col>
      </v-row>
    </template>
  </BaseCard>
</template>

<script setup lang="ts">
import BaseCard from '@/components/app/brand/BaseCard.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiClose, mdiDelete, mdiPencil } from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'
import type { IAdresse } from '../interfaces/IAdresse'
import { getAdresseTypeConfig } from '../adresseTypeConfig'
import ModalDeleteAdresse from './ModalDeleteAdresse.vue'
import ModalEditAdresse from './ModalEditAdresse.vue'

interface Props {
  adresse: IAdresse
}

const props = defineProps<Props>()
const { open } = useModalStore()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)
const { lgAndDown } = useDisplay()

const mapInstance = ref<L.Map | null>(null)
const selectedImageSrc = ref<string | null>(null)

const editAdresse = (adresse: IAdresse) => {
  open({ component: ModalEditAdresse, componentProps: { adresse } })
}

const deleteAdresse = (adresse: IAdresse) => {
  open({ component: ModalDeleteAdresse, componentProps: { adresse } })
}

const mainPicSrcOrDefault = computed(() => {
  return props.adresse.mainPicSrc || '/adresses/adressesPics/no-pic.png'
})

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

<style scoped>
.border-left-divider {
  border-left: 1px solid rgba(0, 0, 0, 0.12);
  padding-left: 8px;
}
</style>
