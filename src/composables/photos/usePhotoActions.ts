import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import type { IArcAction } from '@/components/app/ArcActionMenu.vue'
import useToast from '@/composables/utils/useToast'
import type { IPhoto } from '@/interfaces/IPhoto'
import RouteName from '@/router/RouteName'
import { downloadPhotoFile, modifyPhotoEndpoint } from '@/services/photosService'
import { useAuthStore } from '@/stores/authStore'
import { useModalStore } from '@/stores/modalStore'
import ModalDeletePhoto from '@/views/voyagesPage/components/ModalDeletePhoto.vue'
import ModalEditPhoto from '@/views/voyagesPage/components/ModalEditPhoto.vue'
import ModalPhotoTags from '@/views/voyagesPage/components/ModalPhotoTags.vue'
import {
  mdiDownload,
  mdiPencil,
  mdiStarOffOutline,
  mdiStarOutline,
  mdiTagOutline,
  mdiTrashCanOutline
} from '@mdi/js'
import { computed, ref, watch, type Ref } from 'vue'
import { useRoute } from 'vue-router'

// Action d'une photo : utilisable telle quelle par ArcActionMenu (panneau de détails, PhotoInfo.vue),
// et par la barre d'actions du visualiseur mobile (ModalOpenPhoto.vue), qui affiche `shortLabel`
// sous l'icône de chaque action.
export interface IPhotoAction extends IArcAction {
  shortLabel?: string
}

/**
 * Extrait le nom du dossier à partir d'un publicId R2 de type 'photos/voyages/<folder>/<uuid>.webp'
 */
export const extractFolderFromPublicId = (publicId: string): string => {
  const match = publicId.match(/^photos\/voyages\/([^/]+)/)
  return match && match[1] ? match[1] : ''
}

/**
 * Actions de gestion d'une photo (modifier, couverture, tags, vitrine, supprimer) + téléchargement,
 * partagées par le panneau de détails (PhotoInfo.vue) et le visualiseur mobile (ModalOpenPhoto.vue).
 * `isOwnContent` / `readOnly` : contexte de la page appelante (cf. props de PhotoInfo.vue).
 */
