<template>
  <div class="photo-globe-container">
    <div :id="globeContainerId" class="cesium-container"></div>
    <div class="cesium-controls">
      <v-btn :icon="mdiCrosshairsGps" size="small" variant="text" @click="resetView" title="Réinitialiser la vue" />
    </div>
    <EmptyState
      v-if="photosLoaded && !photos.length"
      class="globe-empty-state"
      :icon="mdiEarthOff"
      title="Aucune photo géolocalisée pour l'instant"
      :subtitle="
        isOwnProfile
          ? 'Les photos de vos albums avec coordonnées GPS apparaîtront ici, épinglées sur le globe.'
          : undefined
      "
      :cta-text="isOwnProfile ? 'Créer un album' : undefined"
      :cta-icon="mdiPlus"
      @cta-click="openAddVoyageModal"
    />
    <div v-else class="cesium-instructions">
      <div class="instructions-content">
        <template v-if="mobile">
          <div class="instructions-title">Appuyer sur un point rouge pour afficher la photo</div>
        </template>
        <template v-else>
          <div class="instructions-title">🎮 Contrôles de la souris</div>
          <ul class="instructions-list">
            <li><strong>Clic gauche + Glisser</strong> → Rotation du globe</li>
            <li><strong>Roulette souris</strong> → Zoom avant/arrière</li>
            <li><strong>Clic gauche sur un point rouge</strong> → Afficher la photo</li>
          </ul>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import EmptyState from '@/components/app/EmptyState.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { mdiCrosshairsGps, mdiEarthOff, mdiPlus } from '@mdi/js'
import { computed, nextTick, onMounted, onBeforeUnmount, ref } from 'vue'
import { useDisplay } from 'vuetify'
import { useAuthStore } from '@/stores/authStore'
import { useModalStore } from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { loadPhotosFromAllFolders } from '@/services/photosService'
import ModalOpenPhotoGlobe from './ModalOpenPhotoGlobe.vue'
import router from '@/router'
import RouteName from '@/router/RouteName'

interface CesiumInstance {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  viewer?: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Cesium?: any
}

const props = defineProps<{ username?: string }>()

const { mobile } = useDisplay()
const cesium = ref<CesiumInstance>({})
const photos = ref<IPhoto[]>([])
const globeContainerId = `cesium-globe-${Math.random().toString(36).substring(2, 11)}`
const initialView = ref<{ lat: number; lng: number; height: number } | null>(null)
const isInitializing = ref(true)
const modalStore = useModalStore()
const loaderStore = useLoaderStore()
const authStore = useAuthStore()

const isOwnProfile = computed(() => !!props.username && authStore.currentUsername === props.username)

const openAddVoyageModal = () => {
  if (!isOwnProfile.value || !props.username) return
  router.push({ name: RouteName.ADD_ALBUM, params: { username: props.username } })
}

let loaderTimeout: ReturnType<typeof setTimeout> | null = null
const photosLoaded = ref(false)
const globeLoaded = ref(false)

const checkAllLoaded = () => {
  if (photosLoaded.value && globeLoaded.value) {
    loaderStore.hide()
    if (loaderTimeout) {
      clearTimeout(loaderTimeout)
      loaderTimeout = null
    }
  }
}

// Limites de zoom
const ZOOM_MAX_HEIGHT = 20987959 // Hauteur maximale (zoom out max)
const ZOOM_MIN_HEIGHT = 1934 // Hauteur minimale (zoom in max)

const resetView = () => {
  if (cesium.value.viewer && initialView.value) {
    cesium.value.viewer.camera.flyTo({
      destination: cesium.value.Cesium.Cartesian3.fromDegrees(
        initialView.value.lng,
        initialView.value.lat,
        initialView.value.height
      ),
      duration: 1.5
    })
  }
}

const getZoomHeight = (): number => {
  if (!cesium.value.viewer || !cesium.value.Cesium) return 0
  const camera = cesium.value.viewer.camera
  const cartographic = cesium.value.Cesium.Cartographic.fromCartesian(camera.position)
  return cartographic.height
}

