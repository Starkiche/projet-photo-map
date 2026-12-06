<template>
  <div class="community-map-container">
    <div :id="mapContainerId" class="community-map"></div>
    <MapLoadingOverlay :show="!hasLoaded" label="Chargement de la carte…" />
    <!-- Titre posé par-dessus la carte (carte flottante translucide), centré en haut : la carte
         garde tout l'écran, et reste manipulable autour. -->
    <header class="community-map-title">
      <h1 class="community-map-title__heading">Photos de la communauté</h1>
      <p class="community-map-title__sub">Toutes les photos publiques &amp; géolocalisées de la communauté</p>
    </header>
    <PmIconBtn
      class="community-map-reset"
      variant="frost"
      size="lg"
      :icon="mdiFitToScreenOutline"
      label="Revenir à la vue par défaut"
      @click="resetView"
    />
    <transition name="photo-strip">
      <PhotoPileStrip
        v-if="selectedPile"
        :items="selectedPile.map((p) => ({ key: p.dbId, src: p.imageUrl ?? '' }))"
        :can-zoom="canZoomOnPile"
        :loading-key="loadingKey"
        @select="openPileAt"
        @zoom="zoomOnPile"
        @close="selectedPile = null"
      />
    </transition>
    <div v-if="clickLoaderPos" class="community-map-click-loader" :style="{ left: `${clickLoaderPos.x}px`, top: `${clickLoaderPos.y}px` }">
      <v-progress-circular indeterminate color="white" size="28" width="3" />
    </div>
    <EmptyState
      v-if="hasLoaded && !points.length"
      class="community-map-empty-state"
      :icon="mdiMapMarkerOffOutline"
      title="Aucune photo géolocalisée pour l'instant"
    />
  </div>
</template>

<script setup lang="ts">
import MapLoadingOverlay from '@/components/app/MapLoadingOverlay.vue'
// Carte 2D (Leaflet) des photos géolocalisées de toute la communauté (Explorer, onglet
// "communityGlobe") — remplace l'ancien globe Cesium. Même principe que le globe de profil
// (PhotoGlobeCesium.vue) : chaque photo est une vignette, les photos proches forment une "pile"
// (vignette de couverture + compteur). Un clic sur une pile zoome sur sa zone ; de près (ou si
// elle ne peut plus se séparer), il ouvre le bandeau de ses photos. Photos ouvertes dans le
// visualiseur « découverte » (PhotoDiscoverView.vue).
// Regroupement : leaflet.markercluster, qui n'insère dans le DOM que les vignettes visibles.
// Les points ne contiennent que le strict nécessaire (coordonnées, image, propriétaire) : le
// détail complet d'une photo (titre, date, album…) est chargé au clic, par dossier.
import EmptyState from '@/components/app/EmptyState.vue'
import PhotoPileStrip from '@/components/app/PhotoPileStrip.vue'
import { buildPhotoMarkerIcon } from '@/helpers/PhotoMapMarker.helper'
import type { IPhoto } from '@/interfaces/IPhoto'
import { feedService, type ICommunityPhotoPoint } from '@/services/feedService'
import { loadPhotosFromFolder } from '@/services/photosService'
import { useLoaderStore } from '@/stores/loaderStore'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import ModalOpenPhoto from '@/views/mainPicturesPage/components/ModalOpenPhoto.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { mdiFitToScreenOutline, mdiMapMarkerOffOutline } from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

// Clic sur une pile : zoom sur sa zone tant qu'on n'est pas assez près (échelle d'un quartier) ;
// le bandeau de ses photos ne s'ouvre qu'à partir de ce zoom, ou si la pile ne peut plus se
// séparer (toutes ses photos au même endroit, ou zoom maximal atteint).
const PILE_STRIP_MIN_ZOOM = 15
// Même à ce zoom, une pile plus grosse continue de zoomer (pas de bandeau de centaines de photos).
const PILE_STRIP_MAX = 50
const DEFAULT_VIEW = { lat: 30, lng: 10, zoom: 2 }
const DEFAULT_FIT_OPTIONS: L.FitBoundsOptions = { padding: [40, 40], maxZoom: 6 }
// Cadrage d'ouverture (toutes les photos), mémorisé pour le bouton « vue par défaut ».
let defaultBounds: L.LatLngBounds | null = null

