<template>
  <BaseDialog fullscreen transparent>
    <template #dialog-text>
      <!-- Layout mobile, comme l'app galerie du téléphone : la photo plein écran, sur fond noir
           (thème sombre) ou blanc (thème clair), et la barre d'actions en bas. Gestes :
           - glisser à gauche / à droite : carrousel — les photos voisines sont déjà en place de
             part et d'autre, la bande suit le doigt puis glisse jusqu'à la suivante / précédente ;
           - glisser vers le bas : la photo suit le doigt et s'estompe un peu, relâcher au-delà du
             seuil ferme (sinon elle revient en place) ;
           - glisser vers le haut : affiche les détails. -->
      <div
        v-if="mobile"
        class="photo-viewer photo-viewer--mobile"
        :style="{ backgroundColor: mobileBackground }"
        @touchstart.passive="handleTouchStart"
        @touchmove.passive="handleTouchMove"
        @touchend.passive="handleTouchEnd"
      >
        <!-- Zone de la photo : tout l'écran au-dessus de la barre d'actions (la photo ne passe jamais
             dessous). -->
        <div class="mobile-stage">
        <div
          class="mobile-track"
          :class="{ 'mobile-track--animating': trackAnimating }"
          :style="{ transform: `translateX(${trackX}px)` }"
          @transitionend.self="onTrackTransitionEnd"
        >
          <div
            v-for="slide in mobileSlides"
            :key="photoKey(slide.photo)"
            class="mobile-slide"
            :style="{ transform: `translateX(${slide.offset * 100}%)` }"
            @click.self="close()"
          >
            <img
              :src="slide.photo.url || slide.photo.full"
              class="photo-img-mobile"
              :class="{ 'photo-img-mobile--settling': slide.offset === 0 && !isDraggingDown }"
              :style="
                slide.offset === 0
                  ? {
                      transform: `translateY(${dragY}px) scale(${1 - Math.min(dragY / 1500, 0.15)})`,
                      opacity: 1 - Math.min(dragY / 600, 0.5)
                    }
                  : undefined
              "
              draggable="false"
              alt=""
            />
          </div>
        </div>
        </div>

        <!-- Barre d'actions (style galerie) : une rangée d'actions avec un libellé sous chaque
             icône, sous la photo (pas par-dessus), même fond plein que le visualiseur, toujours
             affichée (pas de transition). "Voir l'album" est dans la feuille de détails. -->
        <div v-if="viewerActions.length" class="mobile-actions-bar" :class="{ 'mobile-actions-bar--dark': isDarkMode }">
          <button
            v-for="action in viewerActions"
            :key="action.key"
            type="button"
            class="mobile-actions-bar__btn"
            :class="{ 'mobile-actions-bar__btn--danger': action.danger }"
            :disabled="action.disabled"
            :aria-label="action.label"
            @click="action.onClick()"
          >
            <v-icon :icon="action.icon" size="24" />
            <span v-if="action.shortLabel" class="mobile-actions-bar__label">{{ action.shortLabel }}</span>
          </button>
        </div>
        <!-- Détails ouverts : un appui sur la photo, au-dessus des détails, les referme (et ne
             ferme plus tout le visualiseur). -->
        <div v-if="photoInfoOpen" class="mobile-info-dismiss" @click="photoInfoOpen = false" />
        <Transition name="slide-up-sheet">
          <div v-if="photoInfoOpen" class="mobile-info-sheet">
            <!-- Glisser vers le bas pour fermer : seulement depuis la poignée en haut des détails
                 (faire défiler les détails ne les ferme plus). Un appui dessus les ferme aussi. -->
            <div
              class="sheet-handle-area"
              @click="photoInfoOpen = false"
              @touchstart.passive="handleSheetTouchStart"
              @touchend.passive="handleSheetTouchEnd"
            >
              <div class="sheet-handle" />
            </div>
            <div class="sheet-body">
              <!-- in-viewer : pas de bouton d'actions (déjà dans la barre du visualiseur), et "Voir l'album"
                   au lieu de "Accéder à l'album" (cf. PhotoInfo.vue). -->
              <PhotoInfo :photo="currentPhoto" :is-own-content="props.isOwnContent" :read-only="props.readOnly" in-viewer />
            </div>
          </div>
        </Transition>
      </div>

      <!-- Layout desktop -->
      <div v-else class="photo-viewer" @click.self="closeOnMobile">
        <v-btn v-show="hasPrevious" :icon="mdiChevronLeft" variant="text" color="white" class="nav-btn left" @click="previous" />
        <Transition :name="isNavigating ? slideDirection : ''" mode="out-in">
          <div :key="currentPhoto ? photoKey(currentPhoto) : currentIndex" class="photo-content">
            <div class="photo-frame" style="position: relative">
              <div
                class="photo-wrapper"
                @wheel.prevent="handleZoom"
                @mousedown="handleMouseDown"
                @mousemove="handleMouseMove"
                @mouseup="handleMouseUp"
                @mouseleave="handleMouseLeave"
              >
                <img
                  :src="currentPhoto?.url || currentPhoto?.full"
                  :class="['photo-img', { 'photo-img-vertical': isPictureVertical(currentPhoto) }]"
                  :style="{ transform: `scale(${zoom}) translate(${offsetX}px, ${offsetY}px)` }"
                />
              </div>
              <div class="modal-close-btn modal-close-btn--desktop" @click="close()">
                <v-icon :icon="mdiClose" color="white" size="22" />
              </div>
            </div>
            <div v-if="!props.singlePicture && !props.hidePhotoInfo" class="d-flex flex-column">
              <PhotoInfo :photo="currentPhoto" :is-own-content="props.isOwnContent" :read-only="props.readOnly" class="photo-info" />
            </div>
          </div>
        </Transition>
        <v-btn v-show="hasNext" :icon="mdiChevronRight" variant="text" color="white" class="nav-btn right" @click="next" />
      </div>
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { isPictureVertical } from '@/helpers/Photo.helper'
import { mdiChevronLeft, mdiChevronRight, mdiClose } from '@mdi/js'

