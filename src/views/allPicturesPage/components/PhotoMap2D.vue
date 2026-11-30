<template>
  <div class="photo-map-2d">
    <div :id="mapContainerId" class="photo-map-2d__map"></div>
    <MapLoadingOverlay :show="!hasLoaded" label="Chargement de la carte…" />
    <PmIconBtn
      class="photo-map-2d__reset"
      variant="frost"
      size="lg"
      :icon="mdiFitToScreenOutline"
      label="Revenir à la vue de départ"
      @click="resetView"
    />
    <transition name="photo-strip">
      <PhotoPileStrip
        v-if="selectedPile"
        :items="selectedPile.map((p) => ({ key: p.dbId ?? p.id, src: getMarkerImage(p) }))"
        :can-zoom="canZoomOnPile"
        @select="(index) => openPhotoModal(selectedPile![index]!, selectedPile!)"
        @zoom="zoomOnPile"
        @close="selectedPile = null"
      />
    </transition>
    <EmptyState
      v-if="hasLoaded && !photos.length"
      class="photo-map-2d__empty-state"
      :icon="mdiMapMarkerOffOutline"
      title="Aucune photo géolocalisée pour l'instant"
      :subtitle="isOwnProfile ? 'Les photos de vos albums avec coordonnées GPS apparaîtront ici, épinglées sur la carte.' : undefined"
      :cta-text="isOwnProfile ? 'Créer un album' : undefined"
      :cta-icon="mdiPlus"
      @cta-click="openAddVoyageModal"
    />
  </div>
</template>

<script setup lang="ts">
// Planisphère 2D (Leaflet) des photos géolocalisées d'un profil : alternative légère au globe 3D
// (PhotoGlobeCesium.vue), choisie par la bascule 2D / 3D de ProfileGlobe.vue. Même principe que la
// carte de la communauté (CommunityPhotoMap.vue) : vignettes, photos proches regroupées en piles
// (leaflet.markercluster) ; un clic sur une pile zoome sur sa zone, et de près (ou si elle ne peut
// plus se séparer) ouvre le bandeau de ses photos. Photos ouvertes comme sur le globe 3D.
import EmptyState from '@/components/app/EmptyState.vue'
import MapLoadingOverlay from '@/components/app/MapLoadingOverlay.vue'
import PhotoPileStrip from '@/components/app/PhotoPileStrip.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { buildPhotoMarkerIcon } from '@/helpers/PhotoMapMarker.helper'
import type { IPhoto } from '@/interfaces/IPhoto'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { loadPhotosFromAllFolders } from '@/services/photosService'
import { usersService } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import ModalOpenPhoto from '@/views/mainPicturesPage/components/ModalOpenPhoto.vue'
import { mdiFitToScreenOutline, mdiMapMarkerOffOutline, mdiPlus } from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

const props = defineProps<{ username?: string }>()

// Cf. CommunityPhotoMap.vue.
const PILE_STRIP_MIN_ZOOM = 15
const PILE_STRIP_MAX = 50
const DEFAULT_VIEW = { lat: 30, lng: 10, zoom: 2 }
const DEFAULT_FIT_OPTIONS: L.FitBoundsOptions = { padding: [40, 40], maxZoom: 6 }
const WORLD_LAT = 85.0511

const loaderStore = useLoaderStore()
const modalStore = useModalStore()
const authStore = useAuthStore()

const isOwnProfile = computed(() => !!props.username && authStore.currentUsername === props.username)
const profileDisplayName = ref<string | undefined>()

const mapContainerId = `profile-map-${Math.random().toString(36).substring(2, 11)}`
// shallowRef + variables non réactives : pas de proxys Vue autour des objets Leaflet.
const map = shallowRef<L.Map | null>(null)
let clusterGroup: L.MarkerClusterGroup | null = null
let defaultBounds: L.LatLngBounds | null = null
const photoByMarker = new WeakMap<L.Marker, IPhoto>()

const photos = shallowRef<IPhoto[]>([])
const hasLoaded = ref(false)
const selectedPile = shallowRef<IPhoto[] | null>(null)
const currentZoom = ref(DEFAULT_VIEW.zoom)
const canZoomOnPile = computed(() => !!map.value && currentZoom.value < map.value.getMaxZoom())

