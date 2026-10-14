<template>
  <div
    class="photo-info-root"
    :class="{ 'photo-info-root--desktop': !mobile }"
    :style="actionsOpen ? { minHeight: `${actionsArcHeight}px` } : undefined"
  >
    <!-- En dehors de BaseExpansionPanels (title-slot) exprès : ce panneau est ouvert en permanence
         via `disabled`, et Vuetify rend alors le titre dans un <button disabled> natif — un
         `disabled` HTML bloque tout événement de clic sur SES DESCENDANTS, y compris ce menu s'il
         était placé dedans (repéré en testant réellement le clic, pas juste en relisant le code).
         Positionné en overlay absolu par-dessus la zone de titre à la place. Actions en arc vers
         le bas avec libellés à gauche (ArcActionMenu.vue, même mécanisme que le bouton de réglages
         de l'album). -->
    <div v-if="hasAnyPhotoAction" class="photo-info-menu-btn">
      <ArcActionMenu :actions="photoActions" @update:open="actionsOpen = $event" direction="down" :anchor-size="32">
        <template #activator="{ open, toggle }">
          <button
            type="button"
            class="photo-info-menu-btn__trigger"
            :aria-label="open ? 'Fermer les actions' : 'Modifier la photo'"
            :aria-expanded="open"
            @click="toggle"
          >
            <v-icon :icon="open ? mdiClose : mdiPencil" size="18" color="white" />
          </button>
        </template>
      </ArcActionMenu>
    </div>

    <BaseExpansionPanels :open="true" disabled :hide-actions="true" class="photo-info-panel">
      <template #expansion-panel-title>
        <div class="d-flex justify-center align-center w-100">
          <BaseTypography :variant="ITypographyVariant.h4" :text="photo?.title" class="font-weight-bold photo-info-title" />
        </div>
      </template>

      <template #expansion-panel-text>
        <div class="photo-info-scroll">
          <!-- <InfoContainer divider label="Nom:" :value="photo?.title" /> -->
          <div v-if="owner" class="photo-info-owner cursor-pointer mb-3" @click="goToOwnerProfile()">
            <v-avatar size="32" :color="owner.avatarUrl ? undefined : 'primary'">
              <v-img v-if="owner.avatarUrl" :src="owner.avatarUrl" cover />
              <span v-else class="text-caption font-weight-bold text-white">{{ ownerInitial }}</span>
            </v-avatar>
            <BaseTypography :text="ownerName" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
          </div>
          <InfoContainer v-if="photo?.date" divider :icon="mdiCalendarBlankOutline" label="Date" :value="formatPhotoDate(photo.date)" />
          <InfoContainer
            v-if="photo?.cameraModel"
            divider
            :icon="mdiCameraOutline"
            label="Appareil"
            :value="photo?.cameraModel"
          />
          <InfoContainer v-if="showMap(photo)" :icon="mdiMapMarkerOutline" :label="getLocationLabel" />
          <div class="mt-2 border rounded-lg" v-if="showMap(photo)">
            <PhotoMap :key="`map-${photo?.id}`" :photos="photo ? [photo] : []" disable-popup />
          </div>

          <div v-if="localTags.length > 0" class="d-flex flex-wrap align-center ga-1 mt-2">
            <v-chip v-for="tag in localTags" :key="tag" size="small" color="primary" variant="tonal">
              {{ tag }}
            </v-chip>
          </div>

          <div v-if="isGlobePage || isFeaturedPhotosPage || readOnly" class="d-flex justify-center w-100 mt-2">
            <BaseBtnPrimary
              class="text-decoration-underline"
              text="Accéder à l'album"
              :append-icon="mdiImageMultiple"
              @click="goToVoyagePage()"
            />
          </div>
          <div v-if="photo?.dbId" class="mt-3">
            <LikeButton target-type="photo" :target-id="photo.dbId" />
            <CommentThread :key="photo.dbId" target-type="photo" :target-id="photo.dbId" class="mt-2" />
          </div>
        </div>
      </template>
    </BaseExpansionPanels>
  </div>
</template>

<script setup lang="ts">
import ArcActionMenu, { type IArcAction } from '@/components/app/ArcActionMenu.vue'
import InfoContainer from '@/components/app/brand/InfoContainer.vue'
import CommentThread from '@/components/app/social/CommentThread.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { formatPhotoDate } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/interfaces/IPhoto'
import PhotoMap from '@/components/app/PhotoMap.vue'
import { computed, ref, watch } from 'vue'
import {
  mdiCalendarBlankOutline,
  mdiCameraOutline,
  mdiCheckCircle,
  mdiClose,
  mdiImageMultiple,
  mdiImageOutline,
  mdiMapMarkerOutline,
  mdiPencil,
  mdiStarOffOutline,
  mdiStarOutline,
  mdiTagOutline,
  mdiTrashCanOutline
} from '@mdi/js'
import RouteName from '@/router/RouteName'
import router from '@/router'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import { useModalStore } from '@/stores/modalStore'
import ModalEditPhoto from '@/views/voyagesPage/components/ModalEditPhoto.vue'
import ModalDeletePhoto from '@/views/voyagesPage/components/ModalDeletePhoto.vue'
import ModalPhotoTags from '@/views/voyagesPage/components/ModalPhotoTags.vue'
import { modifyPhotoEndpoint } from '@/services/photosService'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { useDisplay } from 'vuetify'
import useToast from '@/composables/utils/useToast'
interface IProps {
  isLoading?: boolean
  photo?: IPhoto
  isGlobe?: boolean
  // Le propriétaire de la photo consultée (déterminé par chaque page appelante — album, page
  // "photos à la une", carrousel du profil — qui sait déjà si on est sur son propre contenu) ;
  // détermine l'affichage des boutons modifier/supprimer. `PhotoInfo.vue` étant partagé entre les
  // profils de tout le monde, être simplement authentifié ne suffit pas : sans ce prop, n'importe
  // quel visiteur connecté voyait les boutons sur les photos des autres.
  isOwnContent?: boolean
  // Contexte de consultation externe (photo ouverte depuis le fil Explorer) : masque toutes les
  // actions de gestion propriétaire même si `isOwnContent` est vrai (gérer la photo se fait depuis
  // l'album lui-même, pas depuis un post du fil), et affiche toujours "Accéder à l'album".
  readOnly?: boolean
  // Renseigné uniquement depuis le globe de la communauté (Explorer) — sur le globe de profil
  // /u/:username/globe ou toute autre page, on sait déjà à qui la photo appartient, pas besoin de
  // ce bloc.
  owner?: { username: string; displayName?: string; avatarUrl?: string }
}

const route = useRoute()
const modalStore = useModalStore()
const toast = useToast()
const props = defineProps<IProps>()
const photo = computed(() => props.photo)
const { mobile } = useDisplay()
const authStore = useAuthStore()

// Les photos "à la une" sont désormais parcourues depuis la grille de la page profil elle-même
// (plus de page dédiée "Photos à la une") — ce nom reflète maintenant ce contexte précis.
const isFeaturedPhotosPage = route.name === RouteName.USER_PROFILE
const isGlobePage = route.name === RouteName.ALL_PICTURES
// "Définir comme couverture de l'album" n'a de sens que depuis le détail de l'album lui-même —
// sur la grille "Photos à la une" du profil, le bouton équivalent pour la mise en avant existe déjà
// juste en dessous, pas besoin d'y dupliquer aussi l'action couverture.
const isVoyageConsultPage = route.name === RouteName.VOYAGE_CONSULT
// Modifier/couverture/mise en avant : réservé au seul propriétaire de la photo (transmis par la
// page appelante), même un admin ne doit pas pouvoir éditer à sa place — même règle que le backend
// (isOwner dans ownership.ts).
const canEditPhoto = computed(() => !props.readOnly && !!props.isOwnContent)
// Supprimer reste une action de modération : propriétaire OU admin, cohérent avec canMutate() côté
// backend pour cette action précise (contrairement à canEditPhoto ci-dessus).
const canDeletePhoto = computed(() => !props.readOnly && (!!props.isOwnContent || authStore.isAdmin))
// Affiche le bouton menu (⋮) à côté du titre — masqué sur le globe (photo en lecture seule, cf.
// isGlobePage plus bas) ou si aucune action n'est disponible pour ce visiteur.
const hasAnyPhotoAction = computed(() => !isGlobePage && (canEditPhoto.value || canDeletePhoto.value))

// Arc ouvert : sur mobile, ce panneau est dans une zone qui défile (feuille du bas de
// ModalOpenPhoto.vue) — sans hauteur suffisante, l'arc vers le bas y serait coupé. On réserve donc
// sa hauteur : bouton (8 + 32) + écart (10) + une ligne de 54px par action + marge.
const actionsOpen = ref(false)
const actionsArcHeight = computed(() => 8 + 32 + 10 + photoActions.value.length * 54 + 16)

// Actions du bouton modifier (ArcActionMenu), dans l'ordre de l'arc (du haut vers le bas), les
// suppressions en dernier — mêmes conditions que l'ancien menu déroulant.
const photoActions = computed<IArcAction[]>(() => {
  const actions: IArcAction[] = []
  if (canEditPhoto.value) {
    actions.push({ key: 'edit', label: 'Modifier la photo', icon: mdiPencil, onClick: () => editPhoto(props.photo) })
    if (isVoyageConsultPage) {
      actions.push({
        key: 'cover',
        label: localIsMain.value ? "Couverture de l'album" : 'Définir comme couverture',
        icon: localIsMain.value ? mdiCheckCircle : mdiImageOutline,
        disabled: localIsMain.value || settingCover.value,
        onClick: () => setCoverPhoto(props.photo)
      })
    }
    actions.push({
      key: 'tags',
      label: localTags.value.length > 0 ? 'Modifier les tags' : 'Ajouter des tags',
      icon: mdiTagOutline,
      onClick: () => openTagsModal(props.photo)
    })
    if (!localIsFeatured.value) {
      actions.push({
        key: 'feature',
        // Le libellé porte l'explication que donnait le sous-titre de l'ancien menu.
        label: isFeaturedUnavailable.value ? 'À la une : album public uniquement' : 'Mettre à la une',
        icon: mdiStarOutline,
        disabled: isFeaturedUnavailable.value,
        onClick: () => openFeatureModal(props.photo)
      })
    }
    if (isFeaturedPhotosPage) {
      actions.push({
        key: 'unfeature',
        label: 'Retirer de la une',
        icon: mdiStarOffOutline,
        danger: true,
        disabled: removingFromFeatured.value,
        onClick: () => removeFromFeatured(props.photo)
      })
    }
  }
  if (canDeletePhoto.value) {
    actions.push({ key: 'delete', label: 'Supprimer la photo', icon: mdiTrashCanOutline, danger: true, onClick: () => deletePhoto(props.photo) })
  }
  return actions
})

// const COMMON_RATIOS = [
//   { label: '1/1', value: 1 },
//   { label: '3/2', value: 3 / 2 },
//   { label: '4/3', value: 4 / 3 },
//   { label: '2/3', value: 2 / 3 },
//   { label: '16/9', value: 16 / 9 },
//   { label: '9/16', value: 9 / 16 }
// ]

const showMap = (photo?: IPhoto): boolean => {
  if (!photo?.latitude || !photo?.longitude || props.isGlobe) {
    return false
  }
  return true
}

// const getClosestRatio = (photo?: IPhoto): string => {
//   if (!photo?.largeurPX || !photo.longueurPX) {
//     return 'unknown'
//   }

//   const w = photo.largeurPX
//   const h = photo.longueurPX

//   // carré
//   if (w === h) {
//     return 'square 1/1'
//   }

//   const orientation = w > h ? 'horizontal' : 'vertical'
//   const ratio = w / h

//   let closest = COMMON_RATIOS[0]
//   let minDiff = Infinity

//   for (const r of COMMON_RATIOS) {
//     const diff = Math.abs(ratio - r.value)
//     if (diff < minDiff) {
//       minDiff = diff
//       closest = r
//     }
//   }

//   return `${orientation} ${closest?.label}`
// }

const goToVoyagePage = async () => {
  const voyageFolder = extractFolderFromPublicId(props.photo?.publicId || '')
  const modalStore = useModalStore()
  modalStore.close()
  await router.push({
    name: RouteName.VOYAGE_CONSULT,
    params: {
      folder: voyageFolder
    }
  })
}

const editPhoto = (photo?: IPhoto) => {
  const folder = extractFolderFromPublicId(props.photo?.publicId ?? '')
  modalStore.open({
    component: ModalEditPhoto,
    componentProps: {
      photo: photo,
      folder,
      // Ce modal n'a pas accès à l'état "photos"/"voyageInfo" des pages appelantes (album, page
      // "photos à la une", carrousel du profil) — même contrainte que deletePhoto ci-dessous,
      // répercutée via l'event bus plutôt qu'un callback direct. Nécessaire notamment pour que la
      // carte d'album en haut de la page de consultation reflète tout de suite un changement de
      // photo de couverture, sans recharger la page.
      onPhotoUpdated: (updatedPhoto: IPhoto) => {
        bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: updatedPhoto })
      }
    }
  })
}

