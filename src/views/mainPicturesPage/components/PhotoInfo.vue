<template>
  <div
    class="photo-info-root"
    :class="{ 'photo-info-root--desktop': !mobile, 'photo-info-root--viewer': inViewer }"
    :style="actionsOpen ? { minHeight: `${actionsArcHeight}px` } : undefined"
  >
    <!-- En dehors de BaseExpansionPanels (title-slot) exprès : ce panneau est ouvert en permanence
         via `disabled`, et Vuetify rend alors le titre dans un <button disabled> natif — un
         `disabled` HTML bloque tout événement de clic sur SES DESCENDANTS, y compris ce menu s'il
         était placé dedans (repéré en testant réellement le clic, pas juste en relisant le code).
         Positionné en overlay absolu par-dessus la zone de titre à la place. Actions en arc vers
         le bas avec libellés à gauche (ArcActionMenu.vue, même mécanisme que le bouton de réglages
         de l'album). -->
    <div v-if="hasAnyPhotoAction && !inViewer && !hideActions" class="photo-info-menu-btn">
      <ArcActionMenu :actions="photoActions" @update:open="actionsOpen = $event" direction="down" :anchor-size="32">
        <template #activator="{ open, toggle }">
          <PmIconBtn :icon="open ? mdiClose : mdiPencil" :label="open ? 'Fermer les actions' : 'Modifier la photo'" size="sm" variant="solid" class="photo-info-menu-btn__trigger" :aria-expanded="open"
            @click="toggle" />
        </template>
      </ArcActionMenu>
    </div>

    <!-- Visualiseur mobile : en-tête unique collant (poignée + titre), à la place du bandeau de titre du
         panneau (masqué en CSS) et de la poignée qui était posée par ModalOpenPhoto.vue. Reste en haut
         quand le contenu défile. Un appui sur la poignée ferme la feuille. -->
    <header v-if="inViewer" class="photo-info-header">
      <button type="button" class="photo-info-header__handle" aria-label="Fermer les détails" @click="emit('close')">
        <span />
      </button>
      <BaseTypography
        :variant="ITypographyVariant.h4"
        :text="photo?.title"
        :title="photo?.title"
        class="font-weight-bold photo-info-title"
      />
    </header>

    <BaseExpansionPanels :open="true" disabled :hide-actions="true" class="photo-info-panel">
      <template #expansion-panel-title>
        <!-- Nom trop long : une ligne, tronqué avec « … » (nom complet au survol). -->
        <div v-if="!inViewer" class="d-flex justify-center align-center w-100 photo-info-title-wrap">
          <BaseTypography
            :variant="ITypographyVariant.h4"
            :text="photo?.title"
            :title="photo?.title"
            class="font-weight-bold photo-info-title"
          />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="photo-info-scroll">
          <!-- <InfoContainer divider label="Nom:" :value="photo?.title" /> -->
          <button v-if="displayedOwner" type="button" class="pm-btn-reset photo-info-owner mb-3" @click="goToOwnerProfile()">
            <v-avatar size="32" :color="displayedOwner.avatarUrl ? undefined : 'primary'">
              <v-img alt="" v-if="displayedOwner.avatarUrl" :src="displayedOwner.avatarUrl" cover />
              <span v-else class="pm-text-xs font-weight-bold text-white">{{ ownerInitial }}</span>
            </v-avatar>
            <BaseTypography
              :text="!owner && photo?.addedBy ? `Ajoutée par ${ownerName}` : ownerName"
              :variant="ITypographyVariant.body2"
              class="font-weight-semiBold"
            />
          </button>
          <!-- Visualiseur, sa propre photo : les personnes reconnues (données privées, PhotoFaces.vue). -->
          <PhotoFaces v-if="inViewer && isOwnContent && !readOnly" :photo="photo" class="mb-3" />
          <!-- Vues et téléchargements (visualiseur photo seulement) -->
          <div v-if="stats" class="photo-info-stats mb-3">
            <span><v-icon :icon="mdiEyeOutline" size="16" />{{ formatCount(stats.views, 'vue') }}</span>
            <span><v-icon :icon="mdiDownload" size="16" />{{ formatCount(stats.downloads, 'téléchargement') }}</span>
          </div>
          <!-- Sa propre photo : sa visibilité (public / abonnés / privé), au-dessus de la date -->
          <div v-if="ownVisibility" class="d-flex justify-center mb-3">
            <!-- Un clic ouvre la modale de visibilité (même action que dans le menu de la photo) -->
            <v-chip
              size="small"
              variant="tonal"
              :color="ownVisibility.color"
              class="font-weight-semiBold"
              title="Changer la visibilité"
              @click="photo && changeVisibility(photo)"
            >
              <v-icon :icon="ownVisibility.icon" size="14" start />
              {{ ownVisibility.label }}
              <v-icon :icon="mdiChevronDown" size="14" end />
            </v-chip>
          </div>
          <!-- Album de la photo, quand elle est vue hors de son album (« Toutes mes photos », globe,
               vitrine) : un appui ouvre l'album. Indépendant de hideAlbumLink (bouton « Voir l'album »). -->
          <div class="photo-info-card">
            <div
              v-if="photo?.albumTitle && !isOnThisAlbumPage"
              class="cursor-pointer"
              role="link"
              tabindex="0"
              :title="`Ouvrir l'album « ${photo.albumTitle} »`"
              @click="goToVoyagePage()"
              @keydown.enter.prevent="goToVoyagePage()"
            >
              <InfoContainer divider :icon="mdiImageMultiple" label="Album" :value="photo.albumTitle" />
            </div>
            <InfoContainer
              v-if="photo?.date"
              divider
              :icon="mdiCalendarBlankOutline"
              label="Date"
              :value="formatPhotoDate(photo.date)"
            />
            <InfoContainer
              v-if="photo?.cameraModel"
              divider
              :icon="mdiCameraOutline"
              label="Appareil"
              :value="photo?.cameraModel"
            />
          </div>
          <div v-if="showMap(photo)" class="photo-info-card photo-info-card--map">
            <InfoContainer :icon="mdiMapMarkerOutline" :label="getLocationLabel" />
            <div class="photo-info-map">
              <PhotoMap :key="`map-${photo?.id}`" :photos="photo ? [photo] : []" disable-popup />
            </div>
          </div>

          <!-- Tags : chacun ouvre la recherche par thème ; ses propres photos, saisie sur place. -->
          <PhotoTagsField
            v-if="localTags.length > 0 || canEditPhoto"
            ref="tagsFieldRef"
            :photo="photo"
            :editable="canEditPhoto"
            class="mt-3"
          />

          <!-- Feuille de détails du visualiseur mobile (inViewer) : "Voir l'album", sauf si on est déjà
               sur la page de cet album. Ailleurs : "Accéder à l'album" dans les contextes habituels. -->
          <div
            v-if="!hideAlbumLink && (inViewer ? !isOnThisAlbumPage : isGlobePage || isFeaturedPhotosPage || readOnly)"
            class="d-flex justify-center w-100 mt-2"
          >
            <PmBtn class="text-decoration-underline" :text="inViewer ? 'Voir l\'album' : 'Accéder à l\'album'" :append-icon="mdiImageMultiple" @click="goToVoyagePage()" />
          </div>
          <!-- Likes et commentaires réservés aux membres (pas au visiteur d'un album public partagé). -->
          <div v-if="photo?.dbId && authStore.isAuthenticated" class="mt-3">
            <LikeButton target-type="photo" :target-id="photo.dbId" />
            <CommentThread :key="photo.dbId" target-type="photo" :target-id="photo.dbId" class="mt-2" />
          </div>
        </div>
      </template>
    </BaseExpansionPanels>
  </div>
</template>

<script setup lang="ts">
import PhotoFaces from '@/components/app/faces/PhotoFaces.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import ArcActionMenu from '@/components/app/ArcActionMenu.vue'
import InfoContainer from '@/components/app/brand/InfoContainer.vue'
import CommentThread from '@/components/app/social/CommentThread.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { photoFolderOf } from '@/composables/photos/photoFolder'
import { usePhotoActions } from '@/composables/photos/usePhotoActions'
import { formatPhotoDate } from '@/helpers/Date.helper'
import { photoVisibilityOption } from '@/views/voyagePage/constants/photoVisibility'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/interfaces/IPhoto'
import PhotoMap from '@/components/app/PhotoMap.vue'
import PhotoTagsField from '@/components/app/tags/PhotoTagsField.vue'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import {
  mdiCalendarBlankOutline,
  mdiCameraOutline,
  mdiChevronDown,
  mdiClose,
  mdiDownload,
  mdiEyeOutline,
  mdiImageMultiple,
  mdiMapMarkerOutline,
  mdiPencil
} from '@mdi/js'
import RouteName from '@/router/RouteName'
import router from '@/router'
import { isGlobeRoute } from '@/views/homePage/helpers/profileSections'
import { useAuthStore } from '@/stores/authStore'
import { useModalStore } from '@/stores/modalStore'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import { formatCount } from '@/helpers/count.helper'
import type { IPhotoStats } from '@/services/photosService'
interface IProps {
  isLoading?: boolean
  photo?: IPhoto
  isGlobe?: boolean
  // Le propriétaire de la photo consultée (déterminé par chaque page appelante — album, vitrine du
  // profil — qui sait déjà si on est sur son propre contenu) ; détermine l'affichage des actions
  // de gestion. `PhotoInfo.vue` étant partagé entre les profils de tout le monde, être simplement
  // authentifié ne suffit pas : sans ce prop, n'importe quel visiteur connecté voyait les boutons
  // sur les photos des autres.
  isOwnContent?: boolean
  // Contexte de consultation externe (photo ouverte depuis le fil Explorer) : masque toutes les
  // actions de gestion propriétaire même si `isOwnContent` est vrai (gérer la photo se fait depuis
  // l'album lui-même, pas depuis un post du fil), et affiche toujours "Accéder à l'album".
  readOnly?: boolean
  // Renseigné uniquement depuis le globe de la communauté (Explorer) — sur le globe de profil
  // /u/:username/globe ou toute autre page, on sait déjà à qui la photo appartient, pas besoin de
  // ce bloc.
  owner?: { username: string; displayName?: string; avatarUrl?: string }
  // Créateur d'un album partagé : peut retirer les photos des membres.
  canDeleteAny?: boolean
  // Affiché dans la feuille de détails du visualiseur mobile (ModalOpenPhoto.vue) : pas de bouton
  // d'actions (déjà dans la barre d'actions du visualiseur), et "Voir l'album" au lieu de
  // "Accéder à l'album".
  inViewer?: boolean
  // Visualiseur PC : actions déjà dans la barre verticale à gauche de la photo (ModalOpenPhoto.vue).
  hideActions?: boolean
  // Visualiseur (ModalOpenPhoto.vue) : « Voir l'album » est dans sa barre d'actions.
  hideAlbumLink?: boolean
  // Vues et téléchargements de la photo (visualiseur, cf. recordPhotoView).
  stats?: IPhotoStats | null
  // Visualiseur mobile : action « Tags » touchée, la saisie des tags s'ouvre (feuille des détails).
  editTags?: boolean
}

const route = useRoute()
const modalStore = useModalStore()
const authStore = useAuthStore()

// Sa propre photo : sa visibilité, en chip cliquable (ouvre la modale de visibilité) dans les détails
const ownVisibility = computed(() =>
  props.isOwnContent && !props.readOnly && props.photo?.publicId && !props.photo.albumShared
    ? photoVisibilityOption(props.photo.visibility)
    : null
)
const props = defineProps<IProps>()
const emit = defineEmits<{ close: [] }>()
const photo = computed(() => props.photo)
const { mobile } = useDisplay()

// Vitrine du profil et globe : contexte utilisé par le bouton "Accéder à l'album" (cf. template).
const isFeaturedPhotosPage = route.name === RouteName.USER_PROFILE
const isGlobePage = isGlobeRoute(route)
// Déjà sur la page de l'album de cette photo : "Voir l'album" n'a pas lieu d'être.
const isOnThisAlbumPage = computed(
  () =>
    route.name === RouteName.VOYAGE_CONSULT &&
    route.params.folder === (props.photo ? photoFolderOf(props.photo) : '')
)

// Actions de gestion (modifier, couverture, tags, vitrine, supprimer) : composable partagé avec la
// barre d'actions du visualiseur mobile (ModalOpenPhoto.vue).
const tagsFieldRef = ref<InstanceType<typeof PhotoTagsField>>()
const openTagsEditor = () => {
  tagsFieldRef.value?.openEditor()
  void nextTick(() => tagsFieldRef.value?.$el?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }))
  return !!tagsFieldRef.value
}

