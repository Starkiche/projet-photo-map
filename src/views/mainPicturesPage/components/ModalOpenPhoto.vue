<template>
  <BaseDialog fullscreen transparent>
    <template #dialog-text>
      <!-- Layout mobile, comme l'app galerie du téléphone : la photo plein écran, sur fond noir
           (thème sombre) ou blanc (thème clair), et la barre d'actions en bas. Gestes :
           - glisser à gauche / à droite : carrousel — les photos voisines sont déjà en place de
             part et d'autre, la bande suit le doigt puis glisse jusqu'à la suivante / précédente ;
           - glisser vers le bas : la photo suit le doigt et s'estompe un peu, relâcher au-delà du
             seuil ferme (sinon elle revient en place) ;
           - glisser vers le haut : affiche les détails ;
           - pincer à 2 doigts / double appui sur la photo : zoom (un doigt déplace alors l'image ;
             les gestes ci-dessus ne reprennent qu'une fois revenu à la taille normale). -->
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
        <div ref="mobileStageRef" class="mobile-stage">
          <div
            class="mobile-track"
            :class="{ 'mobile-track--animating': trackAnimating }"
            :style="{ transform: `translateX(${trackX}px)` }"
            @transitionend.self="onTrackTransitionEnd"
          >
            <!-- Mobile : appui à côté de la photo = fermer (geste tactile). -->
            <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
            <div
              v-for="slide in mobileSlides"
              :key="photoKey(slide.photo)"
              class="mobile-slide"
              :style="{ transform: `translateX(${slide.offset * 100}%)` }"
              @click.self="mobileZoom === 1 && close()"
            >
              <!-- Vidéo affichée : lecteur natif (pas de zoom). Les voisines restent en image d'aperçu. -->
              <video
                v-if="slide.offset === 0 && isVideo(slide.photo)"
                :src="slide.photo.videoUrl"
                :poster="slide.photo.url || slide.photo.full"
                class="photo-img-mobile photo-video"
                controls
                playsinline
                preload="metadata"
              />
              <img
                v-else
                :src="slide.photo.url || slide.photo.full"
                class="photo-img-mobile"
                :class="{
                  'photo-img-mobile--current': slide.offset === 0,
                  'photo-img-mobile--settling': slide.offset === 0 && !isDraggingDown && !isZoomGesture
                }"
                :style="
                  slide.offset !== 0
                    ? undefined
                    : mobileZoom !== 1 || isZoomGesture
                      ? { transform: `translate(${panX}px, ${panY}px) scale(${mobileZoom})` }
                      : {
                          transform: `translateY(${dragY}px) scale(${1 - Math.min(dragY / 1500, 0.15)})`,
                          opacity: 1 - Math.min(dragY / 600, 0.5)
                        }
                "
                draggable="false"
                alt=""
              />
            </div>
          </div>
        </div>

        <!-- Simple visionneuse (hidePhotoInfo : défi, aide) : croix de fermeture en haut à droite, en
             plus des gestes (glisser vers le bas, appui à côté de la photo), peu évidents sans barre
             d'actions. -->
        <PmIconBtn
          v-if="props.hidePhotoInfo"
          :icon="mdiClose"
          label="Fermer"
          size="lg"
          variant="frost"
          class="mobile-close"
          @click="close()"
        />

        <!-- Barre d'actions (style galerie) : une rangée d'actions avec un libellé sous chaque
             icône, sous la photo (pas par-dessus), même fond plein que le visualiseur, toujours
             affichée (pas de transition). "Voir l'album" y figure, en couleur primaire. -->
        <!-- 5 boutons au plus : Informations, Retoucher, Déplacer, Supprimer, puis « Plus » (Tags,
             Vitrine, Partager) — cf. mobilePrimaryActions. -->
        <!-- Appui détecté au relâcher du doigt (onBarTap), pas seulement au « click » : après un
             glissé d'une photo à l'autre, le navigateur avalait le premier appui (pas de click), il
             fallait appuyer deux fois. -->
        <div
          v-if="viewerActions.length && !props.hideActions"
          class="mobile-actions-bar"
          :class="{ 'mobile-actions-bar--dark': isDarkMode }"
        >
          <button
            v-for="action in mobilePrimaryActions"
            :key="action.key"
            type="button"
            class="mobile-actions-bar__btn"
            :class="{
              'mobile-actions-bar__btn--danger': action.danger,
              'mobile-actions-bar__btn--primary': action.primary && highlightPrimaryOnMobile
            }"
            :disabled="action.disabled"
            :aria-label="action.label"
            @touchstart.passive="onBarTouchStart"
            @touchend="!action.disabled && onBarTap($event, action.onClick)"
            @click="action.onClick()"
          >
            <v-icon :icon="action.icon" size="24" />
            <span v-if="action.shortLabel" class="mobile-actions-bar__label">{{ action.shortLabel }}</span>
          </button>
          <!-- Carte arrondie au-dessus du bouton, aux couleurs du visualiseur (sombre / clair) :
               pastille d'icône, libellé et petite description pour chaque action. -->
          <v-menu
            v-if="mobileMoreActions.length"
            v-model="moreActionsOpen"
            location="top end"
            :offset="10"
            transition="scale-transition"
            content-class="more-actions-menu"
          >
            <template #activator="{ props: menuProps }">
              <button
                v-bind="menuProps"
                type="button"
                class="mobile-actions-bar__btn"
                :class="{ 'mobile-actions-bar__btn--open': moreActionsOpen }"
                aria-label="Plus d'actions"
                @touchstart.passive="onBarTouchStart"
                @touchend="onBarTap($event, () => (moreActionsOpen = !moreActionsOpen))"
              >
                <v-icon :icon="mdiDotsVertical" size="24" />
                <span class="mobile-actions-bar__label">Plus</span>
              </button>
            </template>
            <div class="more-actions" :class="{ 'more-actions--dark': isDarkMode }">
              <button
                v-for="action in mobileMoreActions"
                :key="action.key"
                type="button"
                class="more-actions__item"
                :class="{ 'more-actions__item--danger': action.danger }"
                :disabled="action.disabled"
                @click="runMoreAction(action)"
              >
                <span class="more-actions__icon">
                  <v-icon :icon="action.icon" size="20" />
                </span>
                <span class="more-actions__text">
                  <span class="more-actions__label">{{ action.label }}</span>
                  <span v-if="MORE_ACTION_HINTS[action.key]" class="more-actions__hint">{{
                    MORE_ACTION_HINTS[action.key]
                  }}</span>
                </span>
              </button>
            </div>
          </v-menu>
        </div>
        <!-- Détails ouverts : un appui sur la photo, au-dessus des détails, les referme (et ne
             ferme plus tout le visualiseur). Dès le contact du doigt (touchstart) et pas au « click » :
             juste après le glissé qui a ouvert les détails, le navigateur avalait le premier appui
             (pas de click), il fallait appuyer deux fois. `.prevent` : pas de click ensuite, qui
             tomberait sur la photo dessous et fermerait le visualiseur. -->
        <!-- Mobile : appui hors des détails = les refermer (geste tactile). -->
        <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
        <div
          v-if="photoInfoOpen"
          class="mobile-info-dismiss"
          @touchstart.prevent="photoInfoOpen = false"
          @click="photoInfoOpen = false"
        />
        <Transition name="slide-up-sheet">
          <!-- Glisser vers le bas pour fermer, depuis n'importe où dans les détails, tant qu'ils sont
               défilés tout en haut (sinon le geste fait simplement remonter le contenu). Le panneau
               suit le doigt ; un appui sur la poignée le ferme aussi. -->
          <div
            v-if="photoInfoOpen"
            class="mobile-info-sheet"
            :class="{ 'mobile-info-sheet--dragging': sheetDragY > 0 }"
            :style="sheetDragY > 0 ? { transform: `translateY(${sheetDragY}px)` } : undefined"
            @touchstart.passive="handleSheetTouchStart"
            @touchmove.passive="handleSheetTouchMove"
            @touchend.passive="handleSheetTouchEnd"
            @touchcancel.passive="resetSheetDrag"
          >
            <div ref="sheetBodyRef" class="sheet-body">
              <!-- in-viewer : pas de bouton d'actions (déjà dans la barre du visualiseur), et "Voir l'album"
                   au lieu de "Accéder à l'album" (cf. PhotoInfo.vue). -->
              <PhotoInfo
                :photo="currentPhoto"
                :is-own-content="isCurrentOwn"
                :can-delete-any="props.canDeleteAny"
                :read-only="props.readOnly"
                :owner="currentOwner"
                :stats="currentStats"
                :edit-tags="editTagsRequested"
                in-viewer
                hide-album-link
                @close="photoInfoOpen = false"
              />
            </div>
          </div>
        </Transition>
      </div>

      <!-- PC : visualiseur façon banque d'images (PhotoDiscoverView.vue), pour les photos des autres
           comme pour les siennes (gestion dans le bandeau du haut et « Plus »). Seule exception, la
           simple visionneuse sans détails (hidePhotoInfo : aide, défi), plus bas. -->
      <PhotoDiscoverView
        v-else-if="props.discover || !props.hidePhotoInfo"
        :photo="currentPhoto"
        :owner="currentOwner ?? props.owner"
        :actions="props.hideActions ? [] : viewerActions"
        :is-own="isCurrentOwn"
        :has-previous="hasPrevious"
        :has-next="hasNext"
        :stats="currentStats"
        :place-photos="props.placeStrip ? viewerPhotos : undefined"
        :current-index="currentIndex"
        @close="close()"
        @previous="previous"
        @next="next"
        @go-to="goTo"
      />
      <!-- PC, simple visionneuse (hidePhotoInfo : image d'aide, photo de défi) : la photo seule, avec
           zoom à la molette (ancien visualiseur PC, gardé pour ce seul cas). -->
      <!-- Clic sur le fond = fermer ; au clavier, Échap ou le bouton Fermer. -->
      <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
      <div v-else class="photo-viewer" @click.self="closeOnMobile">
        <Transition :name="isNavigating ? slideDirection : ''" mode="out-in">
          <div :key="currentPhoto ? photoKey(currentPhoto) : currentIndex" class="photo-content">
            <!-- Actions de la photo dans une barre verticale à gauche : les mêmes que sur mobile
                 (5 au plus, mêmes libellés), le reste dans « Plus ». -->
            <div v-if="viewerActions.length && !props.hideActions" class="desktop-actions-bar">
              <button
                v-for="action in mobilePrimaryActions"
                :key="action.key"
                type="button"
                class="desktop-actions-bar__btn"
                :class="{
                  'desktop-actions-bar__btn--danger': action.danger,
                  'desktop-actions-bar__btn--primary': action.primary
                }"
                :disabled="action.disabled"
                :title="action.label"
                @click="action.onClick()"
              >
                <v-icon :icon="action.icon" size="24" />
                <span class="desktop-actions-bar__label">{{ action.shortLabel ?? action.label }}</span>
              </button>
              <v-menu
                v-if="mobileMoreActions.length"
                v-model="moreActionsOpen"
                location="end center"
                :offset="12"
                transition="scale-transition"
                content-class="more-actions-menu"
              >
                <template #activator="{ props: menuProps }">
                  <button
                    v-bind="menuProps"
                    type="button"
                    class="desktop-actions-bar__btn"
                    :class="{ 'desktop-actions-bar__btn--open': moreActionsOpen }"
                    title="Plus d'actions"
                  >
                    <v-icon :icon="mdiDotsVertical" size="24" />
                    <span class="desktop-actions-bar__label">Plus</span>
                  </button>
                </template>
                <div class="more-actions" :class="{ 'more-actions--dark': isDarkMode }">
                  <button
                    v-for="action in mobileMoreActions"
                    :key="action.key"
                    type="button"
                    class="more-actions__item"
                    :class="{ 'more-actions__item--danger': action.danger }"
                    :disabled="action.disabled"
                    @click="runMoreAction(action)"
                  >
                    <span class="more-actions__icon">
                      <v-icon :icon="action.icon" size="20" />
                    </span>
                    <span class="more-actions__text">
                      <span class="more-actions__label">{{ action.label }}</span>
                      <span v-if="MORE_ACTION_HINTS[action.key]" class="more-actions__hint">{{
                        MORE_ACTION_HINTS[action.key]
                      }}</span>
                    </span>
                  </button>
                </div>
              </v-menu>
            </div>
            <div class="photo-frame" style="position: relative">
              <!-- Zoom (PC), comme sur mobile : molette = zoom centré sur la souris (jusqu'à ×4),
                   double-clic = ×2,5 sur le point cliqué ou retour à la normale, glisser = déplacer
                   l'image zoomée (sans jamais laisser de bord vide). -->
              <!-- Zoom à la molette / au double-clic et glisser : confort souris en plus de la photo. -->
              <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions, vuejs-accessibility/mouse-events-have-key-events -->
              <div
                ref="desktopWrapperRef"
                class="photo-wrapper"
                :class="{ 'photo-wrapper--zoomed': zoom > 1, 'photo-wrapper--dragging': isDragging }"
                @wheel.prevent="handleZoom"
                @dblclick="handleDoubleClick"
                @mousedown="handleMouseDown"
                @mousemove="handleMouseMove"
                @mouseup="handleMouseUp"
                @mouseleave="handleMouseLeave"
              >
                <video
                  v-if="currentPhoto && isVideo(currentPhoto)"
                  :key="photoKey(currentPhoto)"
                  :src="currentPhoto.videoUrl"
                  :poster="currentPhoto.url || currentPhoto.full"
                  :class="['photo-img', 'photo-video', { 'photo-img-vertical': isPictureVertical(currentPhoto) }]"
                  controls
                  playsinline
                  preload="metadata"
                />
                <img
                  v-else
                  ref="desktopImgRef"
                  :src="currentPhoto?.url || currentPhoto?.full"
                  :alt="currentPhoto?.title || 'Photo'"
                  :class="[
                    'photo-img',
                    { 'photo-img-vertical': isPictureVertical(currentPhoto), 'photo-img--smooth': !isDragging }
                  ]"
                  :style="{ transform: `translate(${offsetX}px, ${offsetY}px) scale(${zoom})` }"
                  draggable="false"
                />
              </div>
              <button type="button" class="pm-btn-reset modal-close-btn modal-close-btn--desktop" aria-label="Fermer" title="Fermer" @click="close()">
                <v-icon :icon="mdiClose" color="white" size="20" />
              </button>
              <!-- Photo précédente / suivante : sous la photo, centrées sur elle, avec la position
                   dans la série entre les deux. -->
              <div v-if="!props.singlePicture && viewerPhotos.length > 1" class="photo-nav">
                <PmIconBtn :icon="mdiChevronLeft" label="Photo précédente" size="lg" tone="light" class="photo-nav__btn"
                  :disabled="!hasPrevious"
                 
                  @click="previous" />
                <span class="photo-nav__count">{{ currentIndex + 1 }} / {{ viewerPhotos.length }}</span>
                <PmIconBtn :icon="mdiChevronRight" label="Photo suivante" size="lg" tone="light" class="photo-nav__btn"
                  :disabled="!hasNext"
                 
                  @click="next" />
              </div>
            </div>
            <div v-if="!props.singlePicture && !props.hidePhotoInfo" class="d-flex flex-column">
              <PhotoInfo
                :photo="currentPhoto"
                :is-own-content="isCurrentOwn"
                :can-delete-any="props.canDeleteAny"
                :read-only="props.readOnly"
                :owner="currentOwner"
                :stats="currentStats"
                hide-actions
                hide-album-link
                class="photo-info"
              />
            </div>
          </div>
        </Transition>
      </div>
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { isPictureVertical } from '@/helpers/Photo.helper'
import { mdiChevronLeft, mdiChevronRight, mdiClose, mdiDotsVertical } from '@mdi/js'

