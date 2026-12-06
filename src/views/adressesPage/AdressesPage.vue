<template>
  <v-alert v-if="error" type="error" class="ma-4" closable>
    <strong>Erreur</strong><br />
    <small>{{ error }}</small>
  </v-alert>

  <template v-if="!error">
    <!-- Carte plein écran -->
    <div class="adresses-map-container">
      <div id="map" class="adresses-map adr-map adr-map--bw" :class="{ 'adr-map--dark': isDarkMode }"></div>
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
      <!-- Bouton communauté affiché même sans carte (aucune adresse) : c'est justement là qu'on
           a envie d'aller voir celles des autres. -->
      <div v-if="mapInstance || authStore.isAuthenticated" class="map-controls d-flex flex-column align-end ga-2">
        <PmIconBtn
          v-if="authStore.isAuthenticated"
          :icon="mdiAccountMultiple"
          label="Carnets des membres"
          variant="solid"
          size="lg"
          @click="isCommunityPanelOpen = true"
        />
        <template v-if="mapInstance">
          <PmIconBtn :icon="mdiCrosshairsGps" label="Recentrer sur mes adresses" variant="frost" @click="resetView" />
          <PmIconBtn :icon="mdiMapMarker" label="Centrer sur ma position" variant="frost" @click="locateUser" />
        </template>
      </div>
    </div>

    <AdressesCommunityPanel v-model:open="isCommunityPanelOpen" :username="username" :is-own-profile="isOwnProfile" />

    <!-- Filtres (PC) : repliés par défaut, ouverts par le bouton en haut à gauche de la carte (pastille =
         nombre de filtres actifs). Masqués plutôt que démontés : le panneau garde son état. -->
    <template v-if="!mobile">
      <div v-if="!isFiltersOpen" class="filters-open-btn" :style="{ left: `${filtersLeft + 12}px` }">
        <v-badge :model-value="activeFiltersCount > 0" :content="activeFiltersCount" color="error" floating>
          <PmIconBtn :icon="mdiTune" label="Afficher les filtres" variant="solid" size="lg" @click="isFiltersOpen = true" />
        </v-badge>
      </div>
      <Transition name="filters-slide">
        <div v-show="isFiltersOpen" class="adresses-filters-overlay" :style="{ left: `${filtersLeft}px` }">
          <AdressesSideFilter
            :all-adresses="allAdresses"
            :result-count="displayedAdresses.length"
            closable
            @close="isFiltersOpen = false"
          />
        </div>
      </Transition>
    </template>

    <!-- Filtres (mobile uniquement) : bouton rond au même gabarit que le bouton "+" / ScrollToTopButton
         (anneau gris + bouton primary élevé), en bas à gauche, à la même hauteur que celui de droite. -->
    <div v-if="mobile && mapInstance" class="filter-fab-wrapper">
      <PmIconBtn :icon="mdiTune" label="Filtres" size="xl" variant="solid" class="add-adresse-fab"
       
       
       
       
       
        @click="toggle_sidebar = true" />
    </div>

    <!-- Bouton "Ajouter une adresse" : même gabarit que ScrollToTopButton.vue (anneau + bouton
         circulaire élevé, couleur primary), en position basse. -->
    <div
      v-if="isOwnProfile"
      class="add-adresse-fab-wrapper"
    >
      <PmIconBtn :icon="mdiPlus" label="Ajouter une adresse" size="xl" variant="solid" class="add-adresse-fab"
       
       
       
       
        @click="openAddAdresseModal" />
    </div>
  </template>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { useGetAdressesList } from '@/composables/adresses/useGetAdressesList'
import {
  PROFILE_SIDEBAR_RAIL_WIDTH,
  PROFILE_SIDEBAR_WIDTH,
  useProfileSidebarCollapsed
} from '@/composables/utils/useProfileSidebarCollapsed'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import EmptyState from '@/components/app/EmptyState.vue'
import { useAuthStore } from '@/stores/authStore'
import { useFilterAdressesStore } from '@/stores/filterAdressesStore'
import { useGlobalStore } from '@/stores/globalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import { useThemeStore } from '@/stores/themeStore'
import { buildAdresseClusterIcon, buildAdresseIcon } from '@/helpers/AdresseMapPin.helper'
import { mdiAccountMultiple, mdiCrosshairsGps, mdiMapMarker, mdiMapMarkerOffOutline, mdiPlus, mdiTune } from '@mdi/js'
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
import AdressesCommunityPanel from './components/AdressesCommunityPanel.vue'
import ModalAddAdresse from './components/ModalAddAdresse.vue'
import type { IAdresse } from './interfaces/IAdresse'
import type { IPointsForts } from './interfaces/IPointsForts'
import type { IAdresseType } from './interfaces/IAdresseType'