const deletePhoto = (photo?: IPhoto) => {
  if (!photo) return
  const folder = extractFolderFromPublicId(props.photo?.publicId ?? '')
  modalStore.open({
    component: ModalDeletePhoto,
    componentProps: {
      photo,
      folder,
      onDeleted: () => {
        bus.emit(EventBusName.PHOTO_DELETED, { folder, photoId: photo.id })
      }
    }
  })
}

// État local (plutôt que dérivé directement de `photo` à chaque rendu) pour refléter
// immédiatement le résultat d'un clic sur "Définir comme couverture"/"Mettre à la une" — le prop
// `photo` vient de la page appelante et n'est resynchronisé qu'au prochain événement
// PHOTO_UPDATED, pas nécessairement avant le prochain rendu de ce panneau.
const localIsMain = ref(props.photo?.isMain ?? false)
const localIsFeatured = ref(props.photo?.isDisplayedOnHomePage ?? false)
const localTags = ref<string[]>(props.photo?.tags ?? [])
watch(
  () => props.photo,
  (p) => {
    localIsMain.value = p?.isMain ?? false
    localIsFeatured.value = p?.isDisplayedOnHomePage ?? false
    localTags.value = p?.tags ?? []
  }
)

// La visibilité de la photo est toujours synchronisée avec celle de son album contenant (backend)
// — pas besoin d'un prop séparé pour connaître la visibilité de l'album.
const isFeaturedUnavailable = computed(() => photo.value?.visibility === 'private' || photo.value?.visibility === 'followers')