import { resetPageZoom } from '@/helpers/PageZoom.helper'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { useRoute } from 'vue-router'
import RouteName from '@/router/RouteName'
import PhotoInfo from './PhotoInfo.vue'
import PhotoDiscoverView from './PhotoDiscoverView.vue'
import { recordPhotoView, type IPhotoStats } from '@/services/photosService'
import useModalStore from '@/stores/modalStore'
import { useThemeStore } from '@/stores/themeStore'
import { storeToRefs } from 'pinia'
import { photoFolderOf } from '@/composables/photos/photoFolder'
import { usePhotoActions, type IPhotoAction } from '@/composables/photos/usePhotoActions'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import { PALETTE } from '@/assets/styles/palette'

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
  // Album partagé : la photo est-elle à moi (chaque membre gère les siennes) ? Remplace isOwnContent.
  isOwnPhoto?: (photo: IPhoto) => boolean
  // Créateur d'un album partagé : peut retirer les photos des membres.
  canDeleteAny?: boolean
  readOnly?: boolean
  // Aucune barre d'actions (ex. photo ouverte depuis la carte d'un album) : la photo seule.
  hideActions?: boolean
  // Propriétaire de chaque photo (photos de la communauté, ex. recherche par thème) : affiché dans
  // le détail (PhotoInfo), les vignettes des résultats ne le montrant pas.
  ownerOf?: (photo: IPhoto) => { username: string; displayName?: string; avatarUrl?: string } | undefined
  // PC : visualiseur « découverte » (photos des autres) au lieu du visualiseur de gestion.
  discover?: boolean
  // Propriétaire de toutes les photos (album ou vitrine d'un autre utilisateur), à défaut d'ownerOf.
  owner?: { username: string; displayName?: string; avatarUrl?: string }
  // Visualiseur découverte : bande « Photos de ce lieu » (pile de la carte de la communauté).
  placeStrip?: boolean
}
const props = withDefaults(defineProps<IProps>(), { startIndex: 0 })
// Mobile, ouvert depuis « Toutes mes photos » : « Voir l'album » comme les autres boutons de la barre,
// pas en pastille primaire (demande explicite) ; ailleurs, et sur PC, inchangé.
const route = useRoute()
const highlightPrimaryOnMobile = computed(() => route.name !== RouteName.MY_PHOTOS)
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
const currentOwner = computed(() => (currentPhoto.value && props.ownerOf ? props.ownerOf(currentPhoto.value) : undefined))
// Gestion de la photo affichée : à moi (album partagé : chaque membre gère les siennes) ?
const isCurrentOwn = computed(() =>
  props.isOwnPhoto ? !!currentPhoto.value && props.isOwnPhoto(currentPhoto.value) : !!props.isOwnContent
)

