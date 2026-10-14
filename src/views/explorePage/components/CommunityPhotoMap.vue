<template>
  <div class="community-map-container">
    <div :id="mapContainerId" class="community-map"></div>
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
// Carte 2D (Leaflet) des photos géolocalisées de toute la communauté (Explorer, onglet
// "communityGlobe") — remplace l'ancien globe Cesium. Même principe que le globe de profil
// (PhotoGlobeCesium.vue) : chaque photo est une vignette, les photos proches forment une "pile"
// (vignette de couverture + compteur), et un clic sur une pile ouvre le bandeau de ses photos.
// Regroupement : leaflet.markercluster, qui n'insère dans le DOM que les vignettes visibles.
// Les points ne contiennent que le strict nécessaire (coordonnées, image, propriétaire) : le
// détail complet d'une photo (titre, date, album…) est chargé au clic, par dossier.
import EmptyState from '@/components/app/EmptyState.vue'
import PhotoPileStrip from '@/components/app/PhotoPileStrip.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { feedService, type ICommunityPhotoPoint } from '@/services/feedService'
import { loadPhotosFromFolder } from '@/services/photosService'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import ModalOpenPhotoGlobe from '@/views/allPicturesPage/components/ModalOpenPhotoGlobe.vue'
import { mdiMapMarkerOffOutline } from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'

// Au-delà, un clic sur une pile zoome dessus plutôt que d'ouvrir un bandeau de centaines de photos
// (à l'échelle d'un pays, une pile peut en contenir des milliers).
const PILE_STRIP_MAX = 50
const DEFAULT_VIEW = { lat: 30, lng: 10, zoom: 2 }

const loaderStore = useLoaderStore()
const modalStore = useModalStore()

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

const escapeAttr = (value: string) => value.replace(/["&<>]/g, (c) => ({ '"': '&quot;', '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)

// Même HTML que les vignettes du globe de profil (styles partagés : photoPile.scss). Icône de
// taille nulle : la vignette est positionnée en CSS pour que sa pointe tombe sur les coordonnées.
const buildPhotoIcon = (imageUrl: string | undefined, count = 1) =>
  L.divIcon({
    html: `
      <div class="photo-marker${count > 1 ? ' photo-marker--group' : ''}">
        <span class="photo-marker__frame">
          ${imageUrl ? `<img src="${escapeAttr(imageUrl)}" alt="" decoding="async" draggable="false" />` : ''}
        </span>
        ${count > 1 ? `<span class="photo-marker__count">${count > 999 ? '999+' : count}</span>` : ''}
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    className: 'photo-marker-wrapper'
  })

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

// Photo seule : détail chargé au clic, modale sans navigation.
const openSinglePhoto = async (point: ICommunityPhotoPoint, latLng: L.LatLng) => {
  selectedPile.value = null
  const screen = map.value?.latLngToContainerPoint(latLng)
  clickLoaderPos.value = screen ? { x: screen.x, y: screen.y - 30 } : null
  try {
    const photo = findPhoto(await getPhotosOfFolder(point.folder), point)
    if (photo) modalStore.open({ component: ModalOpenPhotoGlobe, componentProps: { photo, owner: toOwner(point) } })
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
    const start = resolved.find((r) => r.point.dbId === clicked.dbId)
    if (!start) return
    modalStore.open({
      component: ModalOpenPhotoGlobe,
      componentProps: {
        photo: start.photo,
        photos: resolved.map((r) => r.photo),
        owners: resolved.map((r) => toOwner(r.point))
      }
    })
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
  const instance = L.map(mapContainerId, { zoomControl: false, minZoom: 2, worldCopyJump: true }).setView(
    [DEFAULT_VIEW.lat, DEFAULT_VIEW.lng],
    DEFAULT_VIEW.zoom
  )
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
    if (children.length > PILE_STRIP_MAX && instance.getZoom() < instance.getMaxZoom()) {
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
    map.value.fitBounds(L.latLngBounds(points.value.map((p) => L.latLng(p.latitude, p.longitude))), {
      padding: [40, 40],
      maxZoom: 6
    })
  }
}

onMounted(async () => {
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

@media (max-width: 1023px) {
  .community-map-container {
    height: calc(100dvh - 56px);
  }
}

/* Zoom Leaflet en carte blanche arrondie, même traitement que les cartes d'adresses. */
.community-map :deep(.leaflet-control-zoom) {
  border: none !important;
  border-radius: 12px !important;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.18) !important;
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

.community-map-click-loader {
  position: absolute;
  z-index: 1000;
  transform: translate(-50%, -50%);
  pointer-events: none;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.6));
}

.community-map-empty-state {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 1000;
  width: min(420px, 90vw);
  background: rgb(var(--v-theme-surface));
  border-radius: 12px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.15);
}
</style>