import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useDisplay } from 'vuetify'
import PhotoInfo from './PhotoInfo.vue'
import useModalStore from '@/stores/modalStore'
import { useThemeStore } from '@/stores/themeStore'
import { storeToRefs } from 'pinia'
import { extractFolderFromPublicId, usePhotoActions } from '@/composables/photos/usePhotoActions'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'

const { mobile } = useDisplay()
const { close } = useModalStore()

const closeOnMobile = () => {
  if (mobile.value) {
    close()
  }
}

interface IProps {
  photos: IPhoto[]
  title?: string
  singlePicture?: boolean
  hidePhotoInfo?: boolean
  startIndex?: number
  isOwnContent?: boolean
  readOnly?: boolean
}
const props = withDefaults(defineProps<IProps>(), { startIndex: 0 })
const photoInfoOpen = ref(false)
const zoom = ref<number>(1)
const offsetX = ref<number>(0)
const offsetY = ref<number>(0)
const isDragging = ref<boolean>(false)
const dragStart = ref<{ x: number; y: number }>({ x: 0, y: 0 })

// Liste propre au visualiseur (copie de `photos`) : elle doit pouvoir perdre une photo supprimée
// pendant la consultation, alors que `photos` est figé à l'ouverture de la modale.
const viewerPhotos = shallowRef<IPhoto[]>([...props.photos])
// Clé stable d'une photo (rendu) : une suppression décale les index, pas les clés.
const photoKey = (photo: IPhoto) => photo.dbId ?? `${photo.publicId ?? ''}-${photo.id}`

const currentIndex = ref<number>(props.startIndex)
const currentPhoto = ref<IPhoto>()