const loaderStore = useLoaderStore()
const modalStore = useModalStore()
const authStore = useAuthStore()

const mapContainerId = `community-map-${crypto.randomUUID()}`
// shallowRef + variables non réactives : Vue ne doit pas envelopper les objets Leaflet dans des
// proxys (markercluster compare des instances par identité et casse sinon).
const map = shallowRef<L.Map | null>(null)
let clusterGroup: L.MarkerClusterGroup | null = null
const pointByMarker = new WeakMap<L.Marker, ICommunityPhotoPoint>()
// Détail des photos par dossier, chargé une seule fois par dossier.
const folderCache = new Map<string, Promise<IPhoto[]>>()

const points = shallowRef<ICommunityPhotoPoint[]>([])
const hasLoaded = ref(false)
// Pile ouverte dans le bandeau : copie figée au moment du clic (ne bouge pas avec le zoom).
const selectedPile = shallowRef<ICommunityPhotoPoint[] | null>(null)
const currentZoom = ref(DEFAULT_VIEW.zoom)
const canZoomOnPile = computed(() => !!map.value && currentZoom.value < map.value.getMaxZoom())
const loadingKey = ref<number | null>(null)
// Petit loader à l'endroit cliqué pendant le chargement d'une photo seule (pas de loader plein
// écran pour un simple clic sur la carte).
const clickLoaderPos = ref<{ x: number; y: number } | null>(null)

// Vignettes et piles : cf. helpers/PhotoMapMarker.helper.ts (partagé avec la carte d'un album).
const buildPhotoIcon = buildPhotoMarkerIcon

const getPhotosOfFolder = (folder: string) => {
  let promise = folderCache.get(folder)
  if (!promise) {
    promise = loadPhotosFromFolder(folder)
    // Un échec ne doit pas rester en cache : le clic suivant réessaiera.
    promise.catch(() => folderCache.delete(folder))
    folderCache.set(folder, promise)
  }
  return promise
}

const findPhoto = (folderPhotos: IPhoto[], point: ICommunityPhotoPoint) =>
  folderPhotos.find((p) => p.dbId === point.dbId) ?? folderPhotos.find((p) => p.id === point.id)

const toOwner = (point: ICommunityPhotoPoint) => ({
  username: point.ownerUsername,
  displayName: point.ownerDisplayName,
  avatarUrl: point.ownerAvatarUrl
})

// Visualiseur « découverte » (PhotoDiscoverView.vue, via ModalOpenPhoto) : le même que pour le fil
// et la recherche par thème. Une pile ouverte y passe toutes ses photos (précédent / suivant et
// bande « N photos ici » sous la photo).
const openViewer = (resolved: { point: ICommunityPhotoPoint; photo: IPhoto }[], startIndex: number) => {
  // Par identifiant, pas par objet : le store des modales rend les photos réactives (proxys), et
  // une recherche par identité d'objet ne les retrouvait plus (propriétaire absent du bandeau).
  const keyOf = (photo: { dbId?: number; id: number }, folder?: string) => (photo.dbId ? `db:${photo.dbId}` : `${folder}:${photo.id}`)
  const ownerByKey = new Map(resolved.map((r) => [keyOf(r.photo, r.point.folder), toOwner(r.point)]))
  const ownerOf = (photo: IPhoto) => ownerByKey.get(keyOf(photo, photo.albumFolder ?? photo.publicId?.split('/')[2]))
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: resolved.map((r) => r.photo),
      startIndex,
      readOnly: true,
      // Ses propres photos : pas de « Signaler » (le serveur le refuse).
      isOwnPhoto: (photo: IPhoto) => !!authStore.currentUsername && ownerOf(photo)?.username === authStore.currentUsername,
      ownerOf,
      discover: true,
      placeStrip: resolved.length > 1
    }
  })
}

// Photo seule : détail chargé au clic, modale sans navigation.
const openSinglePhoto = async (point: ICommunityPhotoPoint, latLng: L.LatLng) => {
  selectedPile.value = null
  const screen = map.value?.latLngToContainerPoint(latLng)
  clickLoaderPos.value = screen ? { x: screen.x, y: screen.y - 30 } : null
  try {
    const photo = findPhoto(await getPhotosOfFolder(point.folder), point)
    if (photo) openViewer([{ point, photo }], 0)
  } catch (error) {
    console.error('Erreur lors du chargement de la photo:', error)
  } finally {
    clickLoaderPos.value = null
  }
}