const { username } = defineProps<{ username: string }>()

const DEFAULT_VIEW = { lat: 46.2276, lng: 2.2137, zoom: 6 } // Centré sur la France
const FILTERS_OVERLAY_WIDTH = 300

const { mobile } = useDisplay()
const profileSidebarCollapsed = useProfileSidebarCollapsed()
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
const isCommunityPanelOpen = ref(false)
// Panneau de filtres PC : replié à chaque arrivée sur la page.
const isFiltersOpen = ref(false)
// Bord gauche de la carte sur PC : juste après la sidebar de profil (large ou réduite en rail).
const filtersLeft = computed(() => (profileSidebarCollapsed.value ? PROFILE_SIDEBAR_RAIL_WIDTH : PROFILE_SIDEBAR_WIDTH))
const activeFiltersCount = computed(() => {
  const f = adressesFilter.value
  if (!f) return 0
  return (
    f.typeOfAdress.length +
    f.pointsForts.length +
    (f.title ? 1 : 0) +
    (f.minNoteLieu !== undefined ? 1 : 0) +
    (f.minNoteConsomables !== undefined ? 1 : 0)
  )
})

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
          style="width: 32px; height: 32px; fill: rgb(var(--v-theme-pmRed)); filter: drop-shadow(0 1px 3px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));">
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
  // La fiche ouverte gardait l'ancienne copie de l'adresse : après une modification (type, notes,
  // photos…), elle restait sur les anciennes valeurs tant qu'on ne la rouvrait pas.
  if (selectedAdresse.value) {
    selectedAdresse.value = adressesData.find((a) => a.id === selectedAdresse.value!.id) ?? null
  }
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

// Pastilles "à la Airbnb" et bulles de regroupement : cf. helpers/AdresseMapPin.helper.ts (partagé
// avec AddressesMap.vue, carte d'une liste d'adresses).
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
    paddingTopLeft: [mobile.value || !isFiltersOpen.value ? 40 : FILTERS_OVERLAY_WIDTH + 40, 60],
    paddingBottomRight: [40, 60],
    maxZoom: 15
  })
}

// Fond de carte "noir et blanc" : tuiles OSM classiques passées en niveaux de gris en CSS
// (.adr-map--bw, cf. adresseMapPins.scss), inversées en thème sombre.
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
    // Pas de zones grises au-dessus / au-dessous du monde (comme PhotoMap2D.vue) : bord nord / sud
    // « dur » (limite de la projection, ±85,05°), libre d'est en ouest, et zoom arrière limité pour
    // que le monde remplisse toujours la hauteur de la carte (recalculé au redimensionnement).
    const WORLD_LAT = 85.0511
    const instance = L.map('map', {
      zoomControl: false,
      minZoom: 2,
      worldCopyJump: true,
      maxBounds: L.latLngBounds([-WORLD_LAT, -1e6], [WORLD_LAT, 1e6]),
      maxBoundsViscosity: 1
    })
    const fitMinZoom = () => {
      const minZoom = Math.max(2, Math.ceil(Math.log2(Math.max(instance.getSize().y, 1) / 256)))
      instance.setMinZoom(minZoom)
      if (instance.getZoom() < minZoom) instance.setZoom(minZoom, { animate: false })
    }
    instance.setView([DEFAULT_VIEW.lat, DEFAULT_VIEW.lng], DEFAULT_VIEW.zoom)
    fitMinZoom()
    instance.on('resize', fitMinZoom)
    mapInstance.value = instance
    L.control.zoom({ position: 'topright' }).addTo(mapInstance.value)
    applyTileLayer()

    clusterGroup = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 45,
      spiderfyOnMaxZoom: true,
      iconCreateFunction: buildAdresseClusterIcon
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

// Écouteur retiré en quittant la page.
const onReloadAdresses = () => void reloadList()
bus.on(EventBusName.TRIGGER_RELOAD_ADRESSES, onReloadAdresses)