const getMarkerImage = (photo: IPhoto): string => photo.thumb || photo.url || photo.full

const openAddVoyageModal = () => {
  if (!isOwnProfile.value || !props.username) return
  router.push({ name: RouteName.ADD_ALBUM, params: { username: props.username } })
}

// Même visualiseur que le globe 3D (PhotoGlobeCesium.vue) : consultation seule, propriétaire connu.
const openPhotoModal = (photo: IPhoto, list?: IPhoto[]) => {
  const items = list?.length ? list : [photo]
  const username = props.username ?? authStore.currentUsername
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: items,
      startIndex: Math.max(0, items.indexOf(photo)),
      readOnly: true,
      isOwnContent: !props.username || isOwnProfile.value,
      owner: username ? { username, displayName: profileDisplayName.value } : undefined,
      discover: true,
      placeStrip: items.length > 1
    }
  })
}

const zoomOnPile = () => {
  if (!map.value || !selectedPile.value?.length) return
  const bounds = L.latLngBounds(selectedPile.value.map((p) => L.latLng(p.latitude, p.longitude)))
  selectedPile.value = null
  map.value.fitBounds(bounds, { padding: [60, 60], maxZoom: map.value.getMaxZoom() })
}

const initMap = async () => {
  await nextTick()
  // Pas de zones grises au-dessus / au-dessous du monde (cf. CommunityPhotoMap.vue).
  const instance = L.map(mapContainerId, {
    zoomControl: false,
    minZoom: 2,
    worldCopyJump: true,
    maxBounds: L.latLngBounds([-WORLD_LAT, -1e6], [WORLD_LAT, 1e6]),
    maxBoundsViscosity: 1
  })
  const fitMinZoom = () => {
    const height = instance.getSize().y
    const minZoom = Math.max(2, Math.ceil(Math.log2(Math.max(height, 1) / 256)))
    instance.setMinZoom(minZoom)
    if (instance.getZoom() < minZoom) instance.setZoom(minZoom, { animate: false })
  }
  instance.setView([DEFAULT_VIEW.lat, DEFAULT_VIEW.lng], DEFAULT_VIEW.zoom)
  fitMinZoom()
  instance.on('resize', fitMinZoom)
  L.control.zoom({ position: 'topright' }).addTo(instance)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  }).addTo(instance)

  clusterGroup = L.markerClusterGroup({
    showCoverageOnHover: false,
    zoomToBoundsOnClick: false,
    spiderfyOnMaxZoom: false,
    maxClusterRadius: 50,
    chunkedLoading: true,
    iconCreateFunction: (cluster) => {
      const first = cluster.getAllChildMarkers()[0]
      const photo = first ? photoByMarker.get(first) : undefined
      return buildPhotoMarkerIcon(photo ? getMarkerImage(photo) : undefined, cluster.getChildCount())
    }
  })
  clusterGroup.on('clusterclick', (e: L.LeafletEvent) => {
    const cluster = (e as L.LeafletEvent & { layer: L.MarkerCluster }).layer
    const children: L.Marker[] = cluster.getAllChildMarkers()
    const bounds = cluster.getBounds()
    const samePlace = bounds.getNorthEast().equals(bounds.getSouthWest())
    const atMaxZoom = instance.getZoom() >= instance.getMaxZoom()
    const closeEnough = instance.getZoom() >= PILE_STRIP_MIN_ZOOM && children.length <= PILE_STRIP_MAX
    if (!samePlace && !atMaxZoom && !closeEnough) {
      selectedPile.value = null
      cluster.zoomToBounds({ padding: [60, 60] })
      return
    }
    selectedPile.value = children.map((m) => photoByMarker.get(m)).filter((p): p is IPhoto => !!p)
  })
  instance.addLayer(clusterGroup)

  instance.on('click', () => {
    selectedPile.value = null
  })
  instance.on('zoomend', () => {
    currentZoom.value = instance.getZoom()
  })

  map.value = instance
}

const addMarkers = () => {
  if (!clusterGroup || !map.value) return
  const markers = photos.value.map((photo) => {
    const marker = L.marker([photo.latitude, photo.longitude], { icon: buildPhotoMarkerIcon(getMarkerImage(photo)) })
    marker.on('click', () => {
      selectedPile.value = null
      openPhotoModal(photo)
    })
    photoByMarker.set(marker, photo)
    return marker
  })
  clusterGroup.addLayers(markers)

  if (photos.value.length) {
    defaultBounds = L.latLngBounds(photos.value.map((p) => L.latLng(p.latitude, p.longitude)))
    map.value.fitBounds(defaultBounds, DEFAULT_FIT_OPTIONS)
  }
}

