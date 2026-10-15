<template>
  <Transition name="backdrop">
    <div v-if="adresse" class="sidebar-backdrop" @click="emit('close')" />
  </Transition>

  <Transition :name="mobile ? 'slide-up' : 'slide'">
    <!-- `<v-theme-provider>` (pas juste une classe CSS) : ce panneau a un fond blanc fixe (voir
         .adresse-map-sidebar ci-dessous) quel que soit le thème de l'appli, mais son texte suit lui le
         thème global — en mode sombre il devient clair (pensé pour un fond sombre), quasi invisible sur
         ce fond resté blanc. Un simple `class="v-theme--lightTheme"` ne suffit PAS : chaque composant
         Vuetify imbriqué (v-btn, v-menu, v-progress-linear...) applique SA PROPRE classe de thème sur
         lui-même en lisant le contexte de thème ambiant (injecté), ce qui réécrase silencieusement
         n'importe quelle classe posée plus haut dans le DOM. `<v-theme-provider>` (sans
         `with-background`, donc sans élément DOM propre — seul le div ci-dessous reste l'élément
         stylé) remplace ce contexte injecté pour tous les descendants (demande explicite : "h24 en
         mode clair"). -->
    <v-theme-provider v-if="adresse" theme="lightTheme">
      <!-- `v-theme--lightTheme` sur l'élément racine EN PLUS du provider : le provider ne fait que
           transmettre le thème aux composants Vuetify ; les textes simples (BaseTypography, classes
           text-*) lisent eux leurs couleurs dans les variables CSS du thème (--v-theme-*), qui
           restaient celles du thème sombre — texte clair sur fond blanc, quasi illisible en mode
           sombre. La classe pose les variables du thème clair pour tout le contenu. -->
      <div class="adresse-map-sidebar v-theme--lightTheme" :class="{ 'adresse-map-sidebar--mobile': mobile }">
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
              <v-icon :icon="getAdresseTypeConfig(type).icon" size="14" color="white" />
              {{ type }}
            </span>
          </div>
          <div class="sidebar-hero-top-actions">
            <!-- Actions en arc vers le bas, libellés à gauche : même mécanisme que les réglages
                 d'un album et le bouton modifier d'une photo (ArcActionMenu.vue). -->
            <ArcActionMenu v-if="isOwnProfile" :actions="adresseActions" direction="down" :anchor-size="36" class="mr-1">
              <template #activator="{ open, toggle }">
                <button
                  type="button"
                  class="sidebar-actions-trigger"
                  :aria-label="open ? 'Fermer les actions' : 'Actions sur l\'adresse'"
                  :aria-expanded="open"
                  @click="toggle"
                >
                  <v-icon :icon="open ? mdiClose : mdiCog" size="20" color="white" />
                </button>
              </template>
            </ArcActionMenu>
            <v-btn :icon="mdiClose" size="small" variant="text" color="white" @click="emit('close')" />
          </div>
          </div>
          <div class="sidebar-hero-content">
            <!-- Deux lignes au maximum ("…" au-delà) : le titre ne peut plus déborder de la photo. -->
            <BaseTypography
              :text="adresse.title"
              :variant="ITypographyVariant.h2"
              text-color="white"
              component="h2"
              class="font-weight-bold sidebar-title"
            />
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
    </v-theme-provider>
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
import ArcActionMenu, { type IArcAction } from '@/components/app/ArcActionMenu.vue'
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
      label: adresse.isTopAddress ? 'Retirer des top adresses' : 'Mettre en top adresse',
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
  /* Couleur de texte de base du thème clair (sinon héritée de la page, claire en mode sombre). */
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
  flex-shrink: 0;
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 2px;
}

/* Bouton des actions de l'adresse : rond plein primary, comme le bouton modifier d'une photo. */
.sidebar-actions-trigger {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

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
  line-height: 1.2 !important;
  font-size: 1.4rem !important;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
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
   des couleurs de thème (la fiche est toujours en thème clair, mais posée sur une photo). */
.adresse-type-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  padding: 4px 10px 4px 8px;
  border-radius: 999px;
  color: #fff;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  border: 1px solid rgba(255, 255, 255, 0.25);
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
  /* `bottom: 0` (pas 56px) : ce panneau doit couvrir tout l'écran jusqu'en bas, y compris
     AppNavMobile.vue (56px) et, sur cette page (ADRESSES fait partie des pages profil),
     AppProfileMobileTabs.vue (48px de plus, juste au-dessus) — laisser un `bottom` positif
     dessinait un trou par lequel ces barres restaient visibles/cliquables derrière la fiche. Hauteur
     repassée à 75vh (au lieu de `75vh - 56px`) pour garder le même bord supérieur qu'avant : seul le
     bas s'étend désormais jusqu'au vrai bord de l'écran. */
  bottom: 0;
  left: 0;
  right: 0;
  width: 100%;
  height: 75vh;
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