const {
  actions: photoActions,
  hasAnyPhotoAction,
  canEditPhoto,
  localTags,
  changeVisibility
} = usePhotoActions(photo, {
  isOwnContent: () => !!props.isOwnContent,
  readOnly: () => !!props.readOnly,
  canDeleteAny: () => !!props.canDeleteAny,
  // Action « Tags » du menu de la photo : la saisie s'ouvre ici, sur place.
  onEditTags: openTagsEditor
})

watch(
  () => props.editTags,
  (open) => {
    if (open) void nextTick(openTagsEditor)
  }
)
onMounted(() => {
  if (props.editTags) void nextTick(openTagsEditor)
})

// Arc ouvert : sur mobile, ce panneau est dans une zone qui défile (feuille du bas de
// ModalOpenPhoto.vue) — sans hauteur suffisante, l'arc vers le bas y serait coupé. On réserve donc
// sa hauteur : bouton (8 + 32) + écart (10) + une ligne de 54px par action + marge.
const actionsOpen = ref(false)
const actionsArcHeight = computed(() => 8 + 32 + 10 + photoActions.value.length * 54 + 16)

const showMap = (photo?: IPhoto): boolean => {
  if (!photo?.latitude || !photo?.longitude || props.isGlobe) {
    return false
  }
  return true
}

