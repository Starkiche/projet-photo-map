<template>
  <v-alert v-if="error" type="error" class="ma-4" closable>
    <strong>Erreur</strong><br />
    <small>{{ error }}</small>
  </v-alert>

  <template v-if="!error">
    <!-- Carte plein écran -->
    <div class="adresses-map-container" :style="{ '--map-attribution-offset': `${mapAttributionOffset}px` }">
      <div id="map" class="adresses-map adresses-map--bw" :class="{ 'adresses-map--dark': isDarkMode }"></div>
      <EmptyState
        v-if="hasLoaded && !allAdresses.length"
        class="adresses-empty-state"
        :icon="mdiMapMarkerOffOutline"
        title="Aucune adresse pour l'instant"
        :subtitle="isOwnProfile ? 'Ajoutez vos restaurants, lieux et adresses préférés pour les partager.' : undefined"
        :cta-text="isOwnProfile ? 'Ajouter une adresse' : undefined"
        :cta-icon="mdiPlus"
        @cta-click="openAddAdresseModal"
      />
      <AdresseCardSidebar
        :adresse="selectedAdresse"
        hide-map
        :is-own-profile="isOwnProfile"
        @close="selectedAdresse = null"
      />
      <div v-if="mapInstance" class="map-controls d-flex flex-column ga-2">
        <v-btn
          :icon="mdiCrosshairsGps"
          size="small"
          variant="elevated"
          color="surface"
          title="Recentrer sur mes adresses"
          @click="resetView"
        />
        <v-btn
          :icon="mdiMapMarker"
          size="small"
          variant="elevated"
          color="surface"
          title="Centrer sur ma position"
          @click="locateUser"
        />
      </div>
    </div>

    <!-- Filtres overlay (desktop uniquement) -->
    <div
      v-if="!mobile"
      class="adresses-filters-overlay"
      :style="{ left: `${profileSidebarCollapsed ? PROFILE_SIDEBAR_RAIL_WIDTH : PROFILE_SIDEBAR_WIDTH}px` }"
    >
      <AdressesSideFilter :all-adresses="allAdresses" :result-count="displayedAdresses.length" />
    </div>

    <!-- FAB Filtres (mobile uniquement) -->
    <v-btn
      v-if="mobile && mapInstance"
      :prepend-icon="mdiTune"
      text="Filtres"
      size="small"
      color="primary"
      elevation="4"
      rounded="lg"
      class="filter-fab-mobile"
      :style="{ '--mobile-profile-tabs-offset': `${mobileProfileTabsOffset}px` }"
      @click="toggle_sidebar = true"
    />
    <HelpButton v-if="isOwnProfile" page-key="adresses" />

    <!-- Même gabarit que HelpButton.vue (anneau + bouton circulaire élevé), positionné juste en
         dessous : HelpButton reprend donc sa position "raised" par défaut (empilée au-dessus de
         ScrollToTopButton ailleurs) pour laisser sa place "base" habituelle à ce bouton. Couleurs
         iso ScrollToTopButton.vue (primary) plutôt que HelpButton (grey900) — demande explicite. -->
    <div
      v-if="isOwnProfile"
      class="add-adresse-fab-wrapper"
      :style="{ '--mobile-profile-tabs-offset': `${mobileProfileTabsOffset}px` }"
    >
      <svg class="add-adresse-fab-ring" width="56" height="56" viewBox="0 0 56 56">
        <circle class="add-adresse-fab-ring__circle" cx="28" cy="28" r="26" fill="none" stroke-width="3" />
      </svg>
      <v-btn
        :icon="mdiPlus"
        class="add-adresse-fab"
        size="44"
        variant="elevated"
        color="primary"
        title="Ajouter une adresse"
        @click="openAddAdresseModal"
      />
    </div>
  </template>
</template>

