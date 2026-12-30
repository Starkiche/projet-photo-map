<template>
  <Transition name="backdrop">
    <!-- Fond : clic = fermer la fiche ; au clavier, Échap ou le bouton Fermer. -->
    <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
    <div v-if="adresse" class="sidebar-backdrop" aria-hidden="true" @click="emit('close')" />
  </Transition>

  <Transition :name="mobile ? 'slide-up' : 'slide'">
    <!-- La fiche suit le thème de l'appli (clair / sombre) : fond, textes, barres de notes, pied de
         fiche et bordures utilisent les couleurs du thème. Seul ce qui est posé sur la photo de
         couverture (catégories, titre, boutons) garde un blanc fixe (#fff), lisible sur n'importe
         quelle photo — la couleur de thème "white" vaut #1a1a1a en mode sombre. -->
    <div v-if="adresse" class="adresse-map-sidebar" :class="{ 'adresse-map-sidebar--mobile': mobile }">
      <!-- Hero image -->
      <div
        class="sidebar-hero"
        :style="adresse.mainPicSrc ? { backgroundImage: `url(${adresse.mainPicSrc})` } : {}"
        :class="{ 'sidebar-hero--no-pic': !adresse.mainPicSrc }"
      >
        <div class="sidebar-hero-overlay">
          <!-- Ligne du haut : catégorie(s) de l'adresse à gauche, actions à droite. Emplacement fixe :
               sous le titre, les catégories débordaient de la photo (sur la description) dès que le
               nom de l'adresse passait sur deux lignes. -->
          <div class="sidebar-hero-top">
          <div class="sidebar-hero-types">
            <span v-for="type in adresse.typeOfAdress" :key="type" class="adresse-type-chip">
              <v-icon :icon="getAdresseTypeConfig(type).icon" size="14" color="pmWhite" />
              {{ type }}
            </span>
          </div>
          <div class="sidebar-hero-top-actions">
            <!-- Actions en arc vers le bas, libellés à gauche : même mécanisme que les réglages
                 d'un album et le bouton modifier d'une photo (ArcActionMenu.vue). -->
            <ArcActionMenu v-if="isOwnProfile" :actions="adresseActions" direction="down" :anchor-size="36" class="mr-1">
              <template #activator="{ open, toggle }">
                <PmIconBtn :icon="open ? mdiClose : mdiCog" :label="open ? 'Fermer les actions' : 'Actions sur l\'adresse'" variant="solid" class="sidebar-actions-trigger" :aria-expanded="open"
                  @click="toggle" />
              </template>
            </ArcActionMenu>
            <PmIconBtn :icon="mdiClose" label="Fermer" tone="light" @click="emit('close')" />
          </div>
          </div>
          <div class="sidebar-hero-content">
            <!-- Deux lignes au maximum ("…" au-delà) : le titre ne peut plus déborder de la photo. -->
            <h2 class="sidebar-title">{{ adresse.title }}</h2>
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
              bg-color="on-surface"
              :bg-opacity="0.12"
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
              bg-color="on-surface"
              :bg-opacity="0.12"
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
              :src="adressePicThumb(adresse, pic)"
              :alt="`Photo ${i + 1} de l'adresse, agrandir`"
              cover
              class="rounded-lg cursor-pointer sidebar-photo"
              role="button"
              tabindex="0"
              @click="openViewer(i)"
              @keydown.enter.prevent="openViewer(i)"
              @keydown.space.prevent="openViewer(i)"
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
          <v-icon :icon="mdiMapMarkerOutline" size="16" class="text-medium-emphasis" />
          <BaseTypography
            :text="[adresse.locationName, adresse.city, adresse.country].filter(Boolean).join(', ')"
            :variant="ITypographyVariant.body2"
            class="text-medium-emphasis sidebar-address-text"
          />
        </div>
        <div class="d-flex gap-2">
          <PmBtn size="sm" v-if="adresse.webSiteLink" class="mr-1" text="Site web" :href="adresse.webSiteLink" target="_blank" :icon="mdiWeb" />
          <PmBtn size="sm" v-if="adresse.googleMapsLink" text="Google Maps" :href="adresse.googleMapsLink" target="_blank" :icon="mdiGoogleMaps" />
        </div>

        <!-- Action propre à la page appelante (ex. « Ajouter à mon voyage », plans de voyage). -->
        <div v-if="$slots.actions" class="mt-2">
          <slot name="actions" />
        </div>

        <div v-if="!isOwnProfile && isAuthenticated" class="mt-2">
          <PmBtn variant="outline" size="sm" text="Ajouter à mes adresses" :icon="mdiPlus" block @click="addToMyAddresses(adresse)" />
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
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { mdiClose, mdiCog, mdiDelete, mdiGoogleMaps, mdiMapMarker, mdiMapMarkerOutline, mdiPencil, mdiPlus, mdiStar, mdiStarOff, mdiWeb } from '@mdi/js'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useDisplay } from 'vuetify'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { useToggleTopAddress } from '@/composables/adresses/useToggleTopAddress'
import ArcActionMenu, { type IArcAction } from '@/components/app/ArcActionMenu.vue'
import { adressePicThumb } from '@/helpers/AdressePic.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IAdresse } from '../interfaces/IAdresse'
import { getAdresseTypeConfig } from '../adresseTypeConfig'
import AdressePhotoViewerDialog from './AdressePhotoViewerDialog.vue'
import ModalDeleteAdresse from './ModalDeleteAdresse.vue'
import ModalEditAdresse from './ModalEditAdresse.vue'
import ModalAddAdresse from './ModalAddAdresse.vue'
const { mobile } = useDisplay()

