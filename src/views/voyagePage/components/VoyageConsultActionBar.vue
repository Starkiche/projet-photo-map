<template>
  <!-- En-tête du détail d'un album.
       - Mobile : bannière immersive (couverture pleine largeur, titre, dates et visibilité posés
         dessus), chiffres clés, résumé, carte.
       - PC : couverture (1/3) | infos de l'album (2/3), puis résumé | carte à 50/50 (l'un des deux
         seul : toute la largeur ; aucun des deux : pas de 2e ligne). -->
  <div v-if="voyageInfo" class="album-header" :class="{ 'album-header--mobile': mobile }">
    <!-- ───────── PC ───────── -->
    <template v-if="!mobile">
      <div class="album-desk">
        <div class="album-desk__photo">
          <v-img :src="coverSrc" cover height="100%" eager @error="coverFailed = true" />
          <button
            v-if="isAuthenticated && albumsOwner"
            type="button"
            class="album-hero__btn album-desk__back"
            :aria-label="backLabel"
            :title="backLabel"
            @click="goToAlbumsList()"
          >
            <v-icon :icon="mdiArrowLeft" size="20" color="pmWhite" />
          </button>
          <button
            v-if="canEditCover"
            type="button"
            class="album-hero__btn album-desk__cover-btn"
            aria-label="Changer la couverture"
            title="Changer la couverture"
            @click="openCoverPicker()"
          >
            <v-icon :icon="mdiCameraOutline" size="20" color="pmWhite" />
          </button>
        </div>

        <div class="album-desk__info">
          <span class="album-desk__visibility visibility-badge" :class="`visibility-badge--${visibility.color}`">
            <v-icon :icon="visibility.icon" size="14" />
            {{ visibility.label }}
          </span>
          <h1 class="album-desk__title">{{ voyageInfo.title }}</h1>
          <div v-if="datesLabel" class="album-desk__dates">
            <v-icon :icon="mdiCalendarRange" size="18" />
            {{ datesLabel }}<template v-if="dayCount"> · {{ dayCount }} jour{{ dayCount > 1 ? 's' : '' }}</template>
          </div>
          <div class="album-stats">
            <span class="album-stats__item">
              <v-icon :icon="mdiImageMultipleOutline" size="18" />
              {{ photos.length }} photo{{ photos.length > 1 ? 's' : '' }}
            </span>
            <span v-if="voyageInfo.countries.length" class="album-stats__item">
              <v-icon :icon="mdiEarth" size="18" />
              {{ voyageInfo.countries.join(', ') }}
            </span>
            <span v-for="location in voyageInfo.locations" :key="location" class="album-stats__item">
              <v-icon :icon="mdiMapMarkerOutline" size="18" />
              {{ location }}
            </span>
          </div>
          <div v-if="isAuthenticated || (isOwner && photos.length)" class="album-desk__actions">
            <BaseBtnPrimary
              v-if="isAuthenticated"
              text="Partager"
              :prepend-icon="mdiShareVariantOutline"
              variant="tonal"
              @click="openShare()"
            />
            <BaseBtnPrimary
              v-if="isOwner && photos.length"
              text="Télécharger"
              :prepend-icon="mdiTrayArrowDown"
              variant="tonal"
              @click="openZipConfirm()"
            />
          </div>
        </div>
      </div>

      <div
        v-if="hasResume || photosWithLoc.length"
        class="album-desk-row"
        :class="{ 'album-desk-row--split': hasResume && photosWithLoc.length }"
      >
        <div v-if="hasResume" class="album-desk__resume">
          <div class="album-body__label">Résumé</div>
          <p class="album-body__text">{{ voyageInfo.resume }}</p>
        </div>
        <div v-if="photosWithLoc.length" class="album-map">
          <PhotoMap key="map-consult" :photos="photosWithLoc" :height="340" thumbnails :on-photo-click="onPhotoClick" />
          <button type="button" class="album-map__expand" aria-label="Agrandir la carte" @click="openMapModal">
            <v-icon :icon="mdiFullscreen" size="20" color="pmWhite" />
          </button>
        </div>
      </div>
    </template>

    <!-- ───────── Mobile ───────── -->
    <template v-else>
      <div class="album-hero">
        <v-img :src="coverSrc" cover class="album-hero__img" eager @error="coverFailed = true" />
        <div class="album-hero__shade" />

        <!-- Mobile, propriétaire : appui sur la couverture = changer de photo de couverture. -->
        <AlbumCoverOverlay v-if="canEditCover && mobile" :photos="photos" :folder="voyageInfo.folder" />

        <!-- Retour à la liste des albums du propriétaire de l'album (le sien, ou celle de l'autre
           utilisateur dont on consulte l'album). Masqué pour un visiteur sans compte (liste privée). -->
        <button
          v-if="isAuthenticated && albumsOwner"
          type="button"
          class="album-hero__btn album-hero__back"
          :aria-label="backLabel"
          :title="backLabel"
          @click="goToAlbumsList()"
        >
          <v-icon :icon="mdiArrowLeft" size="20" color="pmWhite" />
        </button>

        <div v-if="canEditCover && !mobile" class="album-hero__actions">
          <button
            type="button"
            class="album-hero__btn"
            aria-label="Changer la couverture"
            title="Changer la couverture"
            @click="openCoverPicker()"
          >
            <v-icon :icon="mdiCameraOutline" size="20" color="pmWhite" />
          </button>
        </div>

        <div class="album-hero__content">
          <div class="album-hero__text">
            <h1 class="album-hero__title">{{ voyageInfo.title }}</h1>
            <div class="album-hero__meta">
              <span v-if="datesLabel" class="album-hero__dates">{{ datesLabel }}</span>
              <span class="album-hero__visibility visibility-badge" :class="`visibility-badge--${visibility.color}`">
                <v-icon :icon="visibility.icon" size="14" />
                {{ visibility.label }}
              </span>
            </div>
          </div>
          <!-- Partager / télécharger : en bas à droite, alignés sur le titre. -->
          <div v-if="isAuthenticated || (isOwner && photos.length)" class="album-hero__bottom-actions">
            <button
              v-if="isAuthenticated"
              type="button"
              class="album-hero__btn"
              aria-label="Partager l'album"
              title="Partager l'album"
              @click="openShare()"
            >
              <v-icon :icon="mdiShareVariantOutline" size="20" color="pmWhite" />
            </button>
            <!-- Propriétaire uniquement (même règle côté backend) : ZIP de toutes les photos en JPEG. -->
            <button
              v-if="isOwner && photos.length"
              type="button"
              class="album-hero__btn"
              :aria-label="`Télécharger les ${photos.length} photos (ZIP)`"
              :title="`Télécharger les ${photos.length} photos (ZIP)`"
              @click="openZipConfirm()"
            >
              <v-icon :icon="mdiTrayArrowDown" size="20" color="pmWhite" />
            </button>
          </div>
        </div>
      </div>

      <!-- Chiffres clés (le nombre de photos était auparavant dans la barre like / commentaires). -->
      <div class="album-stats">
        <span class="album-stats__item">
          <v-icon :icon="mdiImageMultipleOutline" size="18" />
          {{ photos.length }} photo{{ photos.length > 1 ? 's' : '' }}
        </span>
        <span v-if="dayCount" class="album-stats__item">
          <v-icon :icon="mdiCalendarRange" size="18" />
          {{ dayCount }} jour{{ dayCount > 1 ? 's' : '' }}
        </span>
        <span v-if="voyageInfo.countries.length" class="album-stats__item">
          <v-icon :icon="mdiEarth" size="18" />
          {{ voyageInfo.countries.join(', ') }}
        </span>
        <!-- Un chip par lieu. -->
        <span v-for="location in voyageInfo.locations" :key="location" class="album-stats__item">
          <v-icon :icon="mdiMapMarkerOutline" size="18" />
          {{ location }}
        </span>
      </div>

      <!-- Résumé et carte côte à côte (PC) seulement si les deux existent ; bloc résumé absent sans résumé. -->
      <div
        v-if="hasResume || photosWithLoc.length"
        class="album-body"
        :class="{ 'album-body--with-map': hasResume && photosWithLoc.length && !mobile }"
      >
        <div v-if="hasResume" class="album-body__resume">
          <div class="album-body__label">Résumé</div>
          <p class="album-body__text">{{ voyageInfo.resume }}</p>
        </div>

        <div v-if="photosWithLoc.length" class="album-map" :class="{ 'album-map--mobile': mobile }">
          <PhotoMap
            :key="mobile ? 'map-consult-mobile' : 'map-consult'"
            :photos="photosWithLoc"
            :height="mobile ? 320 : 340"
            thumbnails
            :on-photo-click="onPhotoClick"
          />
          <button type="button" class="album-map__expand" aria-label="Agrandir la carte" @click="openMapModal">
            <v-icon :icon="mdiFullscreen" size="20" color="pmWhite" />
          </button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import noPhotoImg from '@/assets/images/no-photo.png'