const enforceZoomLimits = () => {
  if (isInitializing.value) return // Ne pas enforcer pendant l'initialisation

  const height = getZoomHeight()
  if (height > ZOOM_MAX_HEIGHT || height < ZOOM_MIN_HEIGHT) {
    const camera = cesium.value.viewer.camera
    const cartographic = cesium.value.Cesium.Cartographic.fromCartesian(camera.position)
    const lat = (cartographic.latitude * 180) / Math.PI
    const lng = (cartographic.longitude * 180) / Math.PI
    const newHeight = height > ZOOM_MAX_HEIGHT ? ZOOM_MAX_HEIGHT : ZOOM_MIN_HEIGHT

    cesium.value.viewer?.camera.flyTo({
      destination: cesium.value.Cesium.Cartesian3.fromDegrees(lng, lat, newHeight),
      duration: 0.5
    })
  }
}

// Pinch-to-zoom
let pinchStartDistance = 0

const getPinchDistance = (touches: TouchList): number => {
  const t0 = touches[0]!
  const t1 = touches[1]!
  const dx = t0.clientX - t1.clientX
  const dy = t0.clientY - t1.clientY
  return Math.sqrt(dx * dx + dy * dy)
}

const onPinchStart = (e: TouchEvent) => {
  if (e.touches.length === 2) {
    pinchStartDistance = getPinchDistance(e.touches)
  }
}

const onPinchMove = (e: TouchEvent) => {
  if (e.touches.length !== 2 || !cesium.value.viewer) { return }
  e.preventDefault()
  const currentDistance = getPinchDistance(e.touches)
  const ratio = currentDistance / pinchStartDistance
  pinchStartDistance = currentDistance
  const height = getZoomHeight()
  const delta = height * (1 - ratio) * 0.8
  const camera = cesium.value.viewer.camera
  if (delta > 0) {
    camera.zoomOut(delta)
  } else {
    camera.zoomIn(-delta)
  }
  setTimeout(() => enforceZoomLimits(), 50)
}

const generateUniqueId = (): number => {
  return Date.now() * 1000 + Math.floor(Math.random() * 1000)
}

const openPhotoModal = (photo: IPhoto) => {
  modalStore.open({
    component: ModalOpenPhotoGlobe,
    componentProps: {
      photo: photo
    }
  })
}

