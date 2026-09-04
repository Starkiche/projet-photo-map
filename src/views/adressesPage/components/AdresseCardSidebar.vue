<template>
  <Transition name="backdrop">
    <div v-if="adresse" class="sidebar-backdrop" @click="emit('close')" />
  </Transition>

  <Transition :name="mobile ? 'slide-up' : 'slide'">
    <div v-if="adresse" class="adresse-map-sidebar" :class="{ 'adresse-map-sidebar--mobile': mobile }">
      <!-- Hero image -->
      <div
        class="sidebar-hero"
        :style="adresse.mainPicSrc ? { backgroundImage: `url(${adresse.mainPicSrc})` } : {}"
        :class="{ 'sidebar-hero--no-pic': !adresse.mainPicSrc }"
      >
        <div class="sidebar-hero-overlay">
          <div class="sidebar-hero-top-actions">
            <v-menu v-if="isOwnProfile" location="bottom end">
              <template #activator="{ props: menuProps }">
                <v-btn v-bind="menuProps" :icon="mdiCog" size="small" variant="text" color="white" />
              </template>
              <v-list min-width="260" density="comfortable">
                <v-list-item :prepend-icon="mdiPencil" @click="editAdresse(adresse)">
                  <v-list-item-title>Modifier</v-list-item-title>
                </v-list-item>
                <v-list-item base-color="error" :prepend-icon="mdiDelete" @click="deleteAdresse(adresse)">
                  <v-list-item-title>Supprimer</v-list-item-title>
                </v-list-item>
                <v-divider />
                <v-list-item
                  :prepend-icon="adresse.isTopAddress ? mdiStarOff : mdiStar"
                  :disabled="isTogglingTop"
                  @click="onToggleTopAddress(adresse)"
                >
                  <v-list-item-title>
                    {{ adresse.isTopAddress ? 'Retirer des top adresses' : 'Ajouter comme top adresse sur le profil' }}
                  </v-list-item-title>
                </v-list-item>
              </v-list>
            </v-menu>
            <v-btn :icon="mdiClose" size="small" variant="text" color="white" @click="emit('close')" />
          </div>
          <div class="sidebar-hero-content">
            <BaseTypography
              :text="adresse.title"
              :variant="ITypographyVariant.h2"
              text-color="white"
              component="h2"
              class="font-weight-bold sidebar-title"
            />
            <div class="d-flex flex-wrap gap-1 mt-1">
              <v-chip
                v-for="type in adresse.typeOfAdress"
                :key="type"
                size="small"
                variant="outlined"
                class="text-white font-weight-semiBold text-uppercase border-white"
              >
                {{ type }}
              </v-chip>
            </div>
          </div>
        </div>
      </div>

      <!-- Contenu scrollable -->
      <div class="sidebar-body">
        <!-- Notes -->
        <div v-if="adresse.noteLieu !== undefined || adresse.noteConsomables !== undefined" class="sidebar-section">
          <div v-if="adresse.noteLieu !== undefined" class="mb-3">
            <div class="d-flex justify-space-between align-center mb-1">
              <BaseTypography text="Lieu" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
              <BaseTypography
                :text="`${adresse.noteLieu}/10`"
                :variant="ITypographyVariant.body2"
                class="font-weight-bold"
                :text-color="getNoteColor(adresse.noteLieu)"
              />
            </div>
            <v-progress-linear
              :model-value="adresse.noteLieu * 10"
              :color="getNoteColor(adresse.noteLieu)"
              bg-color="grey-lighten-3"
              rounded
              height="8"
              class="note-bar"
            />
          </div>
          <div v-if="adresse.noteConsomables !== undefined">
            <div class="d-flex justify-space-between align-center mb-1">
              <BaseTypography
                text="Nourriture / Boissons"
                :variant="ITypographyVariant.body2"
                class="font-weight-semiBold"
              />
              <BaseTypography
                :text="`${adresse.noteConsomables}/10`"
                :variant="ITypographyVariant.body2"
                class="font-weight-bold"
                :text-color="getNoteColor(adresse.noteConsomables)"
              />
            </div>
            <v-progress-linear
              :model-value="adresse.noteConsomables * 10"
              :color="getNoteColor(adresse.noteConsomables)"
              bg-color="grey-lighten-3"
              rounded
              height="8"
              class="note-bar"
            />
          </div>
        </div>

        <v-divider v-if="adresse.noteLieu !== undefined || adresse.noteConsomables !== undefined" class="my-2" />

        <!-- Points forts -->
        <div v-if="adresse.pointsForts?.length" class="sidebar-section">
          <BaseTypography text="Points forts" :variant="ITypographyVariant.body2" class="font-weight-semiBold mb-2" />
          <div class="d-flex flex-wrap gap-2">
            <v-chip
              v-for="point in adresse.pointsForts"
              :key="point"
              size="small"
              color="primary"
              variant="tonal"
              class="font-weight-semiBold"
            >
              {{ point }}
            </v-chip>
          </div>
        </div>

        <v-divider v-if="adresse.pointsForts?.length" class="my-2" />

        <!-- Description -->
        <div v-if="adresse.description" class="sidebar-section">
          <BaseTypography
            :text="adresse.description"
            :variant="ITypographyVariant.body2"
            :is-html="true"
            class="sidebar-description"
          />
        </div>

        <v-divider v-if="adresse.description && allPics.length" class="my-2" />

        <!-- Photos supplémentaires -->
        <div v-if="allPics.length" class="sidebar-section">
          <BaseTypography text="Photos" :variant="ITypographyVariant.body2" class="font-weight-semiBold mb-2" />
          <div class="sidebar-photos">
            <v-img
              v-for="(pic, i) in allPics"
              :key="i"
              :src="pic"
              cover
              class="rounded-lg cursor-pointer sidebar-photo"
              @click="openViewer(i)"
            >
              <template #placeholder>
                <BaseSkeletonLoader type="image" class="w-100 h-100" />
              </template>
            </v-img>
          </div>
        </div>

        <!-- Map -->
        <template v-if="!hideMap && adresse.latitude && adresse.longitude">
          <v-divider class="my-2" />
          <div class="sidebar-section">
            <div :id="`sidebar-map-${adresse.id}`" class="rounded-lg overflow-hidden sidebar-map" />
          </div>
        </template>
      </div>

      <!-- Footer sticky -->
      <div class="sidebar-footer">
        <div v-if="adresse.locationName" class="d-flex align-center gap-2 mb-2">
          <v-icon :icon="mdiMapMarkerOutline" size="16" color="grey-darken-1" />
          <BaseTypography
            :text="[adresse.locationName, adresse.city, adresse.country].filter(Boolean).join(', ')"
            :variant="ITypographyVariant.body2"
            class="text-grey-darken-1 sidebar-address-text"
          />
        </div>
        <div class="d-flex gap-2">
          <BaseBtnPrimary
            v-if="adresse.webSiteLink"
            class="mr-1"
            text="Site web"
            :href="adresse.webSiteLink"
            target="_blank"
            :prepend-icon="mdiWeb"
            size="small"
          />
          <BaseBtnPrimary
            v-if="adresse.googleMapsLink"
            text="Google Maps"
            :href="adresse.googleMapsLink"
            target="_blank"
            :prepend-icon="mdiGoogleMaps"
            size="small"
          />
        </div>

        <div v-if="!isOwnProfile && isAuthenticated" class="mt-2">
          <BaseBtnPrimary
            text="Ajouter à mes adresses"
            :prepend-icon="mdiPlus"
            variant="outlined"
            size="small"
            block
            @click="addToMyAddresses(adresse)"
          />
        </div>
      </div>
    </div>
  </Transition>

  <AdressePhotoViewerDialog
    v-if="adresse"
    v-model="viewerOpen"
    :pics="allPics"
    :start-index="selectedImageIndex"
  />