const hasPrevious = computed(() => !props.singlePicture && currentIndex.value > 0)
const hasNext = computed(() => !props.singlePicture && currentIndex.value < viewerPhotos.value.length - 1)
const slideDirection = ref<'slide-next' | 'slide-prev'>('slide-next')
const isNavigating = ref(false)

/* 🎹 navigation clavier */
const onKeydown = (e: KeyboardEvent) => {
  if (!props.singlePicture && e.key === 'ArrowRight' && hasNext.value) {
    next()
  }
  if (!props.singlePicture && e.key === 'ArrowLeft' && hasPrevious.value) {
    previous()
  }
  if (e.key === 'Escape') {
    // optionnel : fermer le dialog via emit
  }
}

const next = () => {
  isNavigating.value = true
  slideDirection.value = 'slide-next'
  currentIndex.value += 1
}

const previous = () => {
  isNavigating.value = true
  slideDirection.value = 'slide-prev'
  currentIndex.value -= 1
}

const handleZoom = (e: WheelEvent) => {
  const delta = e.deltaY > 0 ? -0.1 : 0.1
  const newZoom = zoom.value + delta
  if (newZoom >= 1 && newZoom <= 3) {
    zoom.value = newZoom
  }
}

const handleMouseDown = (e: MouseEvent) => {
  if (zoom.value > 1) {
    isDragging.value = true
    dragStart.value = { x: e.clientX, y: e.clientY }
  }
}

const clampOffset = (offset: number, maxOffset: number) => {
  return Math.max(-maxOffset, Math.min(maxOffset, offset))
}

const handleMouseMove = (e: MouseEvent) => {
  if (!isDragging.value || zoom.value <= 1) {
    return
  }
  const deltaX = e.clientX - dragStart.value.x
  const deltaY = e.clientY - dragStart.value.y
  const maxOffsetX = (window.innerWidth * 0.7 * (zoom.value - 1)) / 2
  const maxOffsetY = (window.innerHeight * 0.8 * (zoom.value - 1)) / 2
  offsetX.value = clampOffset(offsetX.value + deltaX, maxOffsetX)
  offsetY.value = clampOffset(offsetY.value + deltaY, maxOffsetY)
  dragStart.value = { x: e.clientX, y: e.clientY }
}

const handleMouseUp = () => {
  isDragging.value = false
}

const handleMouseLeave = () => {
  isDragging.value = false
}

/* 👆 navigation tactile */
const touchStartX = ref<number>(0)
const touchStartY = ref<number>(0)
const sheetTouchStartY = ref<number>(0)
const isMultiTouch = ref<boolean>(false)

// Glisser vers le bas pour fermer (mobile) : déplacement vertical courant de la photo, et seuil
// au-delà duquel relâcher ferme le visualiseur.
const CLOSE_DRAG_THRESHOLD = 110
const dragY = ref(0)
const isDraggingDown = ref(false)
// Sens du geste, fixé dès les premiers pixels : un glissé horizontal (photo suivante) ne doit pas
// déplacer la photo verticalement, et inversement.
let gestureAxis: 'x' | 'y' | null = null

// Fond plein selon le thème : noir en sombre, blanc en clair. Il reste plein pendant le glissé (le
// rendre transparent ferait apparaître le voile sombre global des modales, pas la page : un fond
// blanc virerait au gris) — c'est la photo qui s'estompe légèrement en descendant.
const { isDarkMode } = storeToRefs(useThemeStore())
const mobileBackground = computed(() => (isDarkMode.value ? '#000' : '#fff'))

const handleTouchStart = (e: TouchEvent) => {
  gestureAxis = null
  if (e.touches.length > 1) {
    isMultiTouch.value = true
    return
  }
  isMultiTouch.value = false
  touchStartX.value = e.touches[0]?.clientX ?? 0
  touchStartY.value = e.touches[0]?.clientY ?? 0
}