// Photo du bandeau : charge le détail de toutes les photos de la pile (une requête par dossier
// distinct, en parallèle) pour pouvoir naviguer de l'une à l'autre dans la modale.
const openPileAt = async (index: number) => {
  const pile = selectedPile.value
  const clicked = pile?.[index]
  if (!pile || !clicked || loadingKey.value !== null) return
  loadingKey.value = clicked.dbId
  try {
    const folders = [...new Set(pile.map((p) => p.folder))]
    const byFolder = new Map(await Promise.all(folders.map(async (f) => [f, await getPhotosOfFolder(f)] as const)))
    const resolved = pile
      .map((point) => ({ point, photo: findPhoto(byFolder.get(point.folder) ?? [], point) }))
      .filter((r): r is { point: ICommunityPhotoPoint; photo: IPhoto } => !!r.photo)
    const startIndex = resolved.findIndex((r) => r.point.dbId === clicked.dbId)
    if (startIndex === -1) return
    openViewer(resolved, startIndex)
  } catch (error) {
    console.error('Erreur lors du chargement des photos de la pile:', error)
  } finally {
    loadingKey.value = null
  }
}

const zoomOnPile = () => {
  if (!map.value || !selectedPile.value?.length) return
  const bounds = L.latLngBounds(selectedPile.value.map((p) => L.latLng(p.latitude, p.longitude)))
  selectedPile.value = null
  map.value.fitBounds(bounds, { padding: [60, 60], maxZoom: map.value.getMaxZoom() })
}

const initMap = async () => {
  await nextTick()
  // Pas de zones grises au-dessus / au-dessous du monde : déplacement bloqué aux pôles (limite de la
  // projection, ±85,05°) mais libre en longitude (tour du monde), et zoom arrière limité pour que le
  // monde remplisse toujours la hauteur de la carte (recalculé au redimensionnement).
  const WORLD_LAT = 85.0511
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
    // Pile = vignette de la première photo + nombre de photos.
    iconCreateFunction: (cluster) => {
      const first = cluster.getAllChildMarkers()[0]
      return buildPhotoIcon(first ? pointByMarker.get(first)?.imageUrl : undefined, cluster.getChildCount())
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
    selectedPile.value = children
      .map((m: L.Marker) => pointByMarker.get(m))
      .filter((p: ICommunityPhotoPoint | undefined): p is ICommunityPhotoPoint => !!p)
  })
  instance.addLayer(clusterGroup)

  // Clic sur la carte elle-même (hors vignette) : ferme le bandeau.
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
  const markers = points.value.map((point) => {
    const marker = L.marker([point.latitude, point.longitude], { icon: buildPhotoIcon(point.imageUrl) })
    marker.on('click', (e: L.LeafletMouseEvent) => openSinglePhoto(point, e.latlng))
    pointByMarker.set(marker, point)
    return marker
  })
  clusterGroup.addLayers(markers)

  if (points.value.length) {
    defaultBounds = L.latLngBounds(points.value.map((p) => L.latLng(p.latitude, p.longitude)))
    map.value.fitBounds(defaultBounds, DEFAULT_FIT_OPTIONS)
  }
}

// Molette : le zoom de la carte est coupé tant qu'une modale est ouverte, et un instant après sa
// fermeture — l'inertie de la molette / du pad (scroll fait sur la photo) arrive sur la carte une
// fois la modale partie et déclenchait un zoom à retardement.
let wheelTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => !!modalStore.state.component,
  (isOpen) => {
    clearTimeout(wheelTimer)
    if (isOpen) map.value?.scrollWheelZoom.disable()
    else wheelTimer = setTimeout(() => map.value?.scrollWheelZoom.enable(), 800)
  }
)

// Revient à la vue d'ouverture (cadrage sur toutes les photos, ou monde entier s'il n'y en a pas).
const resetView = () => {
  if (!map.value) return
  selectedPile.value = null
  // Durée fixe et courte : par défaut Leaflet la calcule selon la distance (plusieurs secondes).
  const flyOptions = { duration: 0.8 }
  if (defaultBounds) map.value.flyToBounds(defaultBounds, { ...DEFAULT_FIT_OPTIONS, ...flyOptions })
  else map.value.flyTo([DEFAULT_VIEW.lat, DEFAULT_VIEW.lng], DEFAULT_VIEW.zoom, flyOptions)
}

