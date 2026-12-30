<template>
  <div class="photo-map-container">
    <div :id="mapContainerId" :style="`height: ${props.height}px; width: 100%`"></div>
    <PmIconBtn :icon="mdiCrosshairsGps" label="Recentrer la carte" v-if="map"
     
     
     
      @click="resetView"
      class="reset-btn" />
    <!-- Mode vignettes : bandeau des photos d'une pile (même principe que la carte de la
         communauté). -->
    <transition name="photo-strip">
      <PhotoPileStrip
        v-if="props.thumbnails && selectedPile"
        :items="selectedPile.map((p) => ({ key: p.dbId ?? p.id, src: photoImage(p) }))"
        :can-zoom="canZoomOnPile"
        @select="(index) => openPhoto(selectedPile![index]!, selectedPile!)"
        @zoom="zoomOnPile"
        @close="selectedPile = null"
      />
    </transition>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import PhotoPileStrip from '@/components/app/PhotoPileStrip.vue'
import { buildPhotoMarkerIcon } from '@/helpers/PhotoMapMarker.helper'
import type { IPhoto } from '@/interfaces/IPhoto'
import { mdiCrosshairsGps, mdiMapMarker } from '@mdi/js'
import L from 'leaflet'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, toRef, watch } from 'vue'
import { useDisplay } from 'vuetify'

interface IProps {
  photos?: IPhoto[]
  disablePopup?: boolean
  height?: number
  // Mode vignettes (carte d'un album) : chaque photo est une vignette, les photos proches forment
  // une pile (vignette de couverture + compteur) — même principe que la carte de la communauté
  // (CommunityPhotoMap.vue). Sans ce mode : simple repère bleu (+ popup).
  thumbnails?: boolean
  // Mode vignettes : appelé au clic sur une vignette ou sur une photo du bandeau d'une pile ; dans
  // `pile` = les photos de la pile (ou la vignette seule), seules à parcourir ensuite dans le visualiseur.
  onPhotoClick?: (photo: IPhoto, pile?: IPhoto[]) => void
  // Déplacement à un doigt sur mobile (carte plein écran) ; sinon 2 doigts.
  oneFingerDrag?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  folder: '',
  height: 350
})

const { mobile } = useDisplay()
const photos = toRef(props, 'photos')
// shallowRef : Vue ne doit pas envelopper la carte Leaflet dans un proxy (markercluster compare des
// instances par identité et casse sinon, cf. AdressesPage.vue).
const map = shallowRef<L.Map | null>(null)
const photosOnMap = ref<IPhoto[]>([])
// Doit être unique par INSTANCE de composant, pas dérivé des données affichées (ex: id de la
// première photo) : deux montages successifs de la même photo/du même album (ex: rouvrir la même
// notif plusieurs fois de suite) réutiliseraient sinon le même id de conteneur DOM. Si le montage
// précédent n'a pas fini son démontage (retire son instance Leaflet) avant que le nouveau essaie
// de s'initialiser sur un id identique, Leaflet lève "Map container is already initialized."
const mapContainerId = ref<string>(`photo-map-${crypto.randomUUID()}`)
const initialView = ref<{ lat: number; lng: number; zoom: number } | null>(null)

let touchStartHandler: ((e: TouchEvent) => void) | null = null
let touchEndHandler: ((e: TouchEvent) => void) | null = null

// ---- Mode vignettes ----
// Au-delà, un clic sur une pile zoome dessus plutôt que d'ouvrir le bandeau.
const PILE_STRIP_MAX = 50
const photoByMarker = new WeakMap<L.Marker, IPhoto>()
const selectedPile = shallowRef<IPhoto[] | null>(null)
const currentZoom = ref(0)
const canZoomOnPile = computed(() => !!map.value && currentZoom.value < map.value.getMaxZoom())
const photoImage = (photo: IPhoto) => photo.gridThumb || photo.thumb || photo.url || photo.full

const openPhoto = (photo: IPhoto, pile?: IPhoto[]) => {
  props.onPhotoClick?.(photo, pile)
}

