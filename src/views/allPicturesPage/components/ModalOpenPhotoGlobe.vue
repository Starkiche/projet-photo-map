<template>
  <BaseDialog fullscreen transparent>
    <template #dialog-text>
      <!-- Mobile : photo uniquement -->
      <div v-if="mobile" class="photo-viewer-mobile" @click.self="close()">
        <div
          style="position: relative; width: 100%; display: flex; justify-content: center; align-items: center"
          @touchstart.passive="onTouchStart"
          @touchend="onTouchEnd"
        >
          <img
            :key="currentPhoto.url"
            :src="currentPhoto.url || currentPhoto.full"
            :class="['photo-img', { 'photo-img-vertical': isPictureVertical(currentPhoto) }]"
          />
          <div class="modal-close-btn" @click="close()">
            <v-icon :icon="mdiClose" color="white" size="20"></v-icon>
          </div>
        </div>
        <!-- Carte de la communauté (Explorer) : propriétaire + "Voir l'album" en deux pastilles blanc
             grisé côte à côte (posé directement sur le fond sombre de la visionneuse, un bloc sans
             fond était peu lisible). Même info que PhotoInfo.vue côté desktop. -->
        <div v-if="currentOwner" class="d-flex justify-center flex-wrap ga-2 mt-3 px-3">
          <button type="button" class="photo-pill" @click="goToOwnerProfile()">
            <v-avatar size="28" :color="currentOwner.avatarUrl ? undefined : 'primary'">
              <v-img v-if="currentOwner.avatarUrl" :src="currentOwner.avatarUrl" cover />
              <span v-else class="pm-text-xs font-weight-bold" style="color: rgb(var(--v-theme-pmWhite))">{{ ownerInitial }}</span>
            </v-avatar>
            <span class="photo-pill__label">{{ ownerName }}</span>
          </button>
          <button type="button" class="photo-pill" @click="goToVoyagePage()">
            <span class="photo-pill__icon">
              <v-icon :icon="mdiImageMultiple" size="16" color="white" />
            </span>
            <span class="photo-pill__label">Voir l'album</span>
          </button>
        </div>
        <!-- Globe de profil : pas de propriétaire à afficher, bouton classique. -->
        <div v-else class="d-flex justify-center w-100 mt-2">
          <PmBtn text="Accéder à l'album correspondant" :append-icon="mdiImageMultiple" @click="goToVoyagePage()" />
        </div>
      </div>

      <!-- Desktop : photo + PhotoInfo (bouton voyage uniquement) -->
      <div v-else class="photo-viewer-desktop">
        <button v-if="hasNavigation" type="button" class="nav-btn" :disabled="currentIndex === 0" @click="goTo(currentIndex - 1)">
          <v-icon :icon="mdiChevronLeft" color="white" size="32" />
        </button>
        <div class="photo-content">
          <div class="photo-frame">
            <img
              :key="currentPhoto.url"
              :src="currentPhoto.url || currentPhoto.full"
              :class="['photo-img', { 'photo-img-vertical': isPictureVertical(currentPhoto) }]"
            />
            <div class="modal-close-btn" @click="close()">
              <v-icon :icon="mdiClose" color="white" size="20" />
            </div>
            <div v-if="hasNavigation" class="photo-counter photo-counter--overlay">{{ currentIndex + 1 }} / {{ photos!.length }}</div>
          </div>
          <!-- read-only : force l'affichage de "Accéder à l'album" (jusque-là réservé à la route
               /u/:username/globe) même ouvert depuis le globe communautaire d'Explorer — sans
               changement pour les actions de gestion, déjà invisibles ici faute d'is-own-content.
               owner : affiché par PhotoInfo au-dessus de la date, uniquement renseigné depuis le
               globe communautaire (voir PhotoGlobeCesium.vue). -->
          <PhotoInfo :photo="currentPhoto" :is-globe="true" read-only :owner="currentOwner" class="photo-info" />
        </div>
        <button
          v-if="hasNavigation"
          type="button"
          class="nav-btn"
          :disabled="currentIndex === photos!.length - 1"
          @click="goTo(currentIndex + 1)"
        >
          <v-icon :icon="mdiChevronRight" color="white" size="32" />
        </button>
      </div>
    </template>
  </BaseDialog>