// Carrousel mobile : la photo courante et ses voisines (précédente / suivante) sont rendues côte à
// côte (décalées de -100 % / +100 %), dans une bande déplacée par `trackX`. Les clés sont les
// index des photos : après un changement de photo, l'élément de la nouvelle photo courante est
// réutilisé tel quel (image déjà chargée), sans saut visible.
const mobileSlides = computed(() => {
  const offsets = props.singlePicture ? [0] : [-1, 0, 1]
  return offsets
    .map((offset) => ({ offset, index: currentIndex.value + offset, photo: viewerPhotos.value[currentIndex.value + offset] }))
    .filter((slide): slide is { offset: number; index: number; photo: IPhoto } => !!slide.photo)
})
const trackX = ref(0)
const trackAnimating = ref(false)
// Photo vers laquelle la bande glisse : +1 suivante, -1 précédente, 0 retour en place.
let pendingStep = 0
// Au-delà, relâcher passe à la photo voisine (sinon la bande revient en place).
const SWIPE_THRESHOLD = 50

const animateTrackTo = (step: number) => {
  pendingStep = step
  const target = -step * window.innerWidth
  // Déjà à la bonne position : aucune transition ne se déclenchera, on conclut tout de suite.
  if (Math.abs(trackX.value - target) < 1) {
    trackX.value = target
    onTrackTransitionEnd()
    return
  }
  trackAnimating.value = true
  trackX.value = target
}

const onTrackTransitionEnd = () => {
  trackAnimating.value = false
  if (pendingStep !== 0) currentIndex.value += pendingStep
  pendingStep = 0
  trackX.value = 0
  // Photo supprimée pendant la consultation : retirée une fois le glissement vers sa voisine
  // terminé (cf. onPhotoDeleted).
  if (pendingRemoval) {
    const photo = pendingRemoval
    pendingRemoval = null
    removeFromViewer(photo)
  }
}

// ---- Suppression de la photo affichée ----
// Comme un glissement : on passe à la photo suivante (ou précédente s'il n'y en a pas), puis la
// photo supprimée est retirée de la liste. Plus aucune photo : le visualiseur se ferme.
let pendingRemoval: IPhoto | null = null

const removeFromViewer = (photo: IPhoto) => {
  const index = viewerPhotos.value.indexOf(photo)
  if (index < 0) return
  viewerPhotos.value = viewerPhotos.value.filter((p) => p !== photo)
  if (index < currentIndex.value) {
    // Index décalé d'un cran : le watch sur currentIndex remet currentPhoto à jour.
    currentIndex.value -= 1
  } else {
    currentPhoto.value = viewerPhotos.value[currentIndex.value]
  }
}

const onPhotoDeleted = (event: unknown) => {
  const payload = event as { folder: string; photoId: number }
  const photo = viewerPhotos.value.find(
    (p) => p.id === payload.photoId && extractFolderFromPublicId(p.publicId ?? '') === payload.folder
  )
  if (!photo) return
  if (photo !== currentPhoto.value) {
    removeFromViewer(photo)
    return
  }
  if (!hasNext.value && !hasPrevious.value) {
    close()
    return
  }
  if (mobile.value) {
    // Mobile : vrai glissement du carrousel, retrait à la fin (onTrackTransitionEnd).
    pendingRemoval = photo
    animateTrackTo(hasNext.value ? 1 : -1)
    return
  }
  // Desktop : la photo affichée change (contenu clé par photo) avec la transition de glissement.
  isNavigating.value = true
  slideDirection.value = hasNext.value ? 'slide-next' : 'slide-prev'
  removeFromViewer(photo)
  if (currentIndex.value >= viewerPhotos.value.length) currentIndex.value = viewerPhotos.value.length - 1
  currentPhoto.value = viewerPhotos.value[currentIndex.value]
}