const zoomOnPile = () => {
  if (!map.value || !selectedPile.value?.length) return
  const bounds = L.latLngBounds(selectedPile.value.map((p) => L.latLng(p.latitude, p.longitude)))
  selectedPile.value = null
  map.value.fitBounds(bounds, { padding: [40, 40], maxZoom: map.value.getMaxZoom() })
}

const addThumbnailMarkers = (instance: L.Map, validPhotos: IPhoto[]) => {
  const clusterGroup = L.markerClusterGroup({
    showCoverageOnHover: false,
    zoomToBoundsOnClick: false,
    spiderfyOnMaxZoom: false,
    maxClusterRadius: 50,
    // Pile = vignette de la première photo + nombre de photos.
    iconCreateFunction: (cluster) => {
      const first = cluster.getAllChildMarkers()[0]
      const firstPhoto = first ? photoByMarker.get(first) : undefined
      return buildPhotoMarkerIcon(firstPhoto ? photoImage(firstPhoto) : undefined, cluster.getChildCount())
    }
  })
  clusterGroup.on('clusterclick', (e: L.LeafletEvent) => {
    const cluster = (e as L.LeafletEvent & { layer: L.MarkerCluster }).layer
    const children: L.Marker[] = cluster.getAllChildMarkers()
    if (children.length > PILE_STRIP_MAX && instance.getZoom() < instance.getMaxZoom()) {
      selectedPile.value = null
      cluster.zoomToBounds({ padding: [40, 40] })
      return
    }
    selectedPile.value = children
      .map((m: L.Marker) => photoByMarker.get(m))
      .filter((p: IPhoto | undefined): p is IPhoto => !!p)
  })
  clusterGroup.addLayers(
    validPhotos.map((photo) => {
      const marker = L.marker([photo.latitude, photo.longitude], { icon: buildPhotoMarkerIcon(photoImage(photo)) })
      marker.on('click', () => {
        selectedPile.value = null
        openPhoto(photo, [photo])
      })
      photoByMarker.set(marker, photo)
      return marker
    })
  )
  instance.addLayer(clusterGroup)

  // Clic sur la carte (hors vignette) : ferme le bandeau ; zoom suivi pour la loupe du bandeau.
  instance.on('click', () => (selectedPile.value = null))
  instance.on('zoomend', () => (currentZoom.value = instance.getZoom()))

  // Cadrage sur toutes les photos (plutôt qu'un zoom fixe), mémorisé pour "Recentrer".
  if (validPhotos.length > 1) {
    instance.fitBounds(L.latLngBounds(validPhotos.map((p) => L.latLng(p.latitude, p.longitude))), {
      padding: [40, 40],
      maxZoom: 15
    })
    const center = instance.getCenter()
    initialView.value = { lat: center.lat, lng: center.lng, zoom: instance.getZoom() }
  }
  currentZoom.value = instance.getZoom()
}

const resetView = () => {
  if (map.value && initialView.value) {
    map.value.setView([initialView.value.lat, initialView.value.lng], initialView.value.zoom)
  }
}

