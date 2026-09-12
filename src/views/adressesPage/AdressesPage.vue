<template>
  <v-alert v-if="error" type="error" class="ma-4" closable>
    <strong>Erreur</strong><br />
    <small>{{ error }}</small>
  </v-alert>

  <template v-if="!error">
    <!-- Carte plein écran -->
    <div class="adresses-map-container" :style="{ '--map-attribution-offset': `${mapAttributionOffset}px` }">
      <div id="map" class="adresses-map"></div>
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
      <AdresseCardSidebar :adresse="selectedAdresse" hide-map :is-own-profile="isOwnProfile" @close="selectedAdresse = null" />
      <v-btn
        v-if="mapInstance"
        :icon="mdiCrosshairsGps"
        size="small"
        variant="text"
        @click="resetView"
        class="reset-btn"
        title="Recentrer la carte"
      />
      <v-btn
        v-if="mapInstance"
        :icon="mdiMapMarker"
        size="small"
        variant="text"
        @click="locateUser"
        class="locate-btn"
        title="Centrer sur ma position"
      />
    </div>

    <!-- Filtres overlay (desktop uniquement) -->
    <div
      v-if="!mobile"
      class="adresses-filters-overlay"
      :style="{ left: `${profileSidebarCollapsed ? PROFILE_SIDEBAR_RAIL_WIDTH : PROFILE_SIDEBAR_WIDTH}px` }"
    >
      <AdressesSideFilter :all-adresses="allAdresses" />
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
import { mdiCrosshairsGps, mdiMapMarker, mdiMapMarkerOffOutline, mdiPlus, mdiTune } from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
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
const { getAdressesList } = useGetAdressesList()
const route = useRoute()
const router = useRouter()

const isOwnProfile = computed(() => authStore.currentUsername === username)

const displayedAdresses = ref<IAdresse[]>([])
const allAdresses = ref<IAdresse[]>([])
const selectedAdresse = ref<IAdresse | null>(null)
const initialView = ref<{ lat: number; lng: number; zoom: number } | null>(null)
const mapInstance = ref<L.Map | null>(null)
const markers = ref<L.Marker[]>([])
const userMarker = ref<L.Marker | null>(null)
const userPosition = ref<{ lat: number; lng: number } | null>(null)
const error = ref<string | null>(null)
const hasLoaded = ref(false)

const openAddAdresseModal = () => {
  if (!isOwnProfile.value) return
  modalStore.open({ component: ModalAddAdresse })
}

const resetView = () => {
  if (mapInstance.value && initialView.value) {
    mapInstance.value.setView([initialView.value.lat, initialView.value.lng], initialView.value.zoom)
  }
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

  userMarker.value = L.marker([latitude, longitude], { icon: userIcon }).addTo(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mapInstance.value as any
  )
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
      userPosition.value = { lat: latitude, lng: longitude }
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
  sidebarProps.value = { allAdresses: allAdresses.value }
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
}

const addMarkersToMap = () => {
  if (!mapInstance.value) {
    return
  }

  displayedAdresses.value.forEach((adresse: IAdresse) => {
    if (adresse.latitude && adresse.longitude && mapInstance.value) {
      const typeConfig = getAdresseTypeConfig(adresse?.typeOfAdress[0])

      // Créer une icône personnalisée avec SVG de mdi
      const customIcon = L.divIcon({
        html: `
          <div style="display: flex; align-items: center; justify-content: center; width: 32px; height: 32px;">
            <svg class="leaflet-marker-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
              style="width: 32px; height: 32px; fill: ${typeConfig.hexColor}; filter: drop-shadow(0 1px 3px rgba(0,0,0,0.3));">
              <path d="${typeConfig.icon}"></path>
            </svg>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32],
        className: 'leaflet-custom-icon'
      })

      // Créer le marqueur
      const marker = L.marker([adresse.latitude, adresse.longitude], { icon: customIcon }).addTo(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        mapInstance.value as any
      )
      markers.value.push(marker)

      // Ajouter un popup avec les infos de l'adresse
      const popupContent = `
        <div style="text-align: center;">
          <strong>${adresse.title}</strong><br>
          <small>${adresse.typeOfAdress.join(', ')}</small>
        </div>
      `
      marker.bindPopup(popupContent)

      // Afficher le popup au hover
      marker.on('mouseover', () => {
        marker.openPopup()
      })
      marker.on('mouseout', () => {
        marker.closePopup()
      })

      // Au clic sur le marqueur, ouvrir la sidebar
      marker.on('click', () => {
        selectedAdresse.value = adresse
      })
    }
  })
}

const clearMapMarkers = () => {
  markers.value.forEach((marker) => {
    marker.remove()
  })
  markers.value = []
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
    const defaultLat = 46.2276
    const defaultLng = 2.2137
    const defaultZoom = 6
    mapInstance.value = L.map('map').setView([defaultLat, defaultLng], defaultZoom) // Centré sur la France, zoom 6
    initialView.value = { lat: defaultLat, lng: defaultLng, zoom: defaultZoom }

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }).addTo(mapInstance.value as any)

    // Ajouter les marqueurs
    addMarkersToMap()

    // Faire disparaître les marqueurs lors du zoom/dézoom
    mapInstance.value.on('zoomstart', () => {
      clearMapMarkers()
      if (userMarker.value) {
        userMarker.value.remove()
      }
    })

    // Recréer les marqueurs après le zoom/dézoom
    mapInstance.value.on('zoomend', () => {
      addMarkersToMap()
      if (userPosition.value) {
        createUserMarker(userPosition.value.lat, userPosition.value.lng)
      }
    })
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
      if (displayedAdresses.value.length) {
        // Délai pour laisser le temps à Leaflet de se rafraîchir
        setTimeout(() => {
          addMarkersToMap()
          mapInstance.value?.invalidateSize()
        }, 50)
      }
    }
  },
  { deep: true }
)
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
  width: 280px;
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

.reset-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1000;
}

.locate-btn {
  position: absolute;
  top: 8px;
  right: 48px;
  z-index: 1000;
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