import PhotoMap from '@/components/app/PhotoMap.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import {
  mdiArrowLeft,
  mdiCalendarRange,
  mdiCameraOutline,
  mdiEarth,
  mdiFullscreen,
  mdiImageMultipleOutline,
  mdiLockOpenOutline,
  mdiLockOpenVariantOutline,
  mdiLockOutline,
  mdiMapMarkerOutline,
  mdiShareVariantOutline,
  mdiTrayArrowDown
} from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import AlbumCoverOverlay from './AlbumCoverOverlay.vue'
import ModalConfirmAlbumZip from './ModalConfirmAlbumZip.vue'
import ModalPickAlbumCover from './ModalPickAlbumCover.vue'
import ModalShareAlbum from './ModalShareAlbum.vue'
import ModalVoyageMap from './ModalVoyageMap.vue'

const { mobile } = useDisplay()
const { open } = useModalStore()
const authStore = useAuthStore()

interface IProps {
  photos: IPhoto[]
  voyageInfo?: IVoyage
  // Propriétaire de l'album : changer la couverture, télécharger le ZIP.
  canEditCover?: boolean
}

const props = defineProps<IProps>()
// Clic sur une vignette de la carte (bloc carte ou carte plein écran) : la page ouvre la photo
// dans le visualiseur (VoyageConsultPage.vue, qui connaît le propriétaire de l'album).
// `pile` : photos de la pile de la carte d'où vient la photo (seules à parcourir ensuite).
const emit = defineEmits<{ 'open-photo': [photo: IPhoto, pile?: IPhoto[]] }>()
const onPhotoClick = (photo: IPhoto, pile?: IPhoto[]) => emit('open-photo', photo, pile)

