<template>
  <div
    class="photo-globe-container"
    :class="{ 'photo-globe-container--full': props.communityMode }"
    :style="{ '--mobile-profile-tabs-offset': `${mobileProfileTabsOffset}px` }"
  >
    <div :id="globeContainerId" class="cesium-container"></div>
    <div
      v-if="clickLoaderPos"
      class="photo-click-loader"
      :style="{ left: `${clickLoaderPos.x}px`, top: `${clickLoaderPos.y}px` }"
    >
      <v-progress-circular indeterminate color="white" size="28" width="3" />
    </div>
    <EmptyState
      v-if="photosLoaded && hasNoPoints"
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
    <!-- Pas de légende sur le globe communautaire (Explorer) — demande explicite, juste le globe. -->
    <div v-else-if="!props.communityMode" class="cesium-instructions">
      <div class="instructions-content">
        <template v-if="mobile">
          <div class="instructions-title instructions-title--last">Appuyer sur un point rouge pour afficher la photo</div>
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
import { useMobileProfileTabsOffset } from '@/composables/utils/useProfileNavItems'
import type { IPhoto } from '@/interfaces/IPhoto'
import { mdiEarthOff, mdiPlus } from '@mdi/js'
import { computed, nextTick, onMounted, onBeforeUnmount, ref } from 'vue'
import { useDisplay } from 'vuetify'
import { useAuthStore } from '@/stores/authStore'
import { useModalStore } from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { loadPhotosFromAllFolders, loadPhotosFromFolder } from '@/services/photosService'
import { feedService, type ICommunityPhotoPoint } from '@/services/feedService'
import ModalOpenPhotoGlobe from './ModalOpenPhotoGlobe.vue'
import router from '@/router'
import RouteName from '@/router/RouteName'

interface CesiumInstance {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  viewer?: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Cesium?: any
}

// `communityMode` affiche les photos géolocalisées de TOUTE la communauté (Explorer) au lieu du
// seul profil `username` — chargement allégé (coordonnées seulement, voir getCommunityPhotoPoints
// côté backend), clustering Cesium activé (utile à l'échelle communautaire, pas nécessaire pour un
// seul profil), détail complet d'une photo récupéré au clic seulement (voir onPointClicked).
const props = defineProps<{ username?: string; communityMode?: boolean }>()

const { mobile } = useDisplay()
const mobileProfileTabsOffset = useMobileProfileTabsOffset()
const cesium = ref<CesiumInstance>({})
const photos = ref<IPhoto[]>([])
const communityPoints = ref<ICommunityPhotoPoint[]>([])
const hasNoPoints = computed(() => (props.communityMode ? communityPoints.value.length === 0 : photos.value.length === 0))
const globeContainerId = `cesium-globe-${Math.random().toString(36).substring(2, 11)}`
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
// Position écran (px, relative à .photo-globe-container) du petit loader affiché pendant le
// chargement du détail d'une photo communautaire au clic — cf. openCommunityPhotoModal.
const clickLoaderPos = ref<{ x: number; y: number } | null>(null)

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
// En dessous de cette hauteur (mode communauté), le clustering se désactive : on affiche les
// photos individuelles présentes dans la zone visible plutôt que des bulles regroupées.
const CLUSTER_DISABLE_HEIGHT = 5000
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let communityDataSource: any = null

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

// `owner` renseigné uniquement en mode communauté (voir openCommunityPhotoModal) — sur le globe de
// profil, on sait déjà à qui la photo appartient, ModalOpenPhotoGlobe n'affiche alors aucun badge.
const openPhotoModal = (photo: IPhoto, owner?: { username: string; displayName?: string; avatarUrl?: string }) => {
  modalStore.open({
    component: ModalOpenPhotoGlobe,
    componentProps: {
      photo: photo,
      owner
    }
  })
}

// Mode communauté uniquement : la Map entité→donnée ne contient qu'un point léger (coordonnées +
// dossier), pas le détail complet — on va le chercher seulement maintenant, au clic, via le même
// mécanisme déjà utilisé par useOpenFeedPhotoModal.ts (loadPhotosFromFolder + recherche par id).
// Pas de loaderStore.show() ici (demande explicite) : le loader plein écran serait hors contexte
// pour un simple clic sur un point du globe — un petit indicateur local au point cliqué
// (clickLoaderPos, cf. template) suffit, la modale photo s'ouvre directement une fois chargée.
const openCommunityPhotoModal = async (point: ICommunityPhotoPoint, screenPosition?: { x: number; y: number }) => {
  clickLoaderPos.value = screenPosition ?? null
  try {
    const folderPhotos = await loadPhotosFromFolder(point.folder)
    const photo = folderPhotos.find((p) => p.dbId === point.dbId) ?? folderPhotos.find((p) => p.id === point.id)
    if (photo) {
      openPhotoModal(photo, { username: point.ownerUsername, displayName: point.ownerDisplayName, avatarUrl: point.ownerAvatarUrl })
    }
  } finally {
    clickLoaderPos.value = null
  }
}