const props = defineProps<{ adresse: IAdresse | null; hideMap?: boolean; isOwnProfile?: boolean }>()
const emit = defineEmits<{ close: [] }>()

// Échap = fermer la fiche, sauf si une fenêtre ou un menu est ouvert par-dessus (il se ferme seul).
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && props.adresse && !document.querySelector('.v-overlay--active')) emit('close')
}
window.addEventListener('keydown', onKeydown)
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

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

// Actions du bouton de la fiche (ArcActionMenu), du haut vers le bas, suppression en dernier.
const adresseActions = computed<IArcAction[]>(() => {
  const adresse = props.adresse
  if (!adresse) return []
  return [
    { key: 'edit', label: "Modifier l'adresse", icon: mdiPencil, onClick: () => editAdresse(adresse) },
    {
      key: 'top',
      label: adresse.isTopAddress ? 'Retirer de la vitrine' : 'Afficher sur la vitrine',
      icon: adresse.isTopAddress ? mdiStarOff : mdiStar,
      disabled: isTogglingTop.value,
      onClick: () => onToggleTopAddress(adresse)
    },
    { key: 'delete', label: "Supprimer l'adresse", icon: mdiDelete, danger: true, onClick: () => deleteAdresse(adresse) }
  ]
})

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
        style="width:32px;height:32px;fill:rgb(var(--v-theme-pmMapBlue));filter:drop-shadow(0 1px 3px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));">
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
  (newAdresse) => {
    if (newAdresse) initMap(newAdresse)
    else destroyMap()
  }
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
// indépendante plutôt que de partager la même. Sont repris les faits du lieu (nom, adresse,
// coordonnées, type), ses liens (site web, Google Maps) et ses photos (copiées par le serveur, chacun
// peut en retirer dans le formulaire) ; description/points forts/notes restent vides — ce sont des
// champs d'expérience personnelle, à saisir par celui qui ajoute l'adresse.
const addToMyAddresses = (adresse: IAdresse) => {
  open({
    component: ModalAddAdresse,
    componentProps: {
      copyFrom: adresse,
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
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-25));
  z-index: 1899;
}

.adresse-map-sidebar {
  position: fixed;
  top: 0;
  right: 0;
  width: 380px;
  height: 100vh;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  /* Ce panneau démarre à `top: 0`, donc chevauche la zone de la barre de navigation desktop
     (v-app-bar, z-index Vuetify par défaut 1005) — sans passer au-dessus d'elle, le bouton roue
     crantée (et l'ancien bouton fermer) se retrouvait rendu MAIS caché dessous sur PC, invisible
     et jamais cliquable, alors que le mobile (nav en bas d'écran, pas de chevauchement) n'a jamais
     ce problème. Reste sous 2000 (z-index par défaut des overlays Vuetify, dont le menu de la roue
     crantée) pour que CE menu continue de s'afficher par-dessus la fiche, pas dessous. */
  z-index: 1900;
  display: flex;
  flex-direction: column;
  box-shadow: var(--pm-shadow-md);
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
  background: linear-gradient(to bottom, rgba(var(--v-theme-pmBlack), var(--pm-alpha-18)) 0%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)) 100%);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 8px 12px 14px;
}