onMounted(async () => {
  // Bloque le défilement et le rebond de la page entière tant que la carte est affichée (cf. style).
  document.documentElement.classList.add('community-map-lock')
  loaderStore.show()
  try {
    await initMap()
    points.value = await feedService.getCommunityPhotoPoints()
    addMarkers()
  } catch (error) {
    console.error('Erreur lors du chargement de la carte de la communauté:', error)
  } finally {
    hasLoaded.value = true
    loaderStore.hide()
  }
})

onBeforeUnmount(() => {
  clearTimeout(wheelTimer)
  document.documentElement.classList.remove('community-map-lock')
  loaderStore.hide()
  map.value?.remove()
  map.value = null
  clusterGroup = null
})
</script>

<style scoped>
.community-map-container {
  position: relative;
  width: 100%;
  height: 100%;
}

.community-map {
  width: 100%;
  height: 100%;
}

/* Mobile : carte fixée exactement entre le haut de l'écran et le bottom nav (56px). Avec une
   hauteur calculée (100dvh - 56px) dans #main (calé, lui, sur 100vh), les deux ne coïncidaient pas
   sur mobile (barre d'adresse) : la page entière pouvait défiler au-dessus et au-dessous de la
   carte. Le défilement / rebond de la page est en plus bloqué tant que la carte est affichée
   (classe `community-map-lock` sur <html>, cf. script). En haut : sous la bannière du haut
   (`--mobile-header-h`, AppLayoutDefault.vue). */
@media (max-width: 1023px) {
  .community-map-container {
    position: fixed;
    top: var(--mobile-header-h, 0px);
    left: 0;
    right: 0;
    bottom: 56px;
    height: auto;
  }
}

/* Zoom Leaflet en carte blanche arrondie, même traitement que les cartes d'adresses. */
.community-map :deep(.leaflet-control-zoom) {
  border: none !important;
  border-radius: var(--pm-radius-md) !important;
  overflow: hidden;
  box-shadow: var(--pm-shadow-md) !important;
}

.community-map :deep(.leaflet-control-zoom a) {
  width: 36px !important;
  height: 36px !important;
  line-height: 36px !important;
  background: rgb(var(--v-theme-surface)) !important;
  color: rgb(var(--v-theme-on-surface)) !important;
}

@media (max-width: 1023px) {
  .community-map :deep(.leaflet-control-zoom) {
    display: none;
  }
}

.community-map-title {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 900;
  width: max-content;
  max-width: min(460px, calc(100% - 140px));
  text-align: center;
  padding: 10px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-surface), var(--pm-alpha-90));
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: var(--pm-shadow-md);
  color: rgb(var(--v-theme-on-surface));
  pointer-events: none;
}

.community-map-title__heading {
  margin: 0;
  font-size: var(--pm-text-lg);
  font-weight: 800;
  line-height: 1.2;
}

.community-map-title__sub {
  margin: 2px 0 0;
  font-size: var(--pm-text-xs);
  line-height: 1.35;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* Mobile : toujours centré (pas de zoom à éviter), sous la bannière du haut. */
@media (max-width: 1023px) {
  .community-map-title {
    top: 10px;
    max-width: calc(100% - 32px);
  }
}

/* Bouton « vue par défaut » : en bas à gauche de la carte (PC et mobile). */
.community-map-reset {
  position: absolute;
  left: 12px;
  bottom: 12px;
  z-index: 900;
}

.community-map-click-loader {
  position: absolute;
  z-index: 1000;
  transform: translate(-50%, -50%);
  pointer-events: none;
  filter: drop-shadow(0 1px 3px rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)));
}

.community-map-empty-state {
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

<style>
/* Posée sur <html> par CommunityPhotoMap.vue tant que la carte est affichée : pas de défilement ni
   d'effet de rebond de la page autour de la carte (c'est la carte qui se déplace au glissé). */
html.community-map-lock,
html.community-map-lock body {
  overflow: hidden;
  overscroll-behavior: none;
}
</style>