</template>

<script lang="ts" setup>
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import { isPictureVertical } from '@/helpers/Photo.helper'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'
import PhotoInfo from '@/views/mainPicturesPage/components/PhotoInfo.vue'
import { mdiChevronLeft, mdiChevronRight, mdiClose, mdiImageMultiple } from '@mdi/js'
import useModalStore from '@/stores/modalStore'
import RouteName from '@/router/RouteName'
import router from '@/router'

interface IProps {
  photo: IPhoto
  // Renseigné uniquement depuis la carte de la communauté (Explorer) — transmis tel quel à
  // PhotoInfo, qui l'affiche au-dessus de la date. Sur le globe de profil /u/:username/globe, on
  // sait déjà à qui la photo appartient, pas besoin de ce bloc.
  owner?: IPhotoOwner
  // Photos d'une pile (globe de profil PhotoGlobeCesium.vue, carte de la communauté
  // CommunityPhotoMap.vue) : permet de passer de l'une à l'autre (flèches/clavier sur desktop,
  // swipe sur mobile), en partant de `photo`.
  photos?: IPhoto[]
  // Propriétaire de chaque photo de `photos` (même ordre) : une pile de la carte de la communauté
  // peut mélanger les photos de plusieurs comptes.
  owners?: (IPhotoOwner | undefined)[]
}

interface IPhotoOwner {
  username: string
  displayName?: string
  avatarUrl?: string
}

const props = defineProps<IProps>()

const { mobile } = useDisplay()
const { close } = useModalStore()

const currentIndex = ref(Math.max(0, props.photos?.findIndex((p) => (p.dbId ?? p.id) === (props.photo.dbId ?? props.photo.id)) ?? 0))
const hasNavigation = computed(() => (props.photos?.length ?? 0) > 1)
const currentPhoto = computed(() => (hasNavigation.value ? props.photos![currentIndex.value]! : props.photo))
const currentOwner = computed(() => (props.owners ? props.owners[currentIndex.value] : props.owner))

const goTo = (index: number) => {
  if (!props.photos || index < 0 || index >= props.photos.length) return
  currentIndex.value = index
}

const onKeydown = (e: KeyboardEvent) => {
  if (!hasNavigation.value) return
  if (e.key === 'ArrowLeft') goTo(currentIndex.value - 1)
  else if (e.key === 'ArrowRight') goTo(currentIndex.value + 1)
}

// Swipe horizontal (mobile) : seuil de 50px, et plus horizontal que vertical pour ne pas réagir
// à un simple tap ou à un geste vertical.
let touchStartX = 0
let touchStartY = 0
const onTouchStart = (e: TouchEvent) => {
  touchStartX = e.changedTouches[0]!.clientX
  touchStartY = e.changedTouches[0]!.clientY
}
const onTouchEnd = (e: TouchEvent) => {
  const dx = e.changedTouches[0]!.clientX - touchStartX
  const dy = e.changedTouches[0]!.clientY - touchStartY
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return
  goTo(currentIndex.value + (dx < 0 ? 1 : -1))
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

const ownerName = computed(() => currentOwner.value?.displayName || currentOwner.value?.username || '')
const ownerInitial = computed(() => ownerName.value.charAt(0).toUpperCase())

const goToOwnerProfile = () => {
  if (!currentOwner.value) return
  close()
  router.push({ name: RouteName.USER_PROFILE, params: { username: currentOwner.value.username } })
}

const goToVoyagePage = async () => {
  const voyageFolder = extractFolderFromPublicId(currentPhoto.value?.publicId || '')
  close()
  await router.push({
    name: RouteName.VOYAGE_CONSULT,
    params: {
      folder: voyageFolder
    }
  })
}

const extractFolderFromPublicId = (publicId: string): string => {
  const match = publicId.match(/^photos\/voyages\/([^/]+)/)
  return match && match[1] ? match[1] : ''
}
</script>

<style scoped>
/* Mobile */
.photo-viewer-mobile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100vw;
  height: 100vh;
}