const isAuthenticated = computed(() => authStore.isAuthenticated)
const isOwner = computed(() => !!props.canEditCover)

// Propriétaire de l'album (fourni par le backend au détail d'un album) : la liste vers laquelle
// revenir est la sienne, pas forcément celle de l'utilisateur connecté.
const albumsOwner = computed(() => props.voyageInfo?.ownerUsername ?? authStore.currentUsername ?? '')
const backLabel = computed(() =>
  albumsOwner.value === authStore.currentUsername
    ? 'Retour à ma bibliothèque'
    : `Retour à la bibliothèque de ${albumsOwner.value}`
)
const goToAlbumsList = () => {
  if (albumsOwner.value) router.push({ name: RouteName.VOYAGES, params: { username: albumsOwner.value } })
}

const coverFailed = ref(false)
watch(
  () => props.voyageInfo?.picture,
  () => (coverFailed.value = false)
)
const coverSrc = computed(() => {
  const picture = props.voyageInfo?.picture
  return coverFailed.value || !picture || picture === 'Photo' ? noPhotoImg : picture
})

// Dates au format "jj-mm-aaaa" (cf. helpers/albumNoteDays.ts).
const parseDMYDash = (s?: string): Date | null => {
  const [dd, mm, yyyy] = (s ?? '').split('-')
  const date = new Date(Number(yyyy), Number(mm) - 1, Number(dd))
  return isNaN(date.getTime()) ? null : date
}