// Vues et téléchargements de la photo affichée : sa vue est enregistrée à l'ouverture (une fois par
// photo et par ouverture du visualiseur ; le serveur n'en compte qu'une par personne et par jour).
const currentStats = ref<IPhotoStats | null>(null)
const statsByPhoto = new Map<number, IPhotoStats>()
watch(
  () => currentPhoto.value?.dbId,
  async (dbId) => {
    currentStats.value = dbId ? (statsByPhoto.get(dbId) ?? null) : null
    if (!dbId || statsByPhoto.has(dbId) || props.singlePicture) return
    const stats = await recordPhotoView(dbId)
    if (!stats) return
    statsByPhoto.set(dbId, stats)
    if (currentPhoto.value?.dbId === dbId) currentStats.value = stats
  }
)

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

// Saut direct à une photo (bande « Photos de ce lieu » du visualiseur découverte).
const goTo = (index: number) => {
  if (index === currentIndex.value || index < 0 || index >= viewerPhotos.value.length) return
  isNavigating.value = true
  slideDirection.value = index > currentIndex.value ? 'slide-next' : 'slide-prev'
  currentIndex.value = index
}

// ---- Zoom (PC) ----
// Image agrandie par `translate(offsetX, offsetY) scale(zoom)` (origine au centre). Comme sur
// mobile : le point de l'image sous la souris reste sous la souris pendant le zoom.
const DESKTOP_MAX_ZOOM = 4
const DESKTOP_DOUBLE_CLICK_ZOOM = 2.5
const desktopWrapperRef = ref<HTMLElement>()
const desktopImgRef = ref<HTMLImageElement>()