const goToVoyagePage = async () => {
  const voyageFolder = props.photo ? photoFolderOf(props.photo) : ''
  modalStore.close()
  await router.push({
    name: RouteName.VOYAGE_CONSULT,
    params: {
      folder: voyageFolder
    }
  })
}

const getLocationLabel = computed(() => {
  return 'Prise de la photo depuis:'
})

// Propriétaire affiché : celui passé par la page (globe), sinon l'auteur d'une photo d'album partagé.
const displayedOwner = computed(() => props.owner ?? props.photo?.addedBy)
const ownerName = computed(() => displayedOwner.value?.displayName || displayedOwner.value?.username || '')
const ownerInitial = computed(() => ownerName.value.charAt(0).toUpperCase())

const goToOwnerProfile = () => {
  if (!displayedOwner.value) return
  modalStore.close()
  router.push({ name: RouteName.USER_PROFILE, params: { username: displayedOwner.value.username } })
}
</script>

<style scoped>
.photo-info-root {
  position: relative;
}

.photo-info-menu-btn {
  position: absolute;
  /* Le bandeau de titre (BaseExpansionPanels, `v-expansion-panel max-height="3rem"`) fait 48px de
     haut — (48 - 32) / 2 pour centrer verticalement ce bouton de 32px dedans. Un `top` en dur
     plutôt que `top: 50%; transform: translateY(-50%)` car le parent positionné (`.photo-info-root`)
     englobe tout le panneau (titre + contenu déplié), pas seulement ce bandeau. */
  top: 8px;
  right: 12px;
  z-index: 5;
  width: 32px;
  height: 32px;
}