<script setup lang="ts">
import { useGetAdressesList } from '@/composables/adresses/useGetAdressesList'
import {
  PROFILE_SIDEBAR_RAIL_WIDTH,
  PROFILE_SIDEBAR_WIDTH,
  useProfileSidebarCollapsed
} from '@/composables/utils/useProfileSidebarCollapsed'
import { useMobileProfileTabsButtonOffset, useMobileProfileTabsOffset } from '@/composables/utils/useProfileNavItems'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import EmptyState from '@/components/app/EmptyState.vue'
import HelpButton from '@/components/app/HelpButton.vue'
import { useAuthStore } from '@/stores/authStore'
import { useFilterAdressesStore } from '@/stores/filterAdressesStore'
import { useGlobalStore } from '@/stores/globalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import { useThemeStore } from '@/stores/themeStore'
import { mdiCrosshairsGps, mdiMapMarker, mdiMapMarkerOffOutline, mdiPlus, mdiStar, mdiTune } from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import AdressesSideFilter from './components/AdressesSideFilter.vue'
import AdresseCardSidebar from './components/AdresseCardSidebar.vue'
import ModalAddAdresse from './components/ModalAddAdresse.vue'
import type { IAdresse } from './interfaces/IAdresse'
import type { IPointsForts } from './interfaces/IPointsForts'
import { getAdresseTypeConfig } from './adresseTypeConfig'
import type { IAdresseType } from './interfaces/IAdresseType'

const { username } = defineProps<{ username: string }>()

const DEFAULT_VIEW = { lat: 46.2276, lng: 2.2137, zoom: 6 } // Centré sur la France
const MARKER_TITLE_MAX_LENGTH = 10
const FILTERS_OVERLAY_WIDTH = 300

const { mobile } = useDisplay()
const profileSidebarCollapsed = useProfileSidebarCollapsed()
// Variante "bouton flottant" (cf. useProfileNavItems.ts) : ScrollToTopButton/HelpButton utilisent
// ce même offset réduit — un offset différent ici aurait décalé le bouton "+" (add-adresse) par
// rapport à HelpButton et cassé l'espacement régulier de la pile (bug déjà repéré : tuto et "+" se
// chevauchaient).
const mobileProfileTabsOffset = useMobileProfileTabsButtonOffset()
// Variante non réduite (cf. useProfileNavItems.ts) : le contrôle d'attribution Leaflet doit
// dégager toute la hauteur de AppProfileMobileTabs.vue quand elle est affichée, pas seulement le
// petit écart utilisé pour aligner les FAB entre eux ci-dessus.
const mapAttributionOffset = useMobileProfileTabsOffset()
const { adressesFilter } = storeToRefs(useFilterAdressesStore())
const { resetAdressesFilter } = useFilterAdressesStore()
const { sidebarProps, toggle_sidebar } = storeToRefs(useGlobalStore())
const loaderStore = useLoaderStore()
const modalStore = useModalStore()
const authStore = useAuthStore()
const { isDarkMode } = storeToRefs(useThemeStore())
const { getAdressesList } = useGetAdressesList()
const route = useRoute()
const router = useRouter()

const isOwnProfile = computed(() => authStore.currentUsername === username)

const displayedAdresses = ref<IAdresse[]>([])
const allAdresses = ref<IAdresse[]>([])
const selectedAdresse = ref<IAdresse | null>(null)
// shallowRef + variables non réactives : Vue ne doit pas envelopper les objets Leaflet dans des
// proxys (markercluster compare des instances par identité et casse sinon).
const mapInstance = shallowRef<L.Map | null>(null)
let clusterGroup: L.MarkerClusterGroup | null = null
let tileLayer: L.TileLayer | null = null
const markersById = new Map<number, L.Marker>()
const userMarker = shallowRef<L.Marker | null>(null)
const error = ref<string | null>(null)
const hasLoaded = ref(false)

const openAddAdresseModal = () => {
  if (!isOwnProfile.value) return
  modalStore.open({ component: ModalAddAdresse })
}

const resetView = () => {
  fitToAdresses()
}