// Position de la souris par rapport au centre de la zone photo.
const fromWrapperCenter = (e: MouseEvent) => {
  const rect = desktopWrapperRef.value?.getBoundingClientRect()
  return rect
    ? { x: e.clientX - (rect.left + rect.width / 2), y: e.clientY - (rect.top + rect.height / 2) }
    : { x: 0, y: 0 }
}

// Limite le déplacement pour que l'image agrandie couvre toujours la zone (pas de bord vide).
const clampDesktopPan = () => {
  const img = desktopImgRef.value
  const wrapper = desktopWrapperRef.value
  if (!img || !wrapper) return
  const maxX = Math.max(0, (img.offsetWidth * zoom.value - wrapper.clientWidth) / 2)
  const maxY = Math.max(0, (img.offsetHeight * zoom.value - wrapper.clientHeight) / 2)
  offsetX.value = Math.max(-maxX, Math.min(maxX, offsetX.value))
  offsetY.value = Math.max(-maxY, Math.min(maxY, offsetY.value))
}

// Zoom vers `nextZoom` en gardant fixe le point `point` (coordonnées depuis le centre).
const zoomAround = (point: { x: number; y: number }, nextZoom: number) => {
  const target = Math.max(1, Math.min(DESKTOP_MAX_ZOOM, nextZoom))
  const ux = (point.x - offsetX.value) / zoom.value
  const uy = (point.y - offsetY.value) / zoom.value
  zoom.value = target
  if (target === 1) {
    offsetX.value = 0
    offsetY.value = 0
    return
  }
  offsetX.value = point.x - target * ux
  offsetY.value = point.y - target * uy
  clampDesktopPan()
}

// Vidéo (type 'video' avec son fichier) : lecteur natif, pas de zoom ni de déplacement.
const isVideo = (photo: IPhoto) => photo.type === 'video' && !!photo.videoUrl
const isCurrentVideo = computed(() => !!currentPhoto.value && isVideo(currentPhoto.value))

const handleZoom = (e: WheelEvent) => {
  if (isCurrentVideo.value) return
  zoomAround(fromWrapperCenter(e), zoom.value * (e.deltaY < 0 ? 1.15 : 1 / 1.15))
}

const handleDoubleClick = (e: MouseEvent) => {
  if (isCurrentVideo.value) return
  if (zoom.value > 1) zoomAround({ x: 0, y: 0 }, 1)
  else zoomAround(fromWrapperCenter(e), DESKTOP_DOUBLE_CLICK_ZOOM)
}

const handleMouseDown = (e: MouseEvent) => {
  if (zoom.value > 1) {
    isDragging.value = true
    dragStart.value = { x: e.clientX, y: e.clientY }
  }
}

const handleMouseMove = (e: MouseEvent) => {
  if (!isDragging.value || zoom.value <= 1) return
  offsetX.value += e.clientX - dragStart.value.x
  offsetY.value += e.clientY - dragStart.value.y
  dragStart.value = { x: e.clientX, y: e.clientY }
  clampDesktopPan()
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
const mobileBackground = computed(() => (isDarkMode.value ? PALETTE.pmBlack : PALETTE.pmWhite))

// ---- Zoom (mobile) ----
// La photo courante est agrandie par `translate(panX, panY) scale(mobileZoom)` (origine au centre).
// Pincer : le point de la photo situé sous les doigts y reste (zoom centré entre les doigts).
// Double appui : zoom ×2,5 sur le point touché, ou retour à la normale. Zoomée, un doigt déplace
// l'image dans ses limites (jamais de bord vide), et les gestes du carrousel sont suspendus.
const MAX_ZOOM = 4
const DOUBLE_TAP_ZOOM = 2.5
const DOUBLE_TAP_DELAY = 300
const mobileZoom = ref(1)
const panX = ref(0)
const panY = ref(0)
// Pincement / déplacement en cours : pas de transition, l'image suit les doigts.
const isZoomGesture = ref(false)
const mobileStageRef = ref<HTMLElement>()
let pinchStart: { dist: number; scale: number; ux: number; uy: number } | null = null
let panStart: { x: number; y: number; panX: number; panY: number } | null = null
let lastTap: { time: number; x: number; y: number } | null = null

const resetZoom = () => {
  mobileZoom.value = 1
  panX.value = 0
  panY.value = 0
}

// Position d'un point de l'écran par rapport au centre de la zone photo.
const fromStageCenter = (x: number, y: number) => {
  const rect = mobileStageRef.value?.getBoundingClientRect()
  return rect ? { x: x - (rect.left + rect.width / 2), y: y - (rect.top + rect.height / 2) } : { x: 0, y: 0 }
}

// Limite le déplacement pour que l'image agrandie couvre toujours la zone (pas de bord vide).
const clampPan = () => {
  const img = mobileStageRef.value?.querySelector<HTMLImageElement>('.photo-img-mobile--current')
  const stage = mobileStageRef.value
  if (!img || !stage) return
  const maxX = Math.max(0, (img.offsetWidth * mobileZoom.value - stage.clientWidth) / 2)
  const maxY = Math.max(0, (img.offsetHeight * mobileZoom.value - stage.clientHeight) / 2)
  panX.value = Math.max(-maxX, Math.min(maxX, panX.value))
  panY.value = Math.max(-maxY, Math.min(maxY, panY.value))
}

const touchDistance = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)