const settingCover = ref(false)

const setCoverPhoto = async (p?: IPhoto) => {
  if (!p) return
  const folder = extractFolderFromPublicId(p.publicId ?? '')
  settingCover.value = true
  try {
    await modifyPhotoEndpoint(p.id, folder, { isMain: true })
    localIsMain.value = true
    bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: { ...p, isMain: true } })
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : String(err) })
  } finally {
    settingCover.value = false
  }
}

// Mettre à la une passe par la modale de tags (au moins un est requis côté backend dès que
// isDisplayedOnHomePage devient vrai) — seulement affiché tant que la photo n'est pas déjà à la
// une (voir template), donc toujours en mode "featuring" ici.
const openFeatureModal = (p?: IPhoto) => {
  if (!p) return
  const folder = extractFolderFromPublicId(p.publicId ?? '')
  modalStore.open({
    component: ModalPhotoTags,
    componentProps: {
      photoId: p.id,
      folder,
      initialTags: localTags.value,
      isFeaturing: true,
      onConfirmed: (tags: string[]) => {
        localIsFeatured.value = true
        localTags.value = tags
        bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: { ...p, isDisplayedOnHomePage: true, tags } })
      }
    }
  })
}

// Gérer les tags indépendamment de la mise à la une — n'importe quelle photo peut désormais être
// taguée pour ressortir dans la recherche par thème, pas seulement celles à la une.
const openTagsModal = (p?: IPhoto) => {
  if (!p) return
  const folder = extractFolderFromPublicId(p.publicId ?? '')
  modalStore.open({
    component: ModalPhotoTags,
    componentProps: {
      photoId: p.id,
      folder,
      initialTags: localTags.value,
      isFeaturing: false,
      onConfirmed: (tags: string[]) => {
        localTags.value = tags
        bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: { ...p, tags } })
      }
    }
  })
}