/* Desktop */
.photo-viewer-desktop {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100vw;
  height: 100vh;
  padding: 16px;
  box-sizing: border-box;
}

/* Même mécanisme que .photo-content dans ModalOpenPhoto.vue (modal d'affichage "classique") :
   `align-items: stretch` étire .photo-info à la même hauteur que .photo-frame (déterminée par la
   photo elle-même) plutôt que de le laisser centré avec un vide au-dessus/en-dessous. `max-height`
   est nécessaire pour la même raison : sans elle, un panneau d'infos avec beaucoup de contenu
   étirerait la photo à sa hauteur à lui plutôt que l'inverse. */
.photo-content {
  display: flex;
  align-items: stretch;
  gap: 24px;
  max-height: 80vh;
}

.photo-frame {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  max-height: 80vh;
}

/* Bouton "verre" (fond translucide + flou) — même traitement que ModalOpenPhoto.vue, remplace
   l'ancien cercle blanc/rouge plein pour rester cohérent dans tout le viewer photo de l'app. */
.modal-close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  position: absolute;
  top: 0;
  right: 0;
  z-index: 10;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-60));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  box-shadow: var(--pm-shadow-strong);
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}

.modal-close-btn:hover {
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75));
  transform: scale(1.05);
}

.photo-img {
  max-width: 70vw;
  max-height: 80vh;
  object-fit: contain;
  display: block;
  transition: transform 0.15s ease-in-out;
  border-radius: var(--pm-radius-md);
  /* Même mise en valeur "photo flottante" que ModalOpenPhoto.vue, pour rester cohérent. */
  box-shadow: var(--pm-shadow-lg);
}

.photo-img-vertical {
  /* Plafonnée à 80vh (pas 90vh) : doit rester dans les clous de .photo-frame/.photo-content,
     eux-mêmes plafonnés à 80vh pour le calcul de hauteur de .photo-info — un écart ferait déborder
     la photo hors de son cadre sans que la hauteur du panneau ne suive. */
  max-width: 50vw !important;
  max-height: 80vh !important;
  object-fit: contain;
  display: block;
  transition: transform 0.15s ease-in-out;
  cursor: grab;
}

@media (max-width: 1279px) {
  .photo-img {
    max-width: 55vw;
  }
}

@media (max-width: 1023px) {
  .photo-img {
    max-width: 95vw;
    max-height: 75vh;
  }

  .photo-img-vertical {
    max-width: 85vw !important;
    max-height: 80vh !important;
  }
}

/* Flèches précédente/suivante (desktop), même traitement "verre" que .modal-close-btn. */
.nav-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  margin: 0 16px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-60));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  box-shadow: var(--pm-shadow-strong);
  cursor: pointer;
  transition: background 0.15s ease, opacity 0.15s ease;
}

.nav-btn:hover:not(:disabled) {
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75));
}

.nav-btn:disabled {
  opacity: var(--pm-alpha-35);
  cursor: default;
}

/* Pastilles sous la photo (mobile, carte de la communauté) : propriétaire et "Voir l'album".
   Claires sur le fond sombre de la visionneuse, couleurs fixes quel que soit le thème. */
.photo-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 60vw;
  padding: 4px 14px 4px 4px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmPaper), var(--pm-alpha-90));
  box-shadow: var(--pm-shadow-strong);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.15s ease;
}

.photo-pill:active {
  transform: scale(0.96);
}

/* Pastille "Voir l'album" : pastille ronde primary à la place de l'avatar, même taille (28px). */
.photo-pill__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
}

.photo-pill__label {
  overflow: hidden;
  color: rgb(var(--v-theme-pmInk));
  font-size: var(--pm-text-md);
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.photo-counter {
  padding: 2px 10px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-60));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-sm);
  font-weight: 600;
}

.photo-counter--overlay {
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
}

.photo-info {
  width: 300px;
  height: 100%;
  flex-shrink: 0;
}
</style>