// Format court JJ/MM/AAAA : tient toujours sur une ligne dans la bannière.
const toShortDate = (s?: string) => {
  const date = parseDMYDash(s)
  if (!date) return ''
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`
}

const datesLabel = computed(() => {
  const start = toShortDate(props.voyageInfo?.startDate)
  const end = toShortDate(props.voyageInfo?.endDate)
  if (!start) return ''
  return !end || start === end ? start : `${start} → ${end}`
})

const dayCount = computed(() => {
  const start = parseDMYDash(props.voyageInfo?.startDate)
  const end = parseDMYDash(props.voyageInfo?.endDate)
  if (!start || !end) return 0
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1)
})

// Mêmes couleurs que le badge de la carte d'album dans la liste (VoyageCard.vue).
const VISIBILITY = {
  public: { icon: mdiLockOpenVariantOutline, label: 'Public', color: 'success' },
  followers: { icon: mdiLockOpenOutline, label: 'Abonnés seulement', color: 'warning' },
  private: { icon: mdiLockOutline, label: 'Privé', color: 'error' }
} as const
const visibility = computed(
  () => VISIBILITY[(props.voyageInfo?.visibility ?? 'public') as keyof typeof VISIBILITY] ?? VISIBILITY.public
)

const hasResume = computed(() => !!props.voyageInfo?.resume?.trim())

const photosWithLoc = computed(() => {
  if (!props.photos) {
    return []
  }
  // Test de vérité (et pas `!== 0`) : écarte aussi les coordonnées NaN d'anciennes photos dont
  // l'extraction GPS avait échoué — même filtrage que PhotoMap.vue, sinon carte grise sans marqueur.
  return props.photos.filter((photo) => photo.latitude && photo.longitude)
})

const openMapModal = () => {
  open({ component: ModalVoyageMap, componentProps: { photos: photosWithLoc.value, onPhotoClick } })
}

const openShare = () => {
  if (!props.voyageInfo) return
  open({ component: ModalShareAlbum, componentProps: { voyage: props.voyageInfo } })
}

// Téléchargement du ZIP : confirmation d'abord (ce qui va se passer, taille, durée).
const openZipConfirm = () => {
  if (!props.voyageInfo) return
  open({ component: ModalConfirmAlbumZip, componentProps: { voyage: props.voyageInfo } })
}

const openCoverPicker = () => {
  if (!props.voyageInfo) return
  open({ component: ModalPickAlbumCover, componentProps: { photos: props.photos, folder: props.voyageInfo.folder } })
}
</script>

<style scoped>
.album-header {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* --- PC : couverture | infos | résumé ----------------------------------------------------- */
.album-desk {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  gap: 28px;
  align-items: stretch;
}

/* 2e ligne : résumé | carte à 50/50, ou l'un des deux sur toute la largeur. */
.album-desk-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
}

.album-desk-row--split {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.album-desk__photo {
  position: relative;
  height: 300px;
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  box-shadow: var(--pm-shadow-lg);
}

.album-desk__back {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 1;
}

.album-desk__cover-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 1;
}

.album-desk__info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 12px;
}

.album-desk__visibility {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-xs);
  font-weight: 700;
}

.album-desk__title {
  margin: 0;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.album-desk__dates {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--pm-text-lg);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.album-desk__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}

/* Résumé : au plus la hauteur de la carte voisine (340 px), défilement si le texte est long. */
.album-desk__resume {
  min-width: 0;
  max-height: 340px;
  overflow-y: auto;
  padding: 20px 22px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), 0.08);
  box-shadow: var(--pm-shadow-lg);
}

/* --- Bannière --------------------------------------------------------------------------- */
.album-hero {
  position: relative;
  height: 380px;
  border-radius: var(--pm-radius-xl);
  overflow: hidden;
  box-shadow: var(--pm-shadow-lg);
}

/* Mobile : bord à bord (déborde du padding horizontal de 20px de la page). */
.album-header--mobile .album-hero {
  height: auto;
  aspect-ratio: 4 / 3;
  margin: 0 -20px;
  border-radius: 0 0 var(--pm-radius-xl) var(--pm-radius-xl);
}

.album-hero__img {
  position: absolute;
  inset: 0;
  height: 100%;
}

/* Dégradé : lisibilité du titre en bas et des icônes en haut, quelle que soit la photo. */
.album-hero__shade {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)) 0%,
    rgba(var(--v-theme-pmBlack), 0) 30%,
    rgba(var(--v-theme-pmBlack), 0) 45%,
    rgba(var(--v-theme-pmBlack), var(--pm-alpha-75)) 100%
  );
}

.album-hero__back {
  position: absolute;
  top: 14px;
  left: 14px;
  z-index: 3;
}

.album-hero__actions {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 3;
  display: flex;
  gap: 8px;
}

/* Même bouton "verre" que l'agrandissement de la carte. Icônes en blanc fixe (rgb(var(--v-theme-pmWhite))) : la couleur
   de thème "white" vaut rgb(var(--v-theme-pmInk)) en mode sombre (vuetify.ts), elles y devenaient quasi invisibles. */
.album-hero__btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-50));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  appearance: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    background 0.15s ease,
    transform 0.15s ease;
}

.album-hero__btn:hover {
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75));
}

.album-hero__btn:active {
  transform: scale(0.92);
}

.album-hero__btn:disabled {
  cursor: default;
}

.album-hero__content {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 3;
  display: flex;
  align-items: flex-end;
  gap: 12px;
  padding: 24px 28px;
  color: white;
  pointer-events: none;
}

/* Titre / dates dans leur propre colonne (rétrécissable), boutons Partager / Télécharger à
   droite, alignés en bas : le texte passe à la ligne dans sa colonne, sans jamais déborder sous
   les boutons. */
.album-hero__text {
  flex: 1 1 auto;
  min-width: 0;
}

.album-hero__bottom-actions {
  flex-shrink: 0;
  display: flex;
  gap: 8px;
  pointer-events: auto;
}

.album-hero__title {
  margin: 0;
  font-size: var(--pm-text-4xl);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.01em;
  text-shadow: 0 2px 12px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.album-hero__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin-top: 8px;
  font-size: var(--pm-text-lg);
  font-weight: 500;
  opacity: var(--pm-alpha-90);
}

/* Dates toujours sur une seule ligne (le badge de visibilité passe à la ligne si besoin). */
.album-hero__dates {
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.album-hero__visibility {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 10px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

/* Statut de l'album : même colorimétrie que dans la liste des albums (VoyageCard.vue) — texte
   vert / orange / rouge sur fond gris translucide, lisible sur une photo comme sur la page. */
.visibility-badge {
  background: rgba(var(--v-theme-pmGraphite), var(--pm-alpha-75));
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.visibility-badge--success {
  color: rgb(var(--v-theme-success));
}

.visibility-badge--warning {
  color: rgb(var(--v-theme-warning));
}

.visibility-badge--error {
  color: rgb(var(--v-theme-error));
}

.album-header--mobile .album-hero__content {
  padding: 16px 20px 14px;
}

.album-header--mobile .album-hero__title {
  font-size: var(--pm-text-3xl);
}

.album-header--mobile .album-hero__meta {
  font-size: var(--pm-text-sm);
}

/* Mobile : boutons un peu plus petits pour laisser la largeur au titre et aux dates. */
.album-header--mobile .album-hero__bottom-actions .album-hero__btn {
  width: 36px;
  height: 36px;
}

/* --- Chiffres clés ---------------------------------------------------------------------- */
.album-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.album-stats__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 6px 12px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-md);
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.album-stats__item .v-icon {
  color: rgb(var(--v-theme-primary));
}

/* --- Résumé + carte --------------------------------------------------------------------- */
.album-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.album-body--with-map {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  gap: 24px;
  align-items: start;
}

.album-body__resume {
  min-width: 0;
  padding: 20px 22px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), 0.08);
  box-shadow: var(--pm-shadow-lg);
}

.album-header--mobile .album-body__resume {
  padding: 16px;
}

.album-body__label {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
}

.album-body__text {
  margin: 8px 0 0;
  line-height: 1.6;
  white-space: pre-line;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-90));
}

.album-map {
  position: relative;
  border-radius: var(--pm-radius-xl);
  overflow: hidden;
  box-shadow: var(--pm-shadow-md);
}

/* Mobile : carte bord à bord, comme la bannière. */
.album-map--mobile {
  margin: 0 -20px;
  border-radius: 0;
}

/* Ouvre la carte en grand (ModalVoyageMap.vue). */
.album-map__expand {
  display: flex;
  align-items: center;
  justify-content: center;
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 500;
  width: 34px;
  height: 34px;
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

.album-map__expand:hover {
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75));
  transform: scale(1.05);
}

@media (max-width: 1100px) {
  .album-body--with-map {
    grid-template-columns: minmax(0, 1fr) 320px;
  }
}
</style>