const handleTouchMove = (e: TouchEvent) => {
  if (photoInfoOpen.value || isMultiTouch.value || trackAnimating.value || e.touches.length > 1) return
  const touch = e.touches[0]
  if (!touch) return
  const deltaX = touch.clientX - touchStartX.value
  const deltaY = touch.clientY - touchStartY.value
  if (!gestureAxis && Math.max(Math.abs(deltaX), Math.abs(deltaY)) > 10) {
    gestureAxis = Math.abs(deltaY) > Math.abs(deltaX) ? 'y' : 'x'
  }
  if (gestureAxis === 'x') {
    // Pas de photo de ce côté : la bande résiste (elle bouge 3x moins que le doigt).
    const blocked = (deltaX < 0 && !hasNext.value) || (deltaX > 0 && !hasPrevious.value)
    trackX.value = blocked ? deltaX * 0.3 : deltaX
  } else if (gestureAxis === 'y' && deltaY > 0) {
    isDraggingDown.value = true
    dragY.value = deltaY
  }
}

const handleTouchEnd = (e: TouchEvent) => {
  const wasDraggingDown = isDraggingDown.value
  isDraggingDown.value = false
  if (photoInfoOpen.value || trackAnimating.value) return
  if (isMultiTouch.value) {
    isMultiTouch.value = false
    return
  }
  const touch = e.changedTouches[0]
  if (!touch) return
  const deltaX = touch.clientX - touchStartX.value
  const deltaY = touch.clientY - touchStartY.value

  if (gestureAxis === 'x') {
    if (deltaX < -SWIPE_THRESHOLD && hasNext.value) animateTrackTo(1)
    else if (deltaX > SWIPE_THRESHOLD && hasPrevious.value) animateTrackTo(-1)
    else animateTrackTo(0)
    return
  }
  if (gestureAxis === 'y') {
    // Vers le bas : fermer au-delà du seuil, sinon la photo revient en place (transition CSS).
    if (wasDraggingDown && deltaY > CLOSE_DRAG_THRESHOLD) {
      close()
      return
    }
    dragY.value = 0
    // Vers le haut : détails de la photo.
    if (deltaY < -50 && !props.hidePhotoInfo) {
      photoInfoOpen.value = true
    }
  }
}

// Barre d'actions du visualiseur (mobile) : mêmes actions que le panneau de détails
// (usePhotoActions), plus le téléchargement.
const { viewerActions } = usePhotoActions(currentPhoto, {
  isOwnContent: () => !!props.isOwnContent,
  readOnly: () => !!props.readOnly
})

const handleSheetTouchStart = (e: TouchEvent) => {
  sheetTouchStartY.value = e.touches[0]?.clientY ?? 0
}

const handleSheetTouchEnd = (e: TouchEvent) => {
  const deltaY = (e.changedTouches[0]?.clientY ?? 0) - sheetTouchStartY.value
  if (deltaY > 60) photoInfoOpen.value = false
}

watch(
  () => currentIndex.value,
  () => {
    zoom.value = 1
    offsetX.value = 0
    offsetY.value = 0
    isDragging.value = false
    currentPhoto.value = viewerPhotos.value[currentIndex.value]
    photoInfoOpen.value = false
  }
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  bus.on(EventBusName.PHOTO_DELETED, onPhotoDeleted)
  const byTitle = props.title ? viewerPhotos.value.findIndex((photo) => photo.title === props.title) : -1
  currentIndex.value = byTitle >= 0 ? byTitle : props.startIndex ?? 0
  currentPhoto.value = viewerPhotos.value[currentIndex.value] ?? viewerPhotos.value[0]
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  bus.off(EventBusName.PHOTO_DELETED, onPhotoDeleted)
})
</script>

<style scoped>
/* Bouton "verre" (fond translucide + flou) partagé mobile/desktop — remplace l'ancien mélange
   cercle blanc (mobile) / cercle rouge plein (desktop), incohérent entre les deux et jugé banal. */
.modal-close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(20, 20, 20, 0.55);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.15);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}

.modal-close-btn:hover {
  background: rgba(20, 20, 20, 0.75);
  transform: scale(1.05);
}

.modal-close-btn--desktop {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 10;
}