const startPinch = (e: TouchEvent) => {
  const a = e.touches[0]
  const b = e.touches[1]
  if (!a || !b) return
  const mid = fromStageCenter((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
  // Point de la photo (coordonnées à l'échelle 1) situé sous le milieu des doigts.
  pinchStart = {
    dist: touchDistance(a, b),
    scale: mobileZoom.value,
    ux: (mid.x - panX.value) / mobileZoom.value,
    uy: (mid.y - panY.value) / mobileZoom.value
  }
  panStart = null
  isZoomGesture.value = true
}

const toggleDoubleTapZoom = (x: number, y: number) => {
  if (isCurrentVideo.value) return
  if (mobileZoom.value !== 1) {
    resetZoom()
    return
  }
  const point = fromStageCenter(x, y)
  mobileZoom.value = DOUBLE_TAP_ZOOM
  panX.value = point.x - DOUBLE_TAP_ZOOM * point.x
  panY.value = point.y - DOUBLE_TAP_ZOOM * point.y
  clampPan()
}

const handleTouchStart = (e: TouchEvent) => {
  gestureAxis = null
  if (photoInfoOpen.value) return
  if (e.touches.length === 2) {
    isMultiTouch.value = true
    if (!isCurrentVideo.value) startPinch(e)
    return
  }
  if (e.touches.length > 2) {
    isMultiTouch.value = true
    return
  }
  isMultiTouch.value = false
  touchStartX.value = e.touches[0]?.clientX ?? 0
  touchStartY.value = e.touches[0]?.clientY ?? 0
  if (mobileZoom.value !== 1) {
    panStart = { x: touchStartX.value, y: touchStartY.value, panX: panX.value, panY: panY.value }
  }
}

// Carrousel mobile : la photo courante et ses voisines (précédente / suivante) sont rendues côte à
// côte (décalées de -100 % / +100 %), dans une bande déplacée par `trackX`. Les clés sont les
// index des photos : après un changement de photo, l'élément de la nouvelle photo courante est
// réutilisé tel quel (image déjà chargée), sans saut visible.
const mobileSlides = computed(() => {
  const offsets = props.singlePicture ? [0] : [-1, 0, 1]
  return offsets
    .map((offset) => ({
      offset,
      index: currentIndex.value + offset,
      photo: viewerPhotos.value[currentIndex.value + offset]
    }))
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
  if (index < currentIndex.value) currentIndex.value -= 1
  // currentPhoto remis à jour ici, pas par le watch sur currentIndex : sur mobile, la suppression
  // fait d'abord glisser vers la suivante (index i → i+1) puis retire la photo (i+1 → i) dans le
  // même tick — le watch ne voit alors aucun changement et currentPhoto restait sur la photo
  // supprimée (une 2e suppression d'affilée ne faisait plus rien).
  currentPhoto.value = viewerPhotos.value[currentIndex.value]
}

// Photo modifiée depuis le visualiseur (infos, tags, retouche) : affichée aussitôt dans sa
// nouvelle version, sans rouvrir le visualiseur.
const onPhotoUpdated = (event: unknown) => {
  const payload = event as { folder: string; photo: IPhoto }
  const index = viewerPhotos.value.findIndex((p) =>
    payload.photo.dbId && p.dbId
      ? p.dbId === payload.photo.dbId
      : p.id === payload.photo.id && photoFolderOf(p) === payload.folder
  )
  if (index < 0) return
  const updated = { ...viewerPhotos.value[index]!, ...payload.photo }
  viewerPhotos.value = viewerPhotos.value.map((p, i) => (i === index ? updated : p))
  if (index === currentIndex.value) currentPhoto.value = updated
}

const onPhotoDeleted = (event: unknown) => {
  const payload = event as { folder: string; photoId: number }
  const photo = viewerPhotos.value.find(
    (p) => p.id === payload.photoId && photoFolderOf(p) === payload.folder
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
  if (photoInfoOpen.value) return
  // Pincement : échelle selon l'écart des doigts, le point de la photo sous les doigts y reste.
  const [a, b] = [e.touches[0], e.touches[1]]
  if (pinchStart && a && b) {
    const scale = Math.max(0.8, Math.min(MAX_ZOOM, (pinchStart.scale * touchDistance(a, b)) / pinchStart.dist))
    const mid = fromStageCenter((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
    mobileZoom.value = scale
    panX.value = mid.x - scale * pinchStart.ux
    panY.value = mid.y - scale * pinchStart.uy
    return
  }
  // Zoomée : un doigt déplace l'image (pas de carrousel / fermeture / détails).
  if (mobileZoom.value !== 1 && panStart && a && !b) {
    isZoomGesture.value = true
    panX.value = panStart.panX + a.clientX - panStart.x
    panY.value = panStart.panY + a.clientY - panStart.y
    clampPan()
    return
  }
  if (isMultiTouch.value || trackAnimating.value || e.touches.length > 1) return
  const touch = e.touches[0]
  if (!touch) return
  const deltaX = touch.clientX - touchStartX.value
  const deltaY = touch.clientY - touchStartY.value
  if (!gestureAxis && Math.max(Math.abs(deltaX), Math.abs(deltaY)) > 10) {
    gestureAxis = Math.abs(deltaY) > Math.abs(deltaX) ? 'y' : 'x'
    // Un glissement n'émet pas de clic : le menu « Plus » ne se fermerait pas tout seul.
    moreActionsOpen.value = false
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
  // Fin d'un pincement : sous la taille normale, retour à 1 ; sinon on recale dans les limites.
  // S'il reste un doigt posé, il continue en déplacement.
  if (pinchStart || isMultiTouch.value) {
    if (e.touches.length < 2 && pinchStart) {
      pinchStart = null
      isZoomGesture.value = false
      if (mobileZoom.value <= 1.05) resetZoom()
      else clampPan()
      const remaining = e.touches[0]
      if (remaining && mobileZoom.value !== 1) {
        panStart = { x: remaining.clientX, y: remaining.clientY, panX: panX.value, panY: panY.value }
      }
    }
    if (e.touches.length === 0) isMultiTouch.value = false
    return
  }
  const touch = e.changedTouches[0]
  if (!touch) return
  const deltaX = touch.clientX - touchStartX.value
  const deltaY = touch.clientY - touchStartY.value

  // Double appui sur la photo : zoom ×2,5 sur le point touché, ou retour à la normale.
  const isTap = Math.abs(deltaX) < 10 && Math.abs(deltaY) < 10
  if (isTap && (e.target as HTMLElement | null)?.classList?.contains('photo-img-mobile')) {
    const now = Date.now()
    if (
      lastTap &&
      now - lastTap.time < DOUBLE_TAP_DELAY &&
      Math.hypot(touch.clientX - lastTap.x, touch.clientY - lastTap.y) < 40
    ) {
      lastTap = null
      panStart = null
      isZoomGesture.value = false
      toggleDoubleTapZoom(touch.clientX, touch.clientY)
      return
    }
    lastTap = { time: now, x: touch.clientX, y: touch.clientY }
  }

  // Zoomée : fin du déplacement, aucun geste du carrousel.
  if (mobileZoom.value !== 1) {
    panStart = null
    isZoomGesture.value = false
    return
  }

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
// « Tags » (mobile) : la feuille des détails s'ouvre, saisie des tags prête (PhotoInfo.vue). Sur PC,
// les tags se modifient dans les infos du visualiseur (PhotoDiscoverView.vue) ; ailleurs, la fenêtre.
const editTagsRequested = ref(false)
const { viewerActions } = usePhotoActions(currentPhoto, {
  isOwnContent: () => isCurrentOwn.value,
  readOnly: () => !!props.readOnly,
  canDeleteAny: () => !!props.canDeleteAny,
  onEditTags: () => {
    if (!mobile.value || props.hidePhotoInfo) return false
    editTagsRequested.value = true
    photoInfoOpen.value = true
    return true
  }
})
watch(photoInfoOpen, (open) => {
  if (!open) editTagsRequested.value = false
})

// Mobile et PC : 5 boutons au plus. Informations, Retoucher, Déplacer, Supprimer en direct ; le reste
// (Tags, Visibilité, Vitrine, Partager…) dans « Plus ». Une seule action secondaire (ex : Partager sur la photo
// de quelqu'un d'autre) : affichée directement, pas de menu pour un seul choix.
const MOBILE_PRIMARY_KEYS = ['album', 'edit', 'retouch', 'transfer', 'delete']
const MOBILE_MAX_BUTTONS = 5
const mobileMoreActions = computed(() => {
  // Tout tient dans la barre (ex. photo de quelqu'un d'autre : Album, Partager, Télécharger) : pas de menu.
  if (viewerActions.value.length <= MOBILE_MAX_BUTTONS) return []
  const secondary = viewerActions.value.filter((a) => !MOBILE_PRIMARY_KEYS.includes(a.key))
  return secondary.length > 1 ? secondary : []
})
// Menu « Plus » : une ligne d'explication sous chaque action.
const MORE_ACTION_HINTS: Record<string, string> = {
  tags: 'Pour la retrouver par thème',
  feature: 'Dans la vitrine de votre profil',
  unfeature: 'Elle quitte la vitrine de votre profil',
  share: 'Envoyer la photo ou copier le lien',
  visibility: 'Public, abonnés ou privé',
  download: "Enregistrer la photo (JPEG) sur l'appareil",
  report: 'Prévenir les administrateurs'
}
const moreActionsOpen = ref(false)
const runMoreAction = (action: IPhotoAction) => {
  moreActionsOpen.value = false
  action.onClick()
}
// Appui sur un bouton de la barre (mobile) : action lancée au relâcher si le doigt n'a pas bougé.
// `preventDefault` : pas de click ensuite (l'action ne part qu'une fois) ; le click reste pour la
// souris / le clavier.
let barTouchStart: { x: number; y: number } | null = null
const onBarTouchStart = (e: TouchEvent) => {
  const touch = e.touches[0]
  barTouchStart = touch && e.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null
}
const onBarTap = (e: TouchEvent, run: () => void) => {
  const touch = e.changedTouches[0]
  const start = barTouchStart
  barTouchStart = null
  if (!start || !touch || Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 10) return
  e.preventDefault()
  run()
}

const mobilePrimaryActions = computed(() =>
  mobileMoreActions.value.length
    ? viewerActions.value.filter((a) => MOBILE_PRIMARY_KEYS.includes(a.key))
    : viewerActions.value
)

// Fermeture des détails par un glissé vers le bas, depuis n'importe où dans le panneau : seulement si
// le contenu est défilé tout en haut au début du geste (sinon c'est un défilement normal), et si le
// geste est plus vertical qu'horizontal.
const sheetBodyRef = ref<HTMLElement>()
const sheetDragY = ref(0)
let sheetTouchStartX = 0
let sheetCanClose = false
const SHEET_CLOSE_THRESHOLD = 80

const handleSheetTouchStart = (e: TouchEvent) => {
  sheetTouchStartY.value = e.touches[0]?.clientY ?? 0
  sheetTouchStartX = e.touches[0]?.clientX ?? 0
  sheetCanClose = e.touches.length === 1 && (sheetBodyRef.value?.scrollTop ?? 0) <= 0
  sheetDragY.value = 0
}

const handleSheetTouchMove = (e: TouchEvent) => {
  if (!sheetCanClose) return
  const deltaY = (e.touches[0]?.clientY ?? 0) - sheetTouchStartY.value
  const deltaX = (e.touches[0]?.clientX ?? 0) - sheetTouchStartX
  // Le contenu a défilé (geste vers le haut) ou geste plutôt horizontal : ce n'est pas une fermeture.
  if ((sheetBodyRef.value?.scrollTop ?? 0) > 0 || (sheetDragY.value === 0 && Math.abs(deltaX) > Math.abs(deltaY))) {
    sheetCanClose = false
    sheetDragY.value = 0
    return
  }
  sheetDragY.value = Math.max(0, deltaY)
}

const resetSheetDrag = () => {
  sheetCanClose = false
  sheetDragY.value = 0
}

const handleSheetTouchEnd = () => {
  const shouldClose = sheetCanClose && sheetDragY.value > SHEET_CLOSE_THRESHOLD
  resetSheetDrag()
  if (shouldClose) photoInfoOpen.value = false
}

watch(
  () => currentIndex.value,
  () => {
    zoom.value = 1
    offsetX.value = 0
    offsetY.value = 0
    isDragging.value = false
    resetZoom()
    lastTap = null
    // Si le navigateur a zoomé toute la page au lieu de la photo : retour à 100 %.
    resetPageZoom()
    currentPhoto.value = viewerPhotos.value[currentIndex.value]
    photoInfoOpen.value = false
    moreActionsOpen.value = false
  }
)

// Photos complétées après l'ouverture (recherche par thème : ouverture immédiate avec une version
// allégée, détails chargés ensuite, cf. useOpenFeedPhotoModal) : même liste, même ordre, on remplace
// sans changer la photo affichée.
watch(
  () => props.photos,
  (photos) => {
    if (photos.length !== viewerPhotos.value.length) return
    viewerPhotos.value = [...photos]
    currentPhoto.value = viewerPhotos.value[currentIndex.value]
  }
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  bus.on(EventBusName.PHOTO_DELETED, onPhotoDeleted)
  bus.on(EventBusName.PHOTO_UPDATED, onPhotoUpdated)
  const byTitle = props.title ? viewerPhotos.value.findIndex((photo) => photo.title === props.title) : -1
  currentIndex.value = byTitle >= 0 ? byTitle : (props.startIndex ?? 0)
  currentPhoto.value = viewerPhotos.value[currentIndex.value] ?? viewerPhotos.value[0]
  resetPageZoom()
})

onBeforeUnmount(() => {
  // Fermeture : l'appli ne doit pas rester zoomée par le navigateur.
  resetPageZoom()
  window.removeEventListener('keydown', onKeydown)
  bus.off(EventBusName.PHOTO_DELETED, onPhotoDeleted)
  bus.off(EventBusName.PHOTO_UPDATED, onPhotoUpdated)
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
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-60));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  box-shadow: var(--pm-shadow-strong);
  cursor: pointer;
  transition:
    background 0.15s ease,
    transform 0.15s ease;
}

.modal-close-btn:hover {
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75));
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
/* `touch-action: none` sur tout le visualiseur : un pincement n'importe où (pas seulement sur la
   photo) est capté par le zoom de la photo au lieu de zoomer toute la page dans le navigateur.
   La feuille de détails, elle, garde son défilement vertical (pan-y). */
.photo-viewer.photo-viewer--mobile {
  touch-action: none;
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
}

/* Croix de la simple visionneuse (défi, aide), en haut à droite, sous l'encoche du téléphone. */
.mobile-close {
  position: absolute;
  top: calc(12px + env(safe-area-inset-top));
  right: 12px;
  z-index: 20;
}

/* `touch-action: none` : le pincement zoome la photo (géré ici), pas toute la page. */
.mobile-stage {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  touch-action: none;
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
  /* 5 boutons au plus (le reste dans « Plus ») : tient toujours sur la largeur. */
  justify-content: space-around;
  align-items: flex-start;
  padding: 8px 8px calc(10px + env(safe-area-inset-bottom));
  color: rgb(var(--v-theme-pmInk));
}

.mobile-actions-bar--dark {
  color: rgb(var(--v-theme-pmWhite));
}

.mobile-actions-bar__btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 52px;
  padding: 6px 4px;
  border: none;
  border-radius: var(--pm-radius-md);
  background: none;
  color: inherit;
  -webkit-tap-highlight-color: transparent;
}

.mobile-actions-bar__btn:active:not(:disabled) {
  background: rgba(var(--v-theme-pmGray), var(--pm-alpha-18));
}

.mobile-actions-bar__btn:disabled {
  opacity: var(--pm-alpha-35);
}

.mobile-actions-bar__btn--danger {
  color: rgb(var(--v-theme-error));
}

/* « Voir l'album » : pastille pleine, couleur primaire. */
.mobile-actions-bar__btn--primary {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.mobile-actions-bar__btn--primary:active:not(:disabled) {
  background: rgb(var(--v-theme-primary));
  filter: brightness(1.1);
}

/* Bouton « Plus » pendant que son menu est ouvert. */
.mobile-actions-bar__btn--open {
  background: rgba(var(--v-theme-pmGray), var(--pm-alpha-18));
}

.mobile-actions-bar__label {
  font-size: var(--pm-text-2xs);
  font-weight: 600;
  white-space: nowrap;
}

.mobile-info-sheet {
  touch-action: pan-y;
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 30;
  /* Pas de fond ici : le fond de la feuille est posé sous l'en-tête (PhotoInfo.vue), sinon il
     dépassait derrière les coins arrondis du bandeau. */
  background: transparent;
  border-radius: var(--pm-radius-xl) var(--pm-radius-xl) 0 0;
  overflow: hidden;
  max-height: 75vh;
  display: flex;
  flex-direction: column;
  box-shadow: var(--pm-shadow-up);
}

/* Zone transparente sur la photo, sous les détails ouverts : un appui ferme les détails. */
.mobile-info-dismiss {
  position: absolute;
  inset: 0;
  z-index: 25;
}

.sheet-body {
  flex: 1;
  overflow-y: auto;
  /* Tirer vers le bas en haut du contenu ferme le panneau : pas de rebond ni de « tirer pour rafraîchir ». */
  overscroll-behavior: contain;
  /* Défilement vertical des détails conservé malgré le touch-action: none du visualiseur. */
  touch-action: pan-y;
  scrollbar-width: thin;
  /* Fond de la feuille sur la moitié basse (le haut reste transparent derrière les coins arrondis
     du bandeau) : arrivé en bas du contenu, le rebond du défilement laissait voir la barre
     d'actions sous la feuille. */
  background: linear-gradient(to bottom, transparent 50%, rgb(var(--v-theme-surface)) 50%);
}

/* Retour en place (geste relâché sans fermer) ; pas de transition pendant que le doigt tire. */
.mobile-info-sheet {
  transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.mobile-info-sheet--dragging {
  transition: none;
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
  cursor: zoom-in;
  box-shadow: var(--pm-shadow-lg);
  user-select: none;
}

/* Zoomée : la main pour déplacer l'image. */
.photo-wrapper--zoomed {
  cursor: grab;
}

.photo-wrapper--dragging {
  cursor: grabbing;
}

/* Zoom animé (molette, double-clic) ; pas pendant le glisser, l'image suit la souris. */
.photo-img--smooth {
  transition: transform 0.15s ease-out;
}

.photo-img {
  /* Plafonnée par l'espace réellement disponible (largeur du panneau d'infos + marges/gap
     soustraits) plutôt que par un simple 70vw fixe : sur une photo horizontale, 70vw + le
     panneau (jusqu'à 760px) dépassaient les 100vw de l'écran sur beaucoup de résolutions. Le
     panneau garde ainsi toujours sa largeur confortable, l'image ne rétrécit que sur les photos
     les plus larges — là où sans ce calcul elle aurait de toute façon fait déborder l'écran.
     `max()` en garde-fou : évite une largeur d'image absurde/négative si jamais le panneau
     venait à consommer presque tout l'espace disponible. */
  max-width: max(280px, calc(100vw - clamp(320px, 23vw, 510px) - 48px - var(--actions-bar-space, 0px)));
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

/* Lecteur vidéo : mêmes dimensions que la photo, fond noir derrière les bandes. Jamais plus haute
   que le cadre (80vh) : en vertical (90vh, .photo-img-vertical), le bas de la vidéo — et donc sa barre
   de lecture, son, plein écran — était coupé. */
.photo-video {
  display: block;
  background: rgb(var(--v-theme-pmBlack));
  cursor: default;
}

.photo-wrapper .photo-video {
  max-height: 80vh !important;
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
  width: clamp(320px, 23vw, 510px);
  height: 100%;
  flex-shrink: 0;
  overflow: visible;
}

/* Barre d'actions verticale (PC), à gauche de la photo : même carte « verre dépoli » que le
   panneau de détails à droite (.photo-info-panel, PhotoInfo.vue), calée sur le thème clair/sombre.
   Sa place (largeur + écart) est retirée de la largeur maximale de la photo. */
.photo-content:has(.desktop-actions-bar) {
  --actions-bar-space: 120px;
}

.desktop-actions-bar {
  align-self: center;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 96px;
  padding: 8px 6px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-surface), var(--pm-alpha-75));
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(var(--v-border-color), 0.15);
  box-shadow: var(--pm-shadow-lg);
  color: rgb(var(--v-theme-on-surface));
}

/* Bouton « Plus » pendant que son menu est ouvert. */
.desktop-actions-bar__btn--open {
  background: rgba(var(--v-theme-pmGray), var(--pm-alpha-18));
}

.desktop-actions-bar__btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 4px;
  border: none;
  border-radius: var(--pm-radius-md);
  background: none;
  color: inherit;
  cursor: pointer;
  transition: background 0.15s ease;
}

.desktop-actions-bar__btn:hover:not(:disabled) {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.desktop-actions-bar__btn:disabled {
  opacity: var(--pm-alpha-35);
  cursor: default;
}

.desktop-actions-bar__btn--danger {
  color: rgb(var(--v-theme-error));
}

/* « Voir l'album » : bouton plein, couleur primaire. */
.desktop-actions-bar__btn--primary,
.desktop-actions-bar__btn--primary:hover:not(:disabled) {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.desktop-actions-bar__btn--primary:hover:not(:disabled) {
  filter: brightness(1.1);
}

.desktop-actions-bar__label {
  font-size: var(--pm-text-xs);
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
}

@media (max-width: 1279px) {
  .photo-img {
    max-width: max(280px, calc(100vw - 280px - 48px - var(--actions-bar-space, 0px)));
  }

  .photo-info {
    width: 280px;
  }
}

/* Même traitement "verre" que .modal-close-btn (fond translucide + flou) : ces flèches n'avaient
   jusque-là aucun fond, juste une icône flottant sur le fond sombre — peu visible, aucune
   affordance de bouton cliquable. */
/* Sous la photo, centrée sur elle (hors du flux : la hauteur de la photo ne change pas). */
.photo-nav {
  position: absolute;
  top: calc(100% + 14px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 12px;
}

.photo-nav__count {
  min-width: 56px;
  padding: 4px 10px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-60));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-sm);
  font-weight: 600;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.photo-nav__btn {
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-60)) !important;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
}

.photo-nav__btn:hover {
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75)) !important;
}

.photo-nav__btn:disabled,
.photo-nav__btn.v-btn--disabled {
  opacity: var(--pm-alpha-35);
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

<!-- Menu « Plus » (mobile) : téléporté hors du composant par v-menu, styles non scopés. -->
<style>
.more-actions-menu {
  border-radius: var(--pm-radius-xl);
  box-shadow: var(--pm-shadow-lg);
}

.more-actions {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: min(290px, calc(100vw - 32px));
  padding: 8px;
  border-radius: var(--pm-radius-xl);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  border: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
  color: rgb(var(--v-theme-pmInk));
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

.more-actions--dark {
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-90));
  border-color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-8));
  color: rgb(var(--v-theme-pmWhite));
}

.more-actions__item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px;
  border: none;
  border-radius: var(--pm-radius-lg);
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background 0.15s ease;
}

.more-actions__item:active:not(:disabled) {
  background: rgba(var(--v-theme-pmGray), var(--pm-alpha-12));
}

.more-actions__item:disabled {
  opacity: var(--pm-alpha-50);
  cursor: default;
}

.more-actions__icon {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.more-actions--dark .more-actions__icon {
  background: rgba(var(--v-theme-pmLeaf), var(--pm-alpha-18));
  color: rgb(var(--v-theme-pmLeaf));
}

.more-actions__item--danger .more-actions__icon {
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  color: rgb(var(--v-theme-error));
}

.more-actions__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.more-actions__label {
  font-size: var(--pm-text-md);
  font-weight: 600;
  line-height: 1.25;
}

.more-actions__hint {
  margin-top: 1px;
  font-size: var(--pm-text-xs);
  line-height: 1.3;
  opacity: var(--pm-alpha-60);
}
</style>