export const usePhotoActions = (
  photo: Ref<IPhoto | undefined>,
  context: { isOwnContent: () => boolean; readOnly: () => boolean }
) => {
  const route = useRoute()
  const modalStore = useModalStore()
  const toast = useToast()
  const authStore = useAuthStore()

  // Les photos "vitrine" sont parcourues depuis la grille de la page profil elle-même.
  const isFeaturedPhotosPage = route.name === RouteName.USER_PROFILE
  const isGlobePage = route.name === RouteName.ALL_PICTURES

  // Modifier/vitrine : réservé au seul propriétaire de la photo (transmis par la page
  // appelante), même un admin ne doit pas pouvoir éditer à sa place — même règle que le backend
  // (isOwner dans ownership.ts).
  const canEditPhoto = computed(() => !context.readOnly() && context.isOwnContent())
  // Supprimer reste une action de modération : propriétaire OU admin, cohérent avec canMutate() côté
  // backend pour cette action précise.
  const canDeletePhoto = computed(() => !context.readOnly() && (context.isOwnContent() || authStore.isAdmin))
  // Bouton d'actions du panneau de détails : masqué sur le globe (lecture seule) ou sans action.
  const hasAnyPhotoAction = computed(() => !isGlobePage && (canEditPhoto.value || canDeletePhoto.value))

  // État local (plutôt que dérivé directement de `photo` à chaque rendu) pour refléter
  // immédiatement le résultat d'une action — le prop `photo` vient de la page appelante et n'est
  // resynchronisé qu'au prochain événement PHOTO_UPDATED.
  const localIsFeatured = ref(photo.value?.isDisplayedOnHomePage ?? false)
  const localTags = ref<string[]>(photo.value?.tags ?? [])
  watch(photo, (p) => {
    localIsFeatured.value = p?.isDisplayedOnHomePage ?? false
    localTags.value = p?.tags ?? []
  })

  // La visibilité de la photo est toujours synchronisée avec celle de son album (backend).
  const isFeaturedUnavailable = computed(() => photo.value?.visibility === 'private' || photo.value?.visibility === 'followers')

  // Les modales ouvertes depuis une photo s'empilent sur le visualiseur au lieu de le remplacer :
  // en les fermant, on revient sur la photo consultée (cf. modalStore, AppLayoutModal.vue).
  const STACKED = { stacked: true }

  const removingFromFeatured = ref(false)
  const downloading = ref(false)

  const editPhoto = (p: IPhoto) => {
    const folder = extractFolderFromPublicId(p.publicId ?? '')
    modalStore.open({
      component: ModalEditPhoto,
      componentProps: {
        photo: p,
        folder,
        // Les pages appelantes (album, vitrine du profil…) se mettent à jour via l'event bus.
        onPhotoUpdated: (updatedPhoto: IPhoto) => {
          bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: updatedPhoto })
        }
      }
    }, STACKED)
  }

  const deletePhoto = (p: IPhoto) => {
    const folder = extractFolderFromPublicId(p.publicId ?? '')
    modalStore.open({
      component: ModalDeletePhoto,
      componentProps: {
        photo: p,
        folder,
        onDeleted: () => {
          bus.emit(EventBusName.PHOTO_DELETED, { folder, photoId: p.id })
          // La modale de suppression (empilée) s'est déjà refermée en revenant sur le visualiseur :
          // on referme aussi celui-ci, qui afficherait sinon la photo supprimée.
          modalStore.close()
        }
      }
    }, STACKED)
  }

  // Afficher en vitrine passe par la modale de tags (au moins un est requis côté backend dès que
  // isDisplayedOnHomePage devient vrai).
  const openFeatureModal = (p: IPhoto) => {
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
    }, STACKED)
  }

  // Tags indépendants de la vitrine : n'importe quelle photo peut être taguée pour ressortir dans la
  // recherche par thème.
  const openTagsModal = (p: IPhoto) => {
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
    }, STACKED)
  }

  const removeFromFeatured = async (p: IPhoto) => {
    const folder = extractFolderFromPublicId(p.publicId ?? '')
    removingFromFeatured.value = true
    try {
      await modifyPhotoEndpoint(p.id, folder, { isDisplayedOnHomePage: false })
      localIsFeatured.value = false
      bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: { ...p, isDisplayedOnHomePage: false } })
      // Sur le profil, la photo quitte la vitrine qu'on est en train de parcourir : on referme.
      if (isFeaturedPhotosPage) modalStore.close()
    } catch (err) {
      toast.displayError({ message: err instanceof Error ? err.message : String(err) })
    } finally {
      removingFromFeatured.value = false
    }
  }

  const downloadPhoto = async (p: IPhoto) => {
    if (!p.dbId) return
    downloading.value = true
    try {
      await downloadPhotoFile(p.dbId, p.title)
    } catch (err) {
      toast.displayError({ message: `Téléchargement impossible : ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      downloading.value = false
    }
  }

  // Actions de gestion (propriétaire / admin), dans l'ordre d'affichage, suppressions en dernier.
  const actions = computed<IPhotoAction[]>(() => {
    const p = photo.value
    const list: IPhotoAction[] = []
    if (!p) return list
    if (canEditPhoto.value) {
      // La couverture de l'album se choisit dans la modale "Modifier la photo" (ModalEditPhoto.vue).
      list.push({ key: 'edit', label: 'Modifier la photo', shortLabel: 'Modifier', icon: mdiPencil, onClick: () => editPhoto(p) })
      list.push({
        key: 'tags',
        label: localTags.value.length > 0 ? 'Modifier les tags' : 'Ajouter des tags',
        shortLabel: 'Tags',
        icon: mdiTagOutline,
        onClick: () => openTagsModal(p)
      })
      if (localIsFeatured.value) {
        list.push({
          key: 'unfeature',
          label: 'Retirer de la vitrine',
          shortLabel: 'Retirer',
          icon: mdiStarOffOutline,
          danger: true,
          disabled: removingFromFeatured.value,
          onClick: () => removeFromFeatured(p)
        })
      } else {
        list.push({
          key: 'feature',
          label: isFeaturedUnavailable.value ? 'Profil : album public uniquement' : 'Afficher sur mon profil',
          shortLabel: 'Vitrine',
          icon: mdiStarOutline,
          disabled: isFeaturedUnavailable.value,
          onClick: () => openFeatureModal(p)
        })
      }
    }
    if (canDeletePhoto.value) {
      list.push({ key: 'delete', label: 'Supprimer la photo', shortLabel: 'Supprimer', icon: mdiTrashCanOutline, danger: true, onClick: () => deletePhoto(p) })
    }
    return list
  })

  // Visualiseur : actions de gestion + téléchargement (pour tout visiteur qui voit la photo),
  // placé avant la suppression.
  const viewerActions = computed<IPhotoAction[]>(() => {
    const p = photo.value
    if (!p) return []
    const list = actions.value.filter((a) => a.key !== 'delete')
    if (p.dbId) {
      list.push({
        key: 'download',
        label: 'Télécharger la photo',
        shortLabel: 'Télécharger',
        icon: mdiDownload,
        disabled: downloading.value,
        onClick: () => downloadPhoto(p)
      })
    }
    const del = actions.value.find((a) => a.key === 'delete')
    if (del) list.push(del)
    return list
  })

  return { actions, viewerActions, hasAnyPhotoAction, localTags }
}