const initializeCesium = async () => {
  const photoEntityMap = new Map<any, IPhoto>() // eslint-disable-line @typescript-eslint/no-explicit-any
  const Cesium = (await import('cesium')).default || (await import('cesium'))

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(window as any).CESIUM_BASE_URL = 'https://cdn.jsdelivr.net/npm/cesium@1.138.0/Build/Cesium/'

  Cesium.Ion.defaultAccessToken =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI4YTExYmJiYS03NTczLTQ5NTctYTFjMS0wZjQ5ZjcyZDAyNTciLCJpZCI6Mzg5OTkwLCJpYXQiOjE3NzA5MDAzMzR9.s8D72OJ9GY7ofMMta3so8v9qpFM2jRKq1SE8_X-FcxU'

  // Vérifier que le DOM est prêt
  const container = document.getElementById(globeContainerId)
  if (!container) {
    console.error('Cesium container not found')
    return
  }

  // Initialiser le viewer avec OpenStreetMap (pas de token requis)
  const viewer = new Cesium.Viewer(globeContainerId, {
    animation: false,
    baseLayerPicker: false,
    fullscreenButton: false,
    vrButton: false,
    geocoder: false,
    homeButton: false,
    infoBox: false,
    sceneModePicker: false,
    selectionIndicator: false,
    timeline: false,
    navigationHelpButton: false,
    navigationInstructionsInitiallyVisible: false,
    creditContainer: undefined,
    contextOptions: {
      webgl: {
        failIfMajorPerformanceCaveat: false,
        alpha: false
      }
    }
  })


  if (!viewer.scene) {
    console.warn('Cesium viewer scene not ready, aborting')
    return
  }

  // Désactiver le rendu en mode request (mode continu)
  viewer.scene.requestRenderMode = false

  // Forcer Cesium à se redimensionner
  viewer.scene.canvas.width = container.clientWidth
  viewer.scene.canvas.height = container.clientHeight
  viewer.scene.primitives.removeAll()
  viewer.scene.primitives.removeAll()

  // Activer les contrôles standards Cesium
  viewer.scene.screenSpaceCameraController.enableRotate = true
  viewer.scene.screenSpaceCameraController.enableZoom = true
  viewer.scene.screenSpaceCameraController.enableTilt = false
  viewer.scene.screenSpaceCameraController.enableLook = false

  cesium.value.viewer = viewer
  cesium.value.Cesium = Cesium

  // Pinch-to-zoom sur mobile
  viewer.scene.canvas.addEventListener('touchstart', onPinchStart, { passive: true })
  viewer.scene.canvas.addEventListener('touchmove', onPinchMove, { passive: false })

  // Logger automatiquement chaque changement de zoom et enforcer les limites
  viewer.camera.changed.addEventListener(() => {
    enforceZoomLimits()
  })

  // Écouter le chargement des tuiles du globe
  viewer.scene.globe.tileLoadProgressEvent.addEventListener((queuedTileCount: number) => {
    if (queuedTileCount === 0 && !globeLoaded.value) {
      globeLoaded.value = true
      checkAllLoaded()
    }
  })

  // Charger les photos depuis tous les dossiers
  let validPhotos: IPhoto[] = []
  try {
    const allPhotos: IPhoto[] = await loadPhotosFromAllFolders(props.username)

    // Filtrer: uniquement les images (pas les vidéos) avec coordonnées valides (pas 0,0)
    validPhotos = allPhotos.filter(
      (p) => p.type === 'image' && (p.latitude !== 0 || p.longitude !== 0) && p.latitude && p.longitude
    )

    // Ajouter un ID unique à chaque photo si elle n'en a pas
    validPhotos = validPhotos.map((photo) => ({
      ...photo,
      id: photo.id || generateUniqueId()
    }))

    photos.value = validPhotos
    console.log(`Chargé ${photos.value.length} photos valides sur ${allPhotos.length} total`)
  } catch (error) {
    console.error('Erreur lors du chargement des photos:', error)
    photos.value = []
  }

  photosLoaded.value = true
  checkAllLoaded()

  if (photos.value.length === 0) {
    // Position par défaut (Levant - Méditerranée)
    const defaultLat = 43.5
    const defaultLng = 6.5
    const defaultHeight = ZOOM_MAX_HEIGHT
    initialView.value = { lat: defaultLat, lng: defaultLng, height: defaultHeight }
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(defaultLng, defaultLat, defaultHeight),
      duration: 0
    })
    // Désactiver le flag d'initialisation
    isInitializing.value = false
    return
  }

  // Calculer le centre
  const avgLat = photos.value.reduce((sum, p) => sum + p.latitude, 0) / photos.value.length
  const avgLng = photos.value.reduce((sum, p) => sum + p.longitude, 0) / photos.value.length

  initialView.value = { lat: avgLat, lng: avgLng, height: ZOOM_MAX_HEIGHT }

  // Centrer la vue initiale
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(avgLng, avgLat, ZOOM_MAX_HEIGHT),
    duration: 1.5
  })

  // Afficher les marqueurs pour toutes les photos
  const photoesToDisplay = photos.value

  photoesToDisplay.forEach((photo) => {
    const entity = viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(photo.longitude, photo.latitude),
      point: {
        pixelSize: 8,
        color: Cesium.Color.RED,
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 2
      }
    })
    // Stocker la photo dans la Map
    photoEntityMap.set(entity, photo)
  })

  // Ajouter un gestionnaire de clic sur les entités
  const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler.setInputAction((click: any) => {
    const pickedObject = viewer.scene.pick(click.position)
    if (Cesium.defined(pickedObject) && pickedObject.id) {
      const photo = photoEntityMap.get(pickedObject.id)
      if (photo) {
        openPhotoModal(photo)
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)

  // Ajouter un gestionnaire pour le hover sur les marqueurs
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler.setInputAction((move: any) => {
    const pickedObject = viewer.scene.pick(move.endPosition)
    if (Cesium.defined(pickedObject) && pickedObject.id) {
      const photo = photoEntityMap.get(pickedObject.id)
      if (photo) {
        viewer.scene.canvas.style.cursor = 'pointer'
        return
      }
    }
    viewer.scene.canvas.style.cursor = 'default'
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE)

  console.log(`Affiché ${photos.value.length} marqueurs sur la carte`)

  // Désactiver le flag d'initialisation après l'animation
  setTimeout(() => {
    isInitializing.value = false
  }, 2000)
}

const onWindowResize = () => {
  if (cesium.value.viewer) {
    const container = document.getElementById(globeContainerId)
    if (container) {
      cesium.value.viewer.scene.canvas.width = container.clientWidth
      cesium.value.viewer.scene.canvas.height = container.clientHeight
    }
  }
}

onMounted(async () => {
  loaderStore.show()
  loaderTimeout = setTimeout(() => {
    loaderStore.hide()
    loaderTimeout = null
  }, 15000)

  await nextTick()
  try {
    await initializeCesium()
    window.addEventListener('resize', onWindowResize)
  } catch (error) {
    console.error("Erreur lors de l'initialisation de Cesium:", error)
    loaderStore.hide()
    if (loaderTimeout) {
      clearTimeout(loaderTimeout)
      loaderTimeout = null
    }
  }
})

onBeforeUnmount(() => {
  loaderStore.hide()
  if (loaderTimeout) {
    clearTimeout(loaderTimeout)
    loaderTimeout = null
  }
  if (cesium.value.viewer) {
    const canvas = cesium.value.viewer.scene.canvas
    canvas.removeEventListener('touchstart', onPinchStart)
    canvas.removeEventListener('touchmove', onPinchMove)
    cesium.value.viewer.destroy()
    cesium.value.viewer = null
  }
  window.removeEventListener('resize', onWindowResize)
})
</script>

<style scoped>
.photo-globe-container {
  width: 80%;
  height: 80vh;
  position: relative;
  border-radius: 8px;
  overflow: hidden;
  background-color: #000;
}

@media (max-width: 1023px) {
  .photo-globe-container {
    width: 100%;
    height: calc(100dvh - 56px);
    border-radius: 0;
  }
}

.cesium-container {
  width: 100%;
  height: 100%;
}

.cesium-controls {
  position: absolute;
  bottom: 20px;
  right: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 1000;
  background-color: rgba(255, 255, 255, 0.1);
  padding: 8px;
  border-radius: 4px;
  backdrop-filter: blur(4px);
}

.globe-empty-state {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 1000;
  background-color: rgba(20, 20, 30, 0.85);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  width: min(420px, 90vw);
}

/* Ce panneau garde un fond sombre quel que soit le thème (il se superpose au globe) : le texte
   doit donc rester blanc en toutes circonstances, y compris en thème clair (où le texte par
   défaut est proche du noir). Règle non imbriquée : ce <style scoped> n'a pas de préprocesseur,
   donc :deep() imbriqué dans un bloc ne compile pas et était silencieusement ignoré. */
.globe-empty-state :deep(.v-icon),
.globe-empty-state :deep(#typography) {
  color: rgba(255, 255, 255, 0.95) !important;
}

.cesium-instructions {
  position: absolute;
  top: 20px;
  left: 20px;
  z-index: 1000;
  background-color: rgba(20, 20, 30, 0.85);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  padding: 16px;
  max-width: 300px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
}

@media (max-width: 1023px) {
  .cesium-instructions {
    left: 12px;
    right: 12px;
    max-width: none;
  }
}

.instructions-content {
  color: rgba(255, 255, 255, 0.95);
  font-size: 13px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.instructions-title {
  font-weight: 600;
  font-size: 14px;
  margin-bottom: 10px;
  color: #fff;
  text-align: center;
}

.instructions-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.instructions-list li {
  padding: 6px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  line-height: 1.4;
}

.instructions-list li:last-child {
  border-bottom: none;
}

.instructions-list strong {
  color: #64b5f6;
  font-weight: 600;
}
</style>

<style>
/* Masquer tous les éléments UI Cesium */
.cesium-viewer {
  border-radius: 0;
  width: 100% !important;
  height: 100% !important;
}

.cesium-viewer-cesiumWidgetContainer {
  border-radius: 0;
  width: 100% !important;
  height: 100% !important;
}

.cesium-widget {
  width: 100% !important;
  height: 100% !important;
}

.cesium-widget canvas {
  width: 100% !important;
  height: 100% !important;
  display: block !important;
}

.cesium-viewer-bottom {
  display: none !important;
}

.cesium-viewer-snapshots {
  display: none !important;
}

.cesium-viewer-imageryLayerPickerContainer {
  display: none !important;
}

.cesium-viewer-toolbar {
  display: none !important;
}

.cesium-credit-container {
  display: none !important;
}

.cesium-viewer .cesium-widget-credits {
  display: none !important;
}

.cesium-credit-lightbox-overlay {
  display: none !important;
}
</style>