// Filtres remis à zéro en quittant la page : les garder persisterait sinon indéfiniment via le
// store Pinia (partagé, pas réinitialisé par défaut entre deux navigations) — la prochaine visite,
// même beaucoup plus tard, doit repartir d'une liste non filtrée.
onUnmounted(() => {
  bus.off(EventBusName.TRIGGER_RELOAD_ADRESSES, onReloadAdresses)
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

/* Plein écran, moins le bandeau « Adresses de B » s'il est affiché (`--profile-bar-h`, AppLayoutDefault.vue). */
.adresses-map {
  width: 100%;
  height: calc(100dvh - var(--profile-bar-h, 0px));
  border: none;
  border-radius: 0;
}

.adresses-empty-state {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 500;
  background: rgb(var(--v-theme-surface));
  border-radius: var(--pm-radius-md);
  box-shadow: var(--pm-shadow-md);
  width: min(420px, 90vw);
}

/* 1er étage des boutons flottants (pas de ScrollToTopButton sur cette page) : juste au-dessus des
   barres fixes du bas (`--fab-bottom`, calculé par AppLayoutDefault.vue). */
.add-adresse-fab-wrapper {
  position: fixed !important;
  bottom: var(--fab-bottom, 24px);
  right: 16px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

.add-adresse-fab {
  position: absolute;
  top: 2px;
  left: 2px;
}

.adresses-filters-overlay {
  position: fixed;
  /* `left` posé en inline style (cf. template) : bord gauche sur ses propres adresses (pas de sidebar
     sur PC, Adresses n'a pas de sous-menu) ; sinon juste après AppProfileSidebar.vue,
     sidebar persistante affichée à gauche sur toutes les pages profil (desktop), pas au vrai bord
     de l'écran (qu'elle occupe déjà) sans quoi ce panneau se retrouve caché derrière — et rester
     synchro avec elle quand elle est réduite en mode rail. En haut : sous le bandeau « Adresses de B ». */
  top: var(--profile-bar-h, 0px);
  bottom: 0;
  width: 300px;
  z-index: 1000;
  background: rgb(var(--v-theme-surface));
  /* Le panneau (AdressesSideFilter.vue) fait défiler son contenu lui-même, entre bandeau et « Fermer ». */
  overflow: hidden;
  box-shadow: var(--pm-shadow-md);
}

/* Bouton d'ouverture des filtres (PC), en haut à gauche de la carte ; `left` en inline style. */
.filters-open-btn {
  position: fixed;
  top: calc(var(--profile-bar-h, 0px) + 12px);
  z-index: 1000;
}

.filters-slide-enter-active,
.filters-slide-leave-active {
  transition: transform 0.25s ease, opacity 0.25s ease;
}

.filters-slide-enter-from,
.filters-slide-leave-to {
  transform: translateX(-24px);
  opacity: 0;
}

/* Bouton "Filtres" (mobile) : miroir à gauche du bouton "+" (même `--fab-bottom`, même gabarit). */
.filter-fab-wrapper {
  position: fixed !important;
  bottom: var(--fab-bottom, 24px);
  left: 16px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

.map-controls {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 1000;
}

/* Zoom Leaflet (restylé dans adresseMapPins.scss) placé sous les boutons recentrer/localiser. */
/* Bouton communauté (44 px) + 2 boutons de 36 px + 2 écarts de 8 px, sous le haut à 12 px. */
:deep(.leaflet-top.leaflet-right) {
  top: 148px;
}

@media (max-width: 1023px) {
  :deep(.leaflet-control-zoom) {
    display: none;
  }
}

@media (max-width: 1023px) {
  /* Mobile : la carte s'arrête exactement au-dessus du bottom nav (56px). Avec la hauteur desktop
     (100dvh − 64px, barre du haut), il restait une bande vide de 8px au-dessus du bottom nav, et
     l'attribution Leaflet devait être remontée de 56px pour rester visible — elle se retrouvait
     alors à hauteur du bouton "+". Elle reste maintenant à sa place naturelle, en bas de la carte.
     En haut : moins la bannière du haut (`--mobile-header-h`, AppLayoutDefault.vue). */
  .adresses-map {
    height: calc(100dvh - 56px - var(--mobile-header-h, 0px) - var(--profile-bar-h, 0px));
  }
}

.scroll-to-top {
  position: fixed !important;
  bottom: 30px !important;
  right: 30px !important;
  z-index: 1000 !important;
}
</style>