const removingFromFeatured = ref(false)

const removeFromFeatured = async (photo?: IPhoto) => {
  if (!photo) return
  const folder = extractFolderFromPublicId(photo.publicId ?? '')
  removingFromFeatured.value = true
  try {
    await modifyPhotoEndpoint(photo.id, folder, { isDisplayedOnHomePage: false })
    bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: { ...photo, isDisplayedOnHomePage: false } })
    modalStore.close()
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : String(err) })
  } finally {
    removingFromFeatured.value = false
  }
}

const getLocationLabel = computed(() => {
  return 'Prise de la photo depuis:'
})

const ownerName = computed(() => props.owner?.displayName || props.owner?.username || '')
const ownerInitial = computed(() => ownerName.value.charAt(0).toUpperCase())

const goToOwnerProfile = () => {
  if (!props.owner) return
  modalStore.close()
  router.push({ name: RouteName.USER_PROFILE, params: { username: props.owner.username } })
}

/**
 * Extrait le nom du dossier à partir d'un publicId R2 de type 'photos/voyages/<folder>/<uuid>.webp'
 */
const extractFolderFromPublicId = (publicId: string): string => {
  const match = publicId.match(/^photos\/voyages\/([^/]+)/)
  return match && match[1] ? match[1] : ''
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
.photo-info-menu-btn__trigger {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: filter 0.15s ease;
}

.photo-info-menu-btn__trigger:hover {
  filter: brightness(1.1);
}

.photo-info-menu-btn__trigger :deep(.v-icon) {
  transition: transform 0.3s ease;
}

.photo-info-menu-btn__trigger[aria-expanded='true'] :deep(.v-icon) {
  transform: rotate(90deg);
}

.photo-info-owner {
  display: flex;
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
  background: rgba(var(--v-theme-surface), 0.72);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px !important;
  border: 1px solid rgba(var(--v-border-color), 0.15) !important;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.25);
}

.photo-info-panel :deep(.v-expansion-panel),
.photo-info-panel :deep(.v-expansion-panel-title),
.photo-info-panel :deep(.v-expansion-panel-text) {
  background: transparent;
}

.photo-info-panel :deep(.v-expansion-panel-title) {
  border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
}

.photo-info-title {
  letter-spacing: -0.01em;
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

.photo-info-root--desktop .photo-info-scroll {
  flex: 1 1 auto;
  overflow-y: auto;
  padding-right: 4px;
}
</style>