const initializeCesium = async () => {
  // Safari/WebKit plus anciens n'exposent pas `OffscreenCanvas` du tout — or Cesium (Material.js,
  // pour typer les uniforms de texture) fait `x instanceof OffscreenCanvas` sans passer par un
  // `typeof` avant, ce qui lève un ReferenceError ("Can't find variable: OffscreenCanvas") et fait
  // planter toute la construction du CesiumWidget, écran noir garanti. Un simple constructeur factice
  // suffit : sur ce navigateur, aucun objet réel ne sera jamais une instance d'`OffscreenCanvas`, donc
  // le check retombe correctement sur `false` au lieu de crasher — comportement identique à un
  // navigateur qui supporte `OffscreenCanvas` mais reçoit un `HTMLCanvasElement`/`ImageBitmap`.
  if (typeof (window as any).OffscreenCanvas === 'undefined') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(window as any).OffscreenCanvas = class {}
  }

  const photoEntityMap = new Map<any, IPhoto | ICommunityPhotoPoint>() // eslint-disable-line @typescript-eslint/no-explicit-any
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
    const height = getZoomHeight()
    console.log('Zoom height:', height)
    enforceZoomLimits()
    if (props.communityMode && communityDataSource) {
      communityDataSource.clustering.enabled = height >= CLUSTER_DISABLE_HEIGHT
    }
  })

  // Écouter le chargement des tuiles du globe
  viewer.scene.globe.tileLoadProgressEvent.addEventListener((queuedTileCount: number) => {
    if (queuedTileCount === 0 && !globeLoaded.value) {
      globeLoaded.value = true
      checkAllLoaded()
    }
  })

  // Charger les photos (tout le profil) ou les points communautaires (coordonnées seulement,
  // détail complet récupéré au clic — voir openCommunityPhotoModal) selon le mode.
  let centerPoints: { latitude: number; longitude: number }[] = []
  if (props.communityMode) {
    try {
      communityPoints.value = await feedService.getCommunityPhotoPoints()
      console.log(`Chargé ${communityPoints.value.length} points communautaires`)
    } catch (error) {
      console.error('Erreur lors du chargement des points communautaires:', error)
      communityPoints.value = []
    }
    centerPoints = communityPoints.value
  } else {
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
    centerPoints = photos.value
  }

  photosLoaded.value = true
  checkAllLoaded()

  if (centerPoints.length === 0) {
    // Position par défaut (Levant - Méditerranée)
    const defaultLat = 43.5
    const defaultLng = 6.5
    const defaultHeight = ZOOM_MAX_HEIGHT
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(defaultLng, defaultLat, defaultHeight),
      duration: 0
    })
    // Désactiver le flag d'initialisation
    isInitializing.value = false
    return
  }

  // Calculer le centre
  const avgLat = centerPoints.reduce((sum, p) => sum + p.latitude, 0) / centerPoints.length
  const avgLng = centerPoints.reduce((sum, p) => sum + p.longitude, 0) / centerPoints.length

  // Centrer la vue initiale
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(avgLng, avgLat, ZOOM_MAX_HEIGHT),
    duration: 1.5
  })

  // Afficher les marqueurs. En mode communauté, les entités vont dans un CustomDataSource dédié
  // avec le clustering natif de Cesium activé (regroupe les points proches en bulle avec un
  // compteur, se dé-clusterise au zoom) — inutile pour un seul profil (bien moins de points),
  // le chemin `viewer.entities.add` existant reste donc inchangé hors mode communauté.
  if (props.communityMode) {
    const dataSource = new Cesium.CustomDataSource('communityPhotos')
    communityPoints.value.forEach((point) => {
      const entity = dataSource.entities.add({
        position: Cesium.Cartesian3.fromDegrees(point.longitude, point.latitude),
        point: {
          pixelSize: 8,
          color: Cesium.Color.RED,
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2
        }
      })
      photoEntityMap.set(entity, point)
    })
    dataSource.clustering.enabled = true
    // pixelRange = rayon en pixels écran dans lequel les points sont fusionnés en une seule bulle :
    // 60 fusionnait quasiment tout un pays en 1-2 bulles à fort dézoom (ex: 800 photos "au-dessus
    // de la France" réduites à une poignée de points) — 30 laisse apparaître la répartition
    // géographique réelle (plusieurs bulles par pays/région) tout en gardant un clustering utile.
    dataSource.clustering.pixelRange = 30
    dataSource.clustering.minimumClusterSize = 3
    // Style par défaut de Cesium pour un cluster = bulle/icône avec le nombre à l'intérieur.
    // Remplacé ici par un simple point (cohérent avec les marqueurs individuels), coloré
    // différemment pour le distinguer d'une photo seule, avec le nombre affiché au-dessus.
    dataSource.clustering.clusterEvent.addEventListener((_entities, cluster) => {
      cluster.billboard.show = false
      cluster.point.show = true
      cluster.point.pixelSize = 12
      cluster.point.color = Cesium.Color.ORANGE
      cluster.point.outlineColor = Cesium.Color.WHITE
      cluster.point.outlineWidth = 2
      cluster.label.show = true
      cluster.label.verticalOrigin = Cesium.VerticalOrigin.BOTTOM
      cluster.label.pixelOffset = new Cesium.Cartesian2(0, -14)
      cluster.label.fillColor = Cesium.Color.WHITE
      cluster.label.outlineColor = Cesium.Color.BLACK
      cluster.label.outlineWidth = 2
      cluster.label.style = Cesium.LabelStyle.FILL_AND_OUTLINE
    })
    communityDataSource = dataSource
    await viewer.dataSources.add(dataSource)
  } else {
    photos.value.forEach((photo) => {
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
  }

  // Ajouter un gestionnaire de clic sur les entités. Le clic sur une bulle de cluster (créée en
  // interne par Cesium, jamais ajoutée à photoEntityMap) résout naturellement `undefined` ici —
  // aucun effet, pas de crash, comportement volontairement simple pour ce premier jet (on pourrait
  // plus tard écouter `dataSource.clustering.clusterEvent` pour zoomer sur clic de cluster).
  const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler.setInputAction((click: any) => {
    const pickedObject = viewer.scene.pick(click.position)
    if (Cesium.defined(pickedObject) && pickedObject.id) {
      const data = photoEntityMap.get(pickedObject.id)
      if (data) {
        if (props.communityMode) {
          openCommunityPhotoModal(data as ICommunityPhotoPoint, { x: click.position.x, y: click.position.y })
        } else {
          openPhotoModal(data as IPhoto)
        }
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

  console.log(`Affiché ${photoEntityMap.size} marqueurs sur la carte`)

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
  communityDataSource = null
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

/* Globe communautaire (Explorer) : plein cadre y compris sur desktop (contrairement au globe de
   profil ci-dessus, resté centré à 80%/80vh) — demande explicite, juste le globe, toute la place
   disponible. `.explore-page`/`.explore-content` (ExplorePage.vue) doivent alors former une chaîne
   de height:100% jusqu'ici pour que ce 100% ait un sens. */
.photo-globe-container--full {
  width: 100%;
  height: 100%;
  border-radius: 0;
}

@media (max-width: 1023px) {
  .photo-globe-container {
    width: 100%;
    /* `--mobile-profile-tabs-offset` (posée en inline style, cf. script) : cette valeur figée ne
       tenait pas compte de AppProfileMobileTabs.vue (barre fixe juste au-dessus du bottom nav sur
       les pages profil — le globe en fait partie), débordait donc de sa hauteur (48px), et
       provoquait justement un scroll de page — exactement ce qu'on veut éviter ici. */
    height: calc(100dvh - 56px - var(--mobile-profile-tabs-offset, 0px));
    border-radius: 0;
  }
}

.cesium-container {
  width: 100%;
  height: 100%;
  /* Empêche le navigateur d'interpréter un glisser sur le globe comme un geste de scroll de page
     (mobile) — Cesium gère lui-même le pan/zoom via ses propres écouteurs, indépendamment de ça. */
  touch-action: none;
}

.photo-click-loader {
  position: absolute;
  z-index: 500;
  transform: translate(-50%, -50%);
  pointer-events: none;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.6));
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
    /* Moins de padding vertical que le desktop (16px) : sur mobile la légende ne contient qu'une
       ou deux lignes de texte, un padding identique laisse un vide disproportionné sous le texte. */
    padding: 10px 14px;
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

/* Dernière ligne du bloc mobile (pas de liste en-dessous, contrairement au desktop) : pas besoin
   de la marge normalement réservée à l'élément suivant. */
.instructions-title--last {
  margin-bottom: 0;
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