/* Bouton rond plein primary (demande explicite, à la place de l'ancien bouton "verre"). */

.photo-info-menu-btn__trigger :deep(.v-icon) {
  transition: transform 0.3s ease;
}

.photo-info-menu-btn__trigger[aria-expanded='true'] :deep(.v-icon) {
  transform: rotate(90deg);
}

.photo-info-stats {
  display: flex;
  justify-content: center;
  gap: 16px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.photo-info-stats span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.photo-info-owner {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

/* Carte "verre dépoli" : fond translucide + flou, calé sur le thème courant (clair/sombre) plutôt
   qu'une couleur fixe — LikeButton/CommentThread affichés plus bas gardent leurs propres couleurs
   de texte habituelles (theme-aware elles aussi), il fallait donc rester dans le même thème pour
   ne pas les rendre illisibles. Remplace l'ancien bandeau de titre "plein primary" + bordure
   primary, jugés trop basiques. */
.photo-info-panel {
  background: rgba(var(--v-theme-surface), var(--pm-alpha-75));
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: var(--pm-radius-lg) !important;
  border: 1px solid rgba(var(--v-border-color), 0.15) !important;
  box-shadow: var(--pm-shadow-lg);
}

.photo-info-panel :deep(.v-expansion-panel),
.photo-info-panel :deep(.v-expansion-panel-title),
.photo-info-panel :deep(.v-expansion-panel-text) {
  background: transparent;
}

/* Bloc du titre : fond primaire et texte blanc, quel que soit le thème (tous les visualiseurs). */
.photo-info-panel :deep(.v-expansion-panel-title) {
  background: rgb(var(--v-theme-primary)) !important;
  border-radius: var(--pm-radius-lg) var(--pm-radius-lg) 0 0;
  opacity: 1 !important;
  /* Le titre peut rétrécir (nom tronqué au lieu de déborder). */
  min-width: 0;
  overflow: hidden;
}

.photo-info-panel :deep(.v-expansion-panel-title__overlay) {
  display: none;
}

.photo-info-title-wrap {
  min-width: 0;
  overflow: hidden;
}

.photo-info-title {
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  letter-spacing: -0.01em;
  /* BaseTypography pose sa couleur en style inline : !important pour imposer le blanc. */
  color: rgb(var(--v-theme-pmWhite)) !important;
}

/* Sur PC : la hauteur du panneau (titre + détails + likes/commentaires, tout en une colonne) est
   calée sur celle de la photo — `.photo-content` dans ModalOpenPhoto.vue étire ses deux enfants
   à la même hauteur (flex `align-items: stretch`). Cette chaîne de hauteurs à 100% doit être
   propagée à travers `v-expansion-panels`/`v-expansion-panel`/`v-expansion-panel-text` (Vuetify)
   jusqu'à notre propre conteneur `.photo-info-scroll`, seul élément qui scrolle réellement —
   sans ça un fil de commentaires long ferait déborder toute la modale plutôt que de scroller
   dans sa propre zone. Sur mobile, la feuille du bas gère déjà son propre scroll : ces règles ne
   s'appliquent pas (classe `--desktop` conditionnée sur `!mobile`).
*/
.photo-info-root--desktop {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.photo-info-root--desktop :deep(.v-expansion-panels) {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  margin-bottom: 0;
}

.photo-info-root--desktop :deep(.v-expansion-panel) {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.photo-info-root--desktop :deep(.v-expansion-panel__shadow) {
  display: none;
}

.photo-info-root--desktop :deep(.v-expansion-panel-text) {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.photo-info-root--desktop :deep(.v-expansion-panel-text__wrapper) {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  padding-bottom: 12px;
}

.photo-info-scroll {
  min-height: 0;
}

/* Cartes d'infos (album / date / appareil, lieu + carte) : fond teinté du thème, coins arrondis.
   Le dernier séparateur de chaque carte est masqué (les lignes portent toutes `divider`). */
.photo-info-card {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  border-radius: var(--pm-radius-md);
  padding: 2px 14px;
  margin-bottom: 12px;
}

.photo-info-card:empty {
  display: none;
}

.photo-info-card > :last-child :deep(.v-divider) {
  display: none;
}

.photo-info-card--map {
  padding-bottom: 14px;
}

.photo-info-map {
  margin-top: 6px;
  border-radius: var(--pm-radius-sm);
  overflow: hidden;
}

/* Feuille de détails du visualiseur mobile : bandeau primary continu avec la poignée (cf.
   ModalOpenPhoto.vue), puis contenu à plat sur le fond de la feuille — sans carte « verre », sans
   ombre ni fond propre (c'est ce qui laissait une bande grise sous le contenu). */
.photo-info-root--viewer .photo-info-panel {
  background: rgb(var(--v-theme-surface));
  padding-bottom: calc(16px + env(safe-area-inset-bottom));
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  border: none !important;
  border-radius: 0 !important;
  box-shadow: none;
}

.photo-info-root--viewer .photo-info-panel :deep(.v-expansion-panel) {
  box-shadow: none;
}

.photo-info-root--viewer .photo-info-panel :deep(.v-expansion-panel__shadow) {
  display: none;
}

/* Le bandeau de titre du panneau est remplacé par .photo-info-header (collant). */
.photo-info-root--viewer .photo-info-panel :deep(.v-expansion-panel-title) {
  display: none;
}

/* Pas de liseré sous l'en-tête : bordure du haut (`border-t-sm`) posée par BaseExpansionPanels. */
.photo-info-root--viewer .photo-info-panel :deep(.v-expansion-panel-text) {
  border-top: none !important;
}

.photo-info-header {
  position: sticky;
  top: 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 52px 14px;
  background: rgb(var(--v-theme-primary));
  /* Mêmes coins que la feuille (ModalOpenPhoto.vue) : un élément collant peut échapper à son
     `overflow: hidden`, et laissait alors dépasser un coin carré vert. */
  border-radius: var(--pm-radius-xl) var(--pm-radius-xl) 0 0;
}

.photo-info-header__handle {
  display: flex;
  justify-content: center;
  width: 100%;
  padding: 10px 0 8px;
  cursor: pointer;
  appearance: none;
  background: transparent;
  border: none;
}

.photo-info-header__handle span {
  width: 40px;
  height: 4px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-60));
}

.photo-info-header .photo-info-title {
  font-size: var(--pm-text-xl);
}

.photo-info-root--viewer .photo-info-panel :deep(.v-expansion-panel-text__wrapper) {
  padding: 18px 16px 8px;
}

.photo-info-root--viewer .photo-info-owner {
  justify-content: flex-start;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  border-radius: var(--pm-radius-pill);
  padding: 6px 14px 6px 6px;
  width: fit-content;
  margin-left: auto;
  margin-right: auto;
}

.photo-info-root--viewer .photo-info-stats span {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  border-radius: var(--pm-radius-pill);
  padding: 4px 10px;
}

.photo-info-root--desktop .photo-info-scroll {
  flex: 1 1 auto;
  overflow-y: auto;
  padding-right: 4px;
}
</style>