</template>

<script setup lang="ts">
import { mdiClose, mdiCog, mdiDelete, mdiGoogleMaps, mdiMapMarker, mdiMapMarkerOutline, mdiPencil, mdiPlus, mdiStar, mdiStarOff, mdiWeb } from '@mdi/js'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useDisplay } from 'vuetify'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { useToggleTopAddress } from '@/composables/adresses/useToggleTopAddress'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IAdresse } from '../interfaces/IAdresse'
import AdressePhotoViewerDialog from './AdressePhotoViewerDialog.vue'
import ModalDeleteAdresse from './ModalDeleteAdresse.vue'
import ModalEditAdresse from './ModalEditAdresse.vue'
import ModalAddAdresse from './ModalAddAdresse.vue'
const { mobile } = useDisplay()

const props = defineProps<{ adresse: IAdresse | null; hideMap?: boolean; isOwnProfile?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)
const { open } = useModalStore()
const { toggleTopAddress, isLoading: isTogglingTop } = useToggleTopAddress()

const onToggleTopAddress = async (adresse: IAdresse) => {
  const next = !adresse.isTopAddress
  const success = await toggleTopAddress(adresse.id, next)
  if (!success) return
  adresse.isTopAddress = next
  // Retirer une adresse de ses top adresses la fait disparaître de la grille qui a ouvert cette
  // fiche (profil) — la fiche n'a alors plus de raison de rester affichée.
  if (!next) emit('close')
}