const createUserMarker = (latitude: number, longitude: number) => {
  if (!mapInstance.value) {
    return
  }

  if (userMarker.value) {
    userMarker.value.remove()
  }

  const userIcon = L.divIcon({
    html: `
      <div style="display: flex; align-items: center; justify-content: center; width: 32px; height: 32px;">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
          style="width: 32px; height: 32px; fill: #FF0000; filter: drop-shadow(0 1px 3px rgba(0,0,0,0.3));">
          <path d="${mdiMapMarker}"></path>
        </svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
    className: 'leaflet-user-marker'
  })

  userMarker.value = L.marker([latitude, longitude], { icon: userIcon, zIndexOffset: 2000 }).addTo(mapInstance.value)
  userMarker.value.bindPopup('Vous êtes ici')

  // Afficher le popup au hover
  userMarker.value.on('mouseover', () => {
    userMarker.value?.openPopup()
  })
  userMarker.value.on('mouseout', () => {
    userMarker.value?.closePopup()
  })
}

const locateUser = () => {
  if (!navigator.geolocation) {
    alert("La géolocalisation n'est pas supportée par votre navigateur")
    return
  }

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords
      if (mapInstance.value) {
        mapInstance.value.setView([latitude, longitude], 16)
        createUserMarker(latitude, longitude)
      }
    },
    (error) => {
      let message = 'Erreur de géolocalisation'
      switch (error.code) {
        case error.PERMISSION_DENIED:
          message = 'Permission de géolocalisation refusée'
          break
        case error.POSITION_UNAVAILABLE:
          message = 'Position non disponible'
          break
        case error.TIMEOUT:
          message = 'Délai dépassé pour obtenir la position'
          break
      }
      alert(message)
    }
  )
}

const reloadList = async () => {
  const adressesData = await getAdressesList(username)
  allAdresses.value = adressesData
  updateFilters()
}

const updateFilters = () => {
  const filterTypeOfAdress: IAdresseType[] = adressesFilter.value?.typeOfAdress ?? []
  const filterPointsForts: IPointsForts[] = adressesFilter.value?.pointsForts ?? []
  const filterNameOfAdress = (adressesFilter.value?.title ?? '').toUpperCase()
  const filterMinNote = adressesFilter.value?.minNoteLieu
  const filterMinNoteConsomables = adressesFilter.value?.minNoteConsomables

  displayedAdresses.value = allAdresses.value.filter((adress: IAdresse) => {
    let match = true
    if (filterTypeOfAdress.length && Array.isArray(adress.typeOfAdress)) {
      match = match && filterTypeOfAdress.every((filterType: IAdresseType) => adress.typeOfAdress.includes(filterType))
    }
    if (filterPointsForts.length && Array.isArray(adress.pointsForts)) {
      match = match && filterPointsForts.every((filterPoint: IPointsForts) => adress.pointsForts.includes(filterPoint))
    }
    if (filterNameOfAdress && adress.title) {
      match = match && adress.title.toUpperCase() === filterNameOfAdress
    }
    if (filterMinNote !== undefined) {
      match = match && adress.noteLieu !== undefined && adress.noteLieu >= filterMinNote
    }
    if (filterMinNoteConsomables !== undefined) {
      match = match && adress.noteConsomables !== undefined && adress.noteConsomables >= filterMinNoteConsomables
    }
    return match
  })
  sidebarProps.value = { allAdresses: allAdresses.value, resultCount: displayedAdresses.value.length }
}

// Pastille "à la Airbnb" : icône du type + début du titre. Le titre vient de l'utilisateur (et
// potentiellement d'un autre compte) — échappé avant d'être injecté dans le HTML du divIcon.
const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)

const truncateTitle = (title: string) =>
  title.length > MARKER_TITLE_MAX_LENGTH ? `${title.slice(0, MARKER_TITLE_MAX_LENGTH)}...` : title

const buildAdresseIcon = (adresse: IAdresse, isActive: boolean) => {
  const typeConfig = getAdresseTypeConfig(adresse.typeOfAdress?.[0])
  const title = adresse.title ?? ''
  return L.divIcon({
    html: `
      <div class="adr-pin${isActive ? ' adr-pin--active' : ''}" style="--pin-color: ${typeConfig.hexColor}" title="${escapeHtml(title)}">
        <span class="adr-pin__icon">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${typeConfig.icon}"></path></svg>
        </span>
        <span class="adr-pin__label">${escapeHtml(truncateTitle(title))}</span>
        ${adresse.isTopAddress ? `<span class="adr-pin__top"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${mdiStar}"></path></svg></span>` : ''}
      </div>
    `,
    // Taille nulle + ancre à l'origine : la pastille est positionnée en CSS (translate -50%/-100%)
    // pour que sa pointe tombe pile sur les coordonnées, quelle que soit la longueur du titre.
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    className: 'adr-pin-wrapper'
  })
}

const buildClusterIcon = (cluster: L.MarkerCluster) => {
  const count = cluster.getChildCount()
  const size = count < 10 ? 36 : count < 50 ? 42 : 50
  return L.divIcon({
    html: `<div class="adr-cluster" style="width:${size}px;height:${size}px">${count}</div>`,
    iconSize: [size, size],
    className: 'adr-cluster-wrapper'
  })
}

const refreshMarkerIcons = () => {
  markersById.forEach((marker, id) => {
    const adresse = displayedAdresses.value.find((a) => a.id === id)
    if (adresse) {
      marker.setIcon(buildAdresseIcon(adresse, selectedAdresse.value?.id === id))
      marker.setZIndexOffset(selectedAdresse.value?.id === id ? 1000 : 0)
    }
  })
}

const addMarkersToMap = () => {
  if (!clusterGroup) {
    return
  }

  const newMarkers: L.Marker[] = []
  displayedAdresses.value.forEach((adresse: IAdresse) => {
    if (adresse.latitude && adresse.longitude) {
      const isActive = selectedAdresse.value?.id === adresse.id
      const marker = L.marker([adresse.latitude, adresse.longitude], {
        icon: buildAdresseIcon(adresse, isActive),
        zIndexOffset: isActive ? 1000 : 0,
        riseOnHover: true
      })
      // Au clic sur le marqueur, ouvrir la sidebar
      marker.on('click', () => {
        selectedAdresse.value = adresse
      })
      markersById.set(adresse.id, marker)
      newMarkers.push(marker)
    }
  })
  clusterGroup.addLayers(newMarkers)
}

const clearMapMarkers = () => {
  clusterGroup?.clearLayers()
  markersById.clear()
}

// Cadre la carte sur l'ensemble des adresses affichées. Sur desktop, le panneau de filtres
// (.adresses-filters-overlay, 300px) recouvre le bord gauche de la carte : on le compte dans le
// padding pour qu'aucune pastille ne finisse cachée dessous.
const fitToAdresses = () => {
  if (!mapInstance.value) {
    return
  }
  const points = displayedAdresses.value
    .filter((a) => a.latitude && a.longitude)
    .map((a) => L.latLng(a.latitude, a.longitude))
  if (!points.length) {
    mapInstance.value.setView([DEFAULT_VIEW.lat, DEFAULT_VIEW.lng], DEFAULT_VIEW.zoom)
    return
  }
  mapInstance.value.fitBounds(L.latLngBounds(points), {
    paddingTopLeft: [mobile.value ? 40 : FILTERS_OVERLAY_WIDTH + 40, 60],
    paddingBottomRight: [40, 60],
    maxZoom: 15
  })
}

// Fond de carte "noir et blanc" : tuiles OSM classiques passées en niveaux de gris en CSS
// (.adresses-map--bw), inversées en thème sombre. Les fonds N&B prêts à l'emploi (CARTO Positron,
// Stadia Toner) exigent désormais une clé API — le filtre CSS évite tout compte tiers.
const applyTileLayer = () => {
  if (!mapInstance.value || tileLayer) {
    return
  }
  tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  }).addTo(mapInstance.value)
}

const initializeMap = () => {
  if (!displayedAdresses.value.length) {
    return
  }

  // Destroy old map instance
  if (mapInstance.value) {
    mapInstance.value.remove()
    mapInstance.value = null
  }

  // Initialize new map
  setTimeout(() => {
    // Zoom déplacé en haut à droite (sous recentrer/localiser) : en haut à gauche, il se retrouvait
    // sous le panneau de filtres desktop.
    mapInstance.value = L.map('map', { zoomControl: false, minZoom: 2 }).setView(
      [DEFAULT_VIEW.lat, DEFAULT_VIEW.lng],
      DEFAULT_VIEW.zoom
    )
    L.control.zoom({ position: 'topright' }).addTo(mapInstance.value)
    applyTileLayer()

    clusterGroup = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 45,
      spiderfyOnMaxZoom: true,
      iconCreateFunction: buildClusterIcon
    })
    mapInstance.value.addLayer(clusterGroup)

    addMarkersToMap()
    fitToAdresses()
  }, 100)
}

onMounted(async () => {
  // Nettoyer le paramètre page résiduel de l'ancienne pagination URL
  if (route.query.page) {
    const query = { ...route.query }
    delete query.page
    router.replace({ query })
  }

  try {
    await reloadList()
    initializeMap()
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Une erreur inconnue s'est produite"
    error.value = `Impossible de charger les adresses: ${errorMsg}`
    console.error('Erreur lors du chargement des adresses:', err)
  } finally {
    hasLoaded.value = true
    loaderStore.hide()
  }
})

bus.on(EventBusName.TRIGGER_RELOAD_ADRESSES, () => {
  reloadList()
})

// Filtres remis à zéro en quittant la page : les garder persisterait sinon indéfiniment via le
// store Pinia (partagé, pas réinitialisé par défaut entre deux navigations) — la prochaine visite,
// même beaucoup plus tard, doit repartir d'une liste non filtrée.
onUnmounted(() => {
  resetAdressesFilter()
})

watch(
  adressesFilter,
  () => {
    updateFilters()
  },
  { deep: true }
)

watch(
  displayedAdresses,
  () => {
    if (mapInstance.value) {
      clearMapMarkers()
      addMarkersToMap()
    }
  },
  { deep: true }
)

watch(selectedAdresse, () => {
  refreshMarkerIcons()
})
</script>

<style scoped lang="scss">
.adresses-map-container {
  width: 100%;
  position: relative;
}

.adresses-map {
  width: 100%;
  height: calc(100dvh - 64px);
  border: none;
  border-radius: 0;
}

.adresses-map--bw :deep(.leaflet-tile-pane) {
  filter: grayscale(1) contrast(0.92) brightness(1.04);
}

.adresses-map--dark {
  background: #1c1c1c;

  :deep(.leaflet-tile-pane) {
    filter: grayscale(1) invert(1) contrast(0.85) brightness(0.9);
  }
}

.adresses-empty-state {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 500;
  background: rgb(var(--v-theme-surface));
  border-radius: 12px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.15);
  width: min(420px, 90vw);
}

/* Copie de .help-btn-wrapper--base (HelpButton.vue) : même coin, même taille, pour que ce bouton
   occupe exactement la position "base" laissée libre par HelpButton (repassé en position
   "raised" par défaut sur cette page). */
.add-adresse-fab-wrapper {
  position: fixed !important;
  bottom: 30px;
  right: 16px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

.add-adresse-fab-ring {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

/* Même gris que .scroll-progress-ring__track dans ScrollToTopButton.vue : c'est cette couleur-là
   (piste vide, pas la couleur primary du trait de progression) qui est visible en haut de page,
   quand la progression est à 0 — demande explicite. */
.add-adresse-fab-ring__circle {
  stroke: rgba(128, 128, 128, 0.25);
}

.add-adresse-fab {
  position: absolute;
  top: 6px;
  left: 6px;
}

@media (max-width: 1023px) {
  /* `--mobile-profile-tabs-offset` (posée en inline style) : remonte ce bouton au-dessus de
     AppProfileMobileTabs.vue (barre fixe juste au-dessus du bottom nav sur les pages profil,
     toujours affichée ici puisque ADRESSES en fait partie), sinon il se retrouve caché derrière. */
  .add-adresse-fab-wrapper {
    bottom: calc(86px + var(--mobile-profile-tabs-offset, 0px));
  }
}

.adresses-filters-overlay {
  position: fixed;
  /* `left` posé en inline style (cf. template) : doit s'ancrer juste après AppProfileSidebar.vue,
     sidebar persistante affichée à gauche sur toutes les pages profil (desktop), pas au vrai bord
     de l'écran (qu'elle occupe déjà) sans quoi ce panneau se retrouve caché derrière — et rester
     synchro avec elle quand elle est réduite en mode rail. */
  top: 64px;
  bottom: 0;
  width: 300px;
  z-index: 1000;
  background: rgb(var(--v-theme-surface));
  overflow-y: auto;
  box-shadow: 2px 0 12px rgba(0, 0, 0, 0.15);
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

/* `--mobile-profile-tabs-offset` (posée en inline style) : remonte ce bouton au-dessus de
   AppProfileMobileTabs.vue (barre fixe juste au-dessus du bottom nav), sinon il se retrouve
   caché/superposé derrière — ce bouton n'existe de toute façon que sur mobile (v-if="mobile"). */
.filter-fab-mobile {
  position: fixed !important;
  bottom: calc(70px + var(--mobile-profile-tabs-offset, 0px)) !important;
  left: 16px !important;
  z-index: 1000 !important;
}

.map-controls {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 1000;
}

/* Zoom Leaflet restylé (carte blanche arrondie) et placé sous les boutons recentrer/localiser. */
:deep(.leaflet-top.leaflet-right) {
  top: 96px;
}

:deep(.leaflet-control-zoom) {
  border: none !important;
  border-radius: 12px !important;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.18) !important;

  a {
    width: 36px !important;
    height: 36px !important;
    line-height: 36px !important;
    background: rgb(var(--v-theme-surface)) !important;
    color: rgb(var(--v-theme-on-surface)) !important;
    border-bottom-color: rgba(128, 128, 128, 0.2) !important;
  }
}

@media (max-width: 1023px) {
  :deep(.leaflet-control-zoom) {
    display: none;
  }
}

/* Pastilles adresses "à la Airbnb" : HTML injecté par Leaflet (buildAdresseIcon), d'où :deep. */
:deep(.adr-pin-wrapper) {
  background: none;
  border: none;
}

:deep(.adr-pin) {
  position: absolute;
  left: 0;
  top: 0;
  transform: translate(-50%, calc(-100% - 6px));
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px 3px 3px;
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
  box-shadow:
    0 0 0 1px rgba(0, 0, 0, 0.08),
    0 2px 6px rgba(0, 0, 0, 0.22);
  cursor: pointer;
  transition:
    transform 0.15s ease,
    background 0.15s ease,
    color 0.15s ease;

  /* Pointe sous la pastille, qui tombe sur les coordonnées exactes */
  &::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: -5px;
    width: 10px;
    height: 10px;
    background: inherit;
    transform: translateX(-50%) rotate(45deg);
    box-shadow: 2px 2px 3px rgba(0, 0, 0, 0.12);
    z-index: -1;
  }

  &:hover {
    transform: translate(-50%, calc(-100% - 6px)) scale(1.08);
  }
}

:deep(.adr-pin__icon) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--pin-color);

  svg {
    width: 14px;
    height: 14px;
    fill: #fff;
  }
}

:deep(.adr-pin__top) {
  display: flex;
  margin-left: -1px;

  svg {
    width: 13px;
    height: 13px;
    fill: #f5b400;
  }
}

/* Adresse sélectionnée (fiche ouverte) : pastille inversée, comme le prix actif sur Airbnb */
:deep(.adr-pin--active) {
  background: rgb(var(--v-theme-on-surface));
  color: rgb(var(--v-theme-surface));
  transform: translate(-50%, calc(-100% - 6px)) scale(1.1);

  .adr-pin__icon {
    box-shadow: 0 0 0 2px rgb(var(--v-theme-surface));
  }
}

:deep(.adr-cluster-wrapper) {
  background: none;
  border: none;
}

:deep(.adr-cluster) {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgb(var(--v-theme-on-surface));
  color: rgb(var(--v-theme-surface));
  font-size: 13px;
  font-weight: 700;
  box-shadow:
    0 0 0 4px rgba(var(--v-theme-on-surface), 0.18),
    0 2px 8px rgba(0, 0, 0, 0.3);
  transition: transform 0.15s ease;

  &:hover {
    transform: scale(1.1);
  }
}

@media (max-width: 1023px) {
  /* L'attribution Leaflet ("Leaflet | © OpenStreetMap contributors") est ancrée en bas à droite de
     la carte, en `position: absolute` avec le même z-index (1000) que AppProfileMobileTabs.vue —
     à égalité de z-index, elle se peint par-dessus (DOM plus tardif) plutôt que dessous. On la
     remonte plutôt que de jouer sur le z-index : au-dessus du bottom nav (56px) et de
     AppProfileMobileTabs.vue quand elle est affichée (mobile, profil de quelqu'un d'autre). */
  :deep(.leaflet-bottom.leaflet-right) {
    bottom: calc(56px + var(--map-attribution-offset, 0px)) !important;
  }
}

.scroll-to-top {
  position: fixed !important;
  bottom: 30px !important;
  right: 30px !important;
  z-index: 1000 !important;
}
</style>