/* Mobile : colonne plein écran, fond plein (couleur posée en inline style selon le thème) — zone
   de la photo au-dessus, barre d'actions en dessous (la photo ne passe jamais sous la barre). */
.photo-viewer.photo-viewer--mobile {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
}

.mobile-stage {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

/* Carrousel mobile : bande déplacée par translateX ; chaque photo est centrée dans sa propre
   "page" (décalée de -100 % / 0 / +100 %). */
.mobile-track {
  position: absolute;
  inset: 0;
  will-change: transform;
}

/* Glissement jusqu'à la photo voisine (ou retour en place) après avoir relâché. */
.mobile-track--animating {
  transition: transform 0.28s cubic-bezier(0.25, 0.8, 0.25, 1);
}

.mobile-slide {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

/* Hors glissé vers le bas : la photo revient en place en douceur (pendant le glissé, elle suit
   le doigt). */
.photo-img-mobile--settling {
  transition:
    transform 0.25s ease,
    opacity 0.25s ease;
}

/* Barre d'actions sous la photo : fond plein, la couleur du visualiseur (hérité), sans dégradé ni
   transition. */
.mobile-actions-bar {
  flex-shrink: 0;
  display: flex;
  justify-content: space-around;
  align-items: flex-start;
  padding: 8px 8px calc(10px + env(safe-area-inset-bottom));
  color: #1a1a1a;
}

.mobile-actions-bar--dark {
  color: #fff;
}

.mobile-actions-bar__btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 56px;
  padding: 6px 4px;
  border: none;
  border-radius: 12px;
  background: none;
  color: inherit;
  -webkit-tap-highlight-color: transparent;
}

.mobile-actions-bar__btn:active:not(:disabled) {
  background: rgba(128, 128, 128, 0.18);
}

.mobile-actions-bar__btn:disabled {
  opacity: 0.4;
}

.mobile-actions-bar__btn--danger {
  color: rgb(var(--v-theme-error));
}

.mobile-actions-bar__label {
  font-size: 0.6875rem;
  font-weight: 600;
  white-space: nowrap;
}

.mobile-info-sheet {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 30;
  background: white;
  border-radius: 16px 16px 0 0;
  max-height: 75vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.2);
}

/* Zone transparente sur la photo, sous les détails ouverts : un appui ferme les détails. */
.mobile-info-dismiss {
  position: absolute;
  inset: 0;
  z-index: 25;
}

/* Poignée : seule zone où glisser vers le bas ferme les détails — zone de prise un peu plus haute
   que la barre elle-même pour être facile à attraper. */
.sheet-handle-area {
  flex-shrink: 0;
  padding: 12px 0 10px;
  display: flex;
  justify-content: center;
  cursor: pointer;
}

.sheet-handle {
  width: 40px;
  height: 4px;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 2px;
}

.sheet-body {
  flex: 1;
  overflow-y: auto;
  scrollbar-width: thin;
  padding-bottom: 24px;
}

.slide-up-sheet-enter-active,
.slide-up-sheet-leave-active {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.slide-up-sheet-enter-from,
.slide-up-sheet-leave-to {
  transform: translateY(100%);
}

.photo-viewer {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0px;
  width: 100vw;
  height: 100vh;
}

.photo-content {
  display: flex;
  /* stretch (plutôt que center) : le panneau d'infos (.photo-info) est ainsi étiré à la même
     hauteur que .photo-frame (déterminée par la photo elle-même), pour que la colonne
     détails+commentaires occupe toute la hauteur de la photo plutôt que de rester centrée avec
     de l'espace vide au-dessus/en-dessous. `max-height` est indispensable ici : sans elle, la
     hauteur "auto" de la ligne flex se cale sur le contenu le plus haut des deux enfants — avec
     beaucoup de commentaires, .photo-info devient plus haut que la photo, et `stretch` étire alors
     .photo-frame (donc la photo) pour l'égaler, au lieu de plafonner .photo-info à la hauteur de
     la photo comme voulu. En bornant explicitement la ligne à 80vh (même plafond que .photo-img),
     .photo-frame retrouve sa hauteur naturelle (l'image) et .photo-info est étiré pour l'égaler,
     avec son propre scroll interne (.photo-info-scroll) qui absorbe le surplus. */
  align-items: stretch;
  gap: 24px;
  max-height: 80vh;
}

/* Plus de cadre coloré plein (jugé banal) : la photo flotte directement sur le fond sombre du
   modal, mise en valeur par une ombre douce sur .photo-wrapper ci-dessous plutôt qu'une bordure. */
.photo-frame {
  display: flex;
  flex-direction: column;
  position: relative;
  max-height: 80vh;
}

.photo-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  /* Photo ouverte : angles droits, pas d'arrondi (demande explicite). */
  border-radius: 0;
  cursor: grab;
  box-shadow: 0 12px 48px rgba(0, 0, 0, 0.45);
}