const mapInstance = ref<L.Map | null>(null)
let touchStartHandler: ((e: TouchEvent) => void) | null = null
let touchEndHandler: ((e: TouchEvent) => void) | null = null

const destroyMap = () => {
  if (mapInstance.value) {
    const container = mapInstance.value.getContainer()
    if (touchStartHandler) container.removeEventListener('touchstart', touchStartHandler)
    if (touchEndHandler) container.removeEventListener('touchend', touchEndHandler)
    touchStartHandler = null
    touchEndHandler = null
    mapInstance.value.remove()
    mapInstance.value = null
  }
}

const initMap = async (adresse: IAdresse) => {
  if (props.hideMap || !adresse.latitude || !adresse.longitude) return
  destroyMap()
  await nextTick()
  const container = document.getElementById(`sidebar-map-${adresse.id}`)
  if (!container) return
  mapInstance.value = L.map(`sidebar-map-${adresse.id}`).setView([adresse.latitude, adresse.longitude], 14)

  // Comme sur PhotoMap.vue (même problème, même solution) : la fiche adresse est dans un panneau
  // scrollable sur mobile, où la carte est intercalée entre d'autres sections. Un seul doigt sur
  // la carte doit donc scroller le panneau, pas déplacer la carte — le drag Leaflet n'est activé
  // que le temps où un 2e doigt est posé (pincer/déplacer volontairement la carte).
  if (mobile.value) {
    mapInstance.value.dragging.disable()
    const mapContainer = mapInstance.value.getContainer()

    touchStartHandler = (e: TouchEvent) => {
      if (e.touches.length >= 2) mapInstance.value?.dragging.enable()
    }
    touchEndHandler = (e: TouchEvent) => {
      if (e.touches.length < 2) mapInstance.value?.dragging.disable()
    }

    mapContainer.addEventListener('touchstart', touchStartHandler, { passive: true })
    mapContainer.addEventListener('touchend', touchEndHandler, { passive: true })
  }

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }).addTo(mapInstance.value as any)
  const icon = L.divIcon({
    html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
        style="width:32px;height:32px;fill:#1976D2;filter:drop-shadow(0 1px 3px rgba(0,0,0,0.35));">
        <path d="${mdiMapMarker}"></path>
      </svg>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
    className: ''
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  L.marker([adresse.latitude, adresse.longitude], { icon }).addTo(mapInstance.value as any).bindPopup(adresse.title)
}

watch(
  () => props.adresse,
  (newAdresse) => { newAdresse ? initMap(newAdresse) : destroyMap() }
)

onBeforeUnmount(() => { destroyMap() })

const editAdresse = (adresse: IAdresse) => {
  open({ component: ModalEditAdresse, componentProps: { adresse } })
}

const deleteAdresse = (adresse: IAdresse) => {
  open({ component: ModalDeleteAdresse, componentProps: { adresse } })
}

// Copie l'adresse d'un autre utilisateur dans son propre carnet — chaque adresse n'a qu'un seul
// propriétaire en base (pas de relation many-to-many), donc "l'ajouter chez soi" crée une ligne
// indépendante plutôt que de partager la même. Seuls les faits objectifs du lieu sont repris (nom,
// adresse, coordonnées, type) ; description/points forts/notes/photos restent vides — ce sont des
// champs d'expérience personnelle, à saisir par celui qui ajoute l'adresse, pas à recopier depuis
// l'avis de quelqu'un d'autre.
const addToMyAddresses = (adresse: IAdresse) => {
  open({
    component: ModalAddAdresse,
    componentProps: {
      prefill: {
        title: adresse.title,
        locationName: adresse.locationName,
        city: adresse.city,
        country: adresse.country,
        latitude: adresse.latitude,
        longitude: adresse.longitude,
        typeOfAdress: adresse.typeOfAdress
      }
    }
  })
}

const allPics = computed(() => [
  ...(props.adresse?.additionalPicsSrc ?? []),
  ...(props.adresse?.linkedVoyagePhotos ?? [])
])

const viewerOpen = ref(false)
const selectedImageIndex = ref(0)

const openViewer = (index: number) => {
  selectedImageIndex.value = index
  viewerOpen.value = true
}

const getNoteColor = (note: number): string => {
  if (note >= 8) {
    return 'success'
  }
  if (note >= 5) {
    return 'warning'
  }
  return 'error'
}
</script>

<style scoped lang="scss">
.sidebar-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.25);
  z-index: 1899;
}