const createMap = async () => {
  await nextTick()
  // Détruit la carte précédente si elle existe
  if (map.value) {
    map.value.remove()
    map.value = null
  }

  if (!photos.value?.length) {
    return
  }

  photosOnMap.value = photos.value

  if (photos.value.length === 1) {
    const Lat = photosOnMap.value[0]?.latitude ?? 0
    const Lng = photosOnMap.value[0]?.longitude ?? 0

    map.value = L.map(mapContainerId.value).setView([Lat, Lng], 16)
    initialView.value = { lat: Lat, lng: Lng, zoom: 16 }
  } else {
    // Filtrer les photos avec des coordonnées valides (exclure 0/0 et coordonnées manquantes)
    const validPhotos = photosOnMap.value.filter(
      (p) => (p.latitude !== 0 || p.longitude !== 0) && p.latitude && p.longitude
    )

    // Si pas de photos avec coordonnées, utiliser une position par défaut (centre du monde)
    if (validPhotos.length === 0) {
      map.value = L.map(mapContainerId.value).setView([48.8566, 2.3522], 2) // Paris par défaut
      initialView.value = { lat: 48.8566, lng: 2.3522, zoom: 2 }
      return
    }

    // Calculer le centre de la carte (moyenne des coordonnées)
    const avgLat = validPhotos.reduce((sum, p) => sum + p.latitude, 0) / validPhotos.length
    const avgLng = validPhotos.reduce((sum, p) => sum + p.longitude, 0) / validPhotos.length

    // Déterminer le zoom initial: 6 si plusieurs lieux, 12 sinon
    const initialZoom = validPhotos.length > 1 ? 6 : 14
    map.value = L.map(mapContainerId.value).setView([avgLat, avgLng], initialZoom)
    initialView.value = { lat: avgLat, lng: avgLng, zoom: initialZoom }
  }

  map.value.invalidateSize()

  // Mobile : carte intégrée dans une page qui défile → il faut 2 doigts pour la déplacer (1 doigt
  // fait défiler la page). Désactivé en plein écran (`oneFingerDrag`, ModalVoyageMap.vue) : rien
  // à faire défiler autour, un doigt suffit.
  if (mobile.value && !props.oneFingerDrag) {
    map.value.dragging.disable()
    const container = map.value.getContainer()

    touchStartHandler = (e: TouchEvent) => {
      if (e.touches.length >= 2) map.value?.dragging.enable()
    }
    touchEndHandler = (e: TouchEvent) => {
      if (e.touches.length < 2) map.value?.dragging.disable()
    }

    container.addEventListener('touchstart', touchStartHandler, { passive: true })
    container.addEventListener('touchend', touchEndHandler, { passive: true })
  }

  // Fond OpenStreetMap
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }).addTo(map.value as any)

  // Mode vignettes : vignettes + piles au lieu des repères bleus.
  if (props.thumbnails) {
    selectedPile.value = null
    addThumbnailMarkers(
      map.value,
      photosOnMap.value.filter((p) => p.latitude && p.longitude && !(p.latitude === 0 && p.longitude === 0))
    )
    return
  }

  // Ajouter un marqueur pour chaque photo avec des coordonnées valides
  photosOnMap.value.forEach((photo) => {
    // Ignorer les photos sans coordonnées valides
    if (!photo.latitude || !photo.longitude || (photo.latitude === 0 && photo.longitude === 0)) {
      return
    }

    const icon = L.divIcon({
      html: `<div style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
          style="width:24px;height:24px;fill:rgb(var(--v-theme-pmMapBlue));filter:drop-shadow(0 1px 3px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));">
          <path d="${mdiMapMarker}"></path>
        </svg>
      </div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 24],
      popupAnchor: [0, -24],
      className: ''
    })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const marker = L.marker([photo.latitude, photo.longitude], { icon }).addTo(map.value as any)

    if (!props.disablePopup) {
      marker.bindPopup(`
        <div style="text-align:center; min-width: 200px;">
          <strong>${photo.title}</strong><br/>
          <img src="${photo.url || photo.full}" alt="" width="180" style="margin-top: 8px; border-radius: var(--pm-radius-xs);" />
          <p style="font-size: var(--pm-text-xs); margin-top: 8px; color: rgb(var(--v-theme-pmSlate));">
            ${photo.latitude.toFixed(4)}, ${photo.longitude.toFixed(4)}
          </p>
        </div>
      `)
    }
  })
}

onMounted(async () => {
  createMap()
})

watch(
  () => photos.value,
  (newVal) => {
    if (newVal) {
      createMap()
    }
  }
)

onUnmounted(() => {
  if (map.value) {
    const container = map.value.getContainer()
    if (touchStartHandler) container.removeEventListener('touchstart', touchStartHandler)
    if (touchEndHandler) container.removeEventListener('touchend', touchEndHandler)
    map.value.remove()
    map.value = null
  }
})
</script>

<style scoped>
.photo-map-container {
  width: 100%;
  border-radius: var(--pm-radius-xs);
  overflow: hidden;
  position: relative;
}

.reset-btn {
  position: absolute;
  top: 74px;
  left: 10px;
  z-index: 1000;
}
</style>