.photo-wrapper:active {
  cursor: grabbing;
}

.photo-img {
  /* Plafonnée par l'espace réellement disponible (largeur du panneau d'infos + marges/gap
     soustraits) plutôt que par un simple 70vw fixe : sur une photo horizontale, 70vw + le
     panneau (jusqu'à 760px) dépassaient les 100vw de l'écran sur beaucoup de résolutions. Le
     panneau garde ainsi toujours sa largeur confortable, l'image ne rétrécit que sur les photos
     les plus larges — là où sans ce calcul elle aurait de toute façon fait déborder l'écran.
     `max()` en garde-fou : évite une largeur d'image absurde/négative si jamais le panneau
     venait à consommer presque tout l'espace disponible. */
  max-width: max(280px, calc(100vw - clamp(480px, 34vw, 760px) - 48px));
  max-height: 80vh;
  object-fit: contain;
  display: block;
  transition: transform 0.15s ease-in-out;
  cursor: grab;
}

.photo-img:active {
  cursor: grabbing;
}

.photo-img-vertical {
  max-width: 50vw !important;
  max-height: 90vh !important;
}

/* Limitée à sa zone (au-dessus de la barre d'actions), pas à tout l'écran. */
.photo-img-mobile {
  max-width: 100% !important;
  max-height: 100% !important;
  width: auto;
  height: auto;
  object-fit: contain;
}

.photo-frame--fullscreen {
  background: transparent !important;
  padding: 0 !important;
  border-radius: 0 !important;
}

.photo-info {
  width: clamp(480px, 34vw, 760px);
  height: 100%;
  flex-shrink: 0;
  overflow: visible;
}

@media (max-width: 1400px) {
  .photo-img {
    max-width: max(280px, calc(100vw - 420px - 48px));
  }

  .photo-info {
    width: 420px;
  }
}

/* Même traitement "verre" que .modal-close-btn (fond translucide + flou) : ces flèches n'avaient
   jusque-là aucun fond, juste une icône flottant sur le fond sombre — peu visible, aucune
   affordance de bouton cliquable. */
.nav-btn {
  position: fixed;
  top: 50%;
  transform: translateY(-50%);
  z-index: 10;
  background: rgba(20, 20, 20, 0.55) !important;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.15);
}

.nav-btn:hover {
  background: rgba(20, 20, 20, 0.75) !important;
}

.nav-btn.left {
  left: 16px;
}

.nav-btn.right {
  right: 16px;
}

.slide-next-enter-active,
.slide-next-leave-active,
.slide-prev-enter-active,
.slide-prev-leave-active {
  transition:
    transform 0.2s ease,
    opacity 0.2s ease;
}

.slide-next-enter-from {
  opacity: 0;
  transform: translateX(60px);
}

.slide-next-leave-to {
  opacity: 0;
  transform: translateX(-60px);
}

.slide-prev-enter-from {
  opacity: 0;
  transform: translateX(-60px);
}

.slide-prev-leave-to {
  opacity: 0;
  transform: translateX(60px);
}
</style>