.adresse-map-sidebar {
  position: fixed;
  top: 0;
  right: 0;
  width: 380px;
  height: 100vh;
  background: white;
  /* Ce panneau démarre à `top: 0`, donc chevauche la zone de la barre de navigation desktop
     (v-app-bar, z-index Vuetify par défaut 1005) — sans passer au-dessus d'elle, le bouton roue
     crantée (et l'ancien bouton fermer) se retrouvait rendu MAIS caché dessous sur PC, invisible
     et jamais cliquable, alors que le mobile (nav en bas d'écran, pas de chevauchement) n'a jamais
     ce problème. Reste sous 2000 (z-index par défaut des overlays Vuetify, dont le menu de la roue
     crantée) pour que CE menu continue de s'afficher par-dessus la fiche, pas dessous. */
  z-index: 1900;
  display: flex;
  flex-direction: column;
  box-shadow: -4px 0 24px rgba(0, 0, 0, 0.15);
  overflow: hidden;
}

.sidebar-hero {
  flex-shrink: 0;
  height: 220px;
  background-color: rgb(var(--v-theme-primary));
  background-size: cover;
  background-position: center;
  position: relative;
}

.sidebar-hero--no-pic {
  background-image: none;
}

.sidebar-hero-overlay {
  inset: 0;
  position: absolute;
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0.15) 0%, rgba(0, 0, 0, 0.6) 100%);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 8px 12px 14px;
}

.sidebar-hero-top-actions {
  align-self: flex-end;
  display: flex;
  align-items: center;
  gap: 2px;
}

.sidebar-hero-content {
  display: flex;
  flex-direction: column;
}

.sidebar-title {
  line-height: 1.2 !important;
  font-size: 1.4rem !important;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
}

.sidebar-body {
  flex: 1;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.15) transparent;

  &::-webkit-scrollbar {
    width: 4px;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(0, 0, 0, 0.15);
    border-radius: 2px;
  }
}

.sidebar-section {
  padding: 14px 16px;
}

.sidebar-description {
  line-height: 1.6 !important;
}

.sidebar-photos {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.sidebar-photo {
  aspect-ratio: 1;
  height: 90px;
}

.sidebar-footer {
  flex-shrink: 0;
  padding: 12px 16px;
  border-top: 1px solid rgba(0, 0, 0, 0.1);
  background: white;
}

.sidebar-address-text {
  font-size: 0.8rem !important;
  line-height: 1.3 !important;
}

.note-bar {
  border: 1px solid rgba(0, 0, 0, 0.8) !important;
  border-radius: 4px;
}

.sidebar-map {
  height: 200px;
  width: 100%;
  border: 1px solid #ddd;
}

.adresse-map-sidebar--mobile {
  top: auto;
  bottom: 56px;
  left: 0;
  right: 0;
  width: 100%;
  height: calc(75vh - 56px);
  border-radius: 16px 16px 0 0;
  box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.15);

  .sidebar-hero {
    height: 140px;
    border-radius: 16px 16px 0 0;
  }
}

// Transitions desktop
.slide-enter-active,
.slide-leave-active {
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
}
.slide-enter-from,
.slide-leave-to {
  transform: translateX(100%);
}

// Transitions mobile (bottom sheet)
.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
}
.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
}

.backdrop-enter-active,
.backdrop-leave-active {
  transition: opacity 0.25s ease;
}
.backdrop-enter-from,
.backdrop-leave-to {
  opacity: 0;
}
</style>