// Revient au cadrage d'ouverture (toutes les photos, ou le monde entier s'il n'y en a pas).
const resetView = () => {
  if (!map.value) return
  selectedPile.value = null
  if (defaultBounds) map.value.flyToBounds(defaultBounds, DEFAULT_FIT_OPTIONS)
  else map.value.flyTo([DEFAULT_VIEW.lat, DEFAULT_VIEW.lng], DEFAULT_VIEW.zoom)
}

// Molette coupée tant qu'une modale est ouverte et un instant après (cf. CommunityPhotoMap.vue).
let wheelTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => !!modalStore.state.component,
  (isOpen) => {
    clearTimeout(wheelTimer)
    if (isOpen) map.value?.scrollWheelZoom.disable()
    else wheelTimer = setTimeout(() => map.value?.scrollWheelZoom.enable(), 800)
  }
)

onMounted(async () => {
  if (props.username && !isOwnProfile.value) {
    usersService
      .getByUsername(props.username)
      .then((profile) => (profileDisplayName.value = profile.displayName))
      .catch(() => {}) // le pseudo reste affiché
  }
  // Pas d'écran de chargement plein page (l'indicateur dans la carte suffit) : seulement masquer
  // celui que le routeur a pu ouvrir à l'arrivée sur la page.
  loaderStore.hide()
  try {
    await initMap()
    const allPhotos: IPhoto[] = await loadPhotosFromAllFolders(props.username)
    // Comme le globe 3D : images seulement, avec des coordonnées valides (pas 0,0).
    photos.value = allPhotos.filter((p) => p.type === 'image' && (p.latitude !== 0 || p.longitude !== 0) && p.latitude && p.longitude)
    addMarkers()
  } catch (error) {
    console.error('Erreur lors du chargement de la carte du profil:', error)
  } finally {
    hasLoaded.value = true
    loaderStore.hide()
  }
})

onBeforeUnmount(() => {
  clearTimeout(wheelTimer)
  loaderStore.hide()
  map.value?.remove()
  map.value = null
  clusterGroup = null
})
</script>

<style scoped>
/* Mêmes dimensions que le globe 3D (PhotoGlobeCesium.vue). PC : toute la hauteur, moins le bandeau
   « Globe de B » s'il est affiché (`--profile-bar-h`, AppLayoutDefault.vue). */
.photo-map-2d {
  position: relative;
  width: 100%;
  height: calc(100vh - var(--profile-bar-h, 0px));
  overflow: hidden;
}

@media (max-width: 1023px) {
  .photo-map-2d {
    /* Entre la bannière du haut (`--mobile-header-h`) et le bottom nav (56px). */
    height: calc(100dvh - 56px - var(--mobile-header-h, 0px) - var(--profile-bar-h, 0px));
  }
}

.photo-map-2d__map {
  width: 100%;
  height: 100%;
}

.photo-map-2d__map :deep(.leaflet-control-zoom) {
  border: none !important;
  border-radius: var(--pm-radius-md) !important;
  overflow: hidden;
  box-shadow: var(--pm-shadow-md) !important;
}

.photo-map-2d__map :deep(.leaflet-control-zoom a) {
  width: 36px !important;
  height: 36px !important;
  line-height: 36px !important;
  background: rgb(var(--v-theme-surface)) !important;
  color: rgb(var(--v-theme-on-surface)) !important;
}

@media (max-width: 1023px) {
  .photo-map-2d__map :deep(.leaflet-control-zoom) {
    display: none;
  }
}

/* Bouton « vue de départ » : en bas à gauche (même place que sur le globe 3D). */
.photo-map-2d__reset {
  position: absolute;
  left: 12px;
  bottom: 12px;
  z-index: 900;
}

.photo-map-2d__empty-state {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 1000;
  width: min(420px, 90vw);
  background: rgb(var(--v-theme-surface));
  border-radius: var(--pm-radius-md);
  box-shadow: var(--pm-shadow-md);
}
</style>