.sidebar-hero-top-actions {
  flex-shrink: 0;
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 2px;
}

/* Bouton des actions de l'adresse : rond plein primary, comme le bouton modifier d'une photo. */

.sidebar-actions-trigger :deep(.v-icon) {
  transition: transform 0.3s ease;
}

.sidebar-actions-trigger[aria-expanded='true'] :deep(.v-icon) {
  transform: rotate(90deg);
}

.sidebar-hero-content {
  display: flex;
  flex-direction: column;
}

.sidebar-title {
  margin: 0;
  color: rgb(var(--v-theme-pmWhite));
  font-weight: 700;
  line-height: 1.2 !important;
  font-size: var(--pm-text-2xl) !important;
  text-shadow: 0 1px 4px rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  /* Deux lignes au maximum, "…" au-delà : le titre reste toujours dans la photo. */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Ligne du haut de la photo : catégorie(s) à gauche (emplacement fixe), actions à droite. */
.sidebar-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

/* Catégories sur une seule ligne : celles qui ne tiennent pas sont coupées plutôt que de pousser
   les actions ou de passer à la ligne. */
.sidebar-hero-types {
  display: flex;
  flex-wrap: nowrap;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}

/* Pastille "verre sombre" : lisible sur n'importe quelle photo de couverture. Couleurs fixes, pas
   des couleurs de thème (posée sur une photo, quel que soit le thème). */
.adresse-type-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  padding: 4px 10px 4px 8px;
  border-radius: var(--pm-radius-pill);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-25));
}

.sidebar-body {
  flex: 1;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(var(--v-theme-on-surface), var(--pm-alpha-18)) transparent;

  &::-webkit-scrollbar {
    width: 4px;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
    border-radius: 2px;
  }
}

.sidebar-section {
  padding: 14px 16px;
}

/* Retours à la ligne saisis dans la description conservés (texte brut, pas de HTML). */
.sidebar-description {
  line-height: 1.6 !important;
  white-space: pre-line;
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
  border-top: 1px solid rgba(var(--v-border-color), 0.12);
  background: rgb(var(--v-theme-surface));
}

.sidebar-address-text {
  font-size: var(--pm-text-sm) !important;
  line-height: 1.3 !important;
}

.note-bar {
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-50)) !important;
  border-radius: var(--pm-radius-xs);
}

.sidebar-map {
  height: 200px;
  width: 100%;
  border: 1px solid rgba(var(--v-border-color), 0.2);
}

.adresse-map-sidebar--mobile {
  top: auto;
  /* `bottom: 0` (pas 56px) : ce panneau doit couvrir tout l'écran jusqu'en bas, y compris
     AppNavMobile.vue (56px) — laisser un `bottom` positif dessinait un trou par lequel la barre
     restait visible/cliquable derrière la fiche. Hauteur
     repassée à 75vh (au lieu de `75vh - 56px`) pour garder le même bord supérieur qu'avant : seul le
     bas s'étend désormais jusqu'au vrai bord de l'écran. */
  bottom: 0;
  left: 0;
  right: 0;
  width: 100%;
  height: 75vh;
  border-radius: var(--pm-radius-lg) var(--pm-radius-lg) 0 0;
  box-shadow: var(--pm-shadow-up);

  .sidebar-hero {
    height: 140px;
    border-radius: var(--pm-radius-lg) var(--pm-radius-lg) 0 0;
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
