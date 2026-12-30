import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import type { IArcAction } from '@/components/app/ArcActionMenu.vue'
import { extractFolderFromPublicId, photoFolderOf } from '@/composables/photos/photoFolder'
import useToast from '@/composables/utils/useToast'
import type { IPhoto } from '@/interfaces/IPhoto'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { downloadPhotoFile, fetchPhotoFile, modifyPhotoEndpoint } from '@/services/photosService'
import { useAuthStore } from '@/stores/authStore'
import { usePlanStore } from '@/stores/planStore'
import { useModalStore } from '@/stores/modalStore'
import ModalReportPhoto from '@/views/mainPicturesPage/components/ModalReportPhoto.vue'
import ModalSharePhoto from '@/views/mainPicturesPage/components/ModalSharePhoto.vue'
import ModalDeletePhoto from '@/views/voyagesPage/components/ModalDeletePhoto.vue'
import ModalEditPhoto from '@/views/voyagesPage/components/ModalEditPhoto.vue'
import ModalTransferPhotos from '@/views/voyagePage/components/ModalTransferPhotos.vue'
import ModalPhotoVisibility from '@/views/voyagePage/components/ModalPhotoVisibility.vue'
import { photoVisibilityOption } from '@/views/voyagePage/constants/photoVisibility'
import type { PhotoVisibility } from '@/services/voyageService'
import ModalPhotoTags from '@/views/voyagesPage/components/ModalPhotoTags.vue'
import ModalPhotoEditor from '@/views/mainPicturesPage/components/photoEditor/ModalPhotoEditor.vue'
import { isGlobeRoute } from '@/views/homePage/helpers/profileSections'
import { useProfileImageEditor, type ProfileImageKind } from '@/composables/users/useProfileImageEditor'
import type { IPhotoEditResult } from '@/services/photoEditService'
import {
  mdiDownload,
  mdiFlagOutline,
  mdiImageMultiple,
  mdiFolderMoveOutline,
  mdiImageEditOutline,
  mdiInformationOutline,
  mdiShareVariantOutline,
  mdiStarOffOutline,
  mdiStarOutline,
  mdiTagOutline,
  mdiTrashCanOutline,
  mdiMovieEditOutline,
  mdiAccountCircleOutline,
  mdiPanorama,
  mdiImageFilterHdr
} from '@mdi/js'
import { computed, ref, watch, type Ref } from 'vue'
import { useRoute } from 'vue-router'

// Action d'une photo : utilisable telle quelle par ArcActionMenu (panneau de détails, PhotoInfo.vue),
// et par la barre d'actions du visualiseur mobile (ModalOpenPhoto.vue), qui affiche `shortLabel`
// sous l'icône de chaque action.
export interface IPhotoAction extends IArcAction {
  shortLabel?: string
  // Action mise en avant (couleur primaire) dans les barres du visualiseur : « Voir l'album ».
  primary?: boolean
}

/**
 * Extrait le nom du dossier à partir d'un publicId R2 de type 'photos/voyages/<folder>/<uuid>.webp'
 */
export { extractFolderFromPublicId }

/**
 * Actions de gestion d'une photo (modifier, couverture, tags, vitrine, supprimer) + téléchargement,
 * partagées par le panneau de détails (PhotoInfo.vue) et le visualiseur mobile (ModalOpenPhoto.vue).
 * `isOwnContent` / `readOnly` : contexte de la page appelante (cf. props de PhotoInfo.vue).
 */
export const usePhotoActions = (
  photo: Ref<IPhoto | undefined>,
  // `canDeleteAny` : créateur d'un album partagé, qui peut retirer les photos des membres.
  // `onEditTags` : ouvre la saisie des tags sur place (détails de la photo, PhotoTagsField.vue) ;
  // renvoie false si elle n'est pas affichée ici (la fenêtre des tags s'ouvre alors).
  context: {
    isOwnContent: () => boolean
    readOnly: () => boolean
    canDeleteAny?: () => boolean
    onEditTags?: () => boolean
  }
) => {
  const route = useRoute()
  const modalStore = useModalStore()
  const toast = useToast()
  const authStore = useAuthStore()

  // Les photos "vitrine" sont parcourues depuis la grille de la page profil elle-même.
  // (Onglet Globe du profil : contexte du globe, pas de la vitrine.)
  const isGlobePage = isGlobeRoute(route)
  const isFeaturedPhotosPage = route.name === RouteName.USER_PROFILE && !isGlobePage

  // Modifier/vitrine : réservé au seul propriétaire de la photo (transmis par la page
  // appelante), même un admin ne doit pas pouvoir éditer à sa place — même règle que le backend
  // (isOwner dans ownership.ts).
  const canEditPhoto = computed(() => !context.readOnly() && context.isOwnContent())
  // Supprimer reste une action de modération : propriétaire OU admin, cohérent avec canMutate() côté
  // backend pour cette action précise.
  const canDeletePhoto = computed(
    () => !context.readOnly() && (context.isOwnContent() || authStore.isAdmin || !!context.canDeleteAny?.())
  )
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

  // Vitrine : photos publiques seulement (visibilité photo par photo ; l'album, lui, est vérifié par
  // le backend, qui refuse avec un message explicite).
  const localVisibility = ref<PhotoVisibility>(photo.value?.visibility ?? 'public')
  watch(photo, (p) => {
    localVisibility.value = p?.visibility ?? 'public'
  })
  const isFeaturedUnavailable = computed(() => localVisibility.value !== 'public')
  // Vitrine pleine (limite de l'offre) : impossible d'y ajouter une photo de plus (le backend le
  // refuse de toute façon, avec un message explicite si ce compteur local n'était pas à jour).
  // Le bouton n'est pas grisé : un message s'affiche au clic (openFeatureModal).
  // Limite selon l'offre (24 / 48, stores/planStore.ts).
  const planStore = usePlanStore()
  const isVitrineFull = computed(() => authStore.featuredPhotoCount >= planStore.limits.featuredPhotos)

  // Les modales ouvertes depuis une photo s'empilent sur le visualiseur au lieu de le remplacer :
  // en les fermant, on revient sur la photo consultée (cf. modalStore, AppLayoutModal.vue).
  const STACKED = { stacked: true }

  const removingFromFeatured = ref(false)

  const editPhoto = (p: IPhoto) => {
    const folder = photoFolderOf(p)
    modalStore.open(
      {
        component: ModalEditPhoto,
        componentProps: {
          photo: p,
          folder,
          // Les pages appelantes (album, vitrine du profil…) se mettent à jour via l'event bus.
          onPhotoUpdated: (updatedPhoto: IPhoto) => {
            bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: updatedPhoto })
          }
        }
      },
      STACKED
    )
  }

  // Retoucher (recadrage, réglages, filtres) : la nouvelle version remplace la photo partout
  // (pages abonnées à PHOTO_UPDATED, et le visualiseur lui-même).
  const retouchPhoto = (p: IPhoto) => {
    const folder = photoFolderOf(p)
    modalStore.open(
      {
        component: ModalPhotoEditor,
        componentProps: {
          photo: p,
          onSaved: (result: IPhotoEditResult) => {
            bus.emit(EventBusName.PHOTO_UPDATED, {
              folder,
              photo: {
                ...p,
                url: result.url,
                // Tirées de l'ancienne image : refaites par le serveur.
                gridThumb: undefined,
                rowThumb: undefined,
                publicId: result.publicId,
                largeurPX: result.largeurPX,
                longueurPX: result.longueurPX,
                // Vidéo : nouveau fichier et nouvelle durée (découpe).
                ...(result.videoUrl && { videoUrl: result.videoUrl }),
                ...(result.duration != null && { duration: result.duration })
              }
            })
          }
        }
      },
      STACKED
    )
  }

  // Une de ses photos en photo de profil / couverture : récupérée en entier, puis recadrage
  // (par-dessus le visualiseur, qu'on retrouve ensuite).
  const profileImageEditor = useProfileImageEditor()
  const settingProfileImage = ref(false)
  const useAsProfileImage = async (p: IPhoto, kind: ProfileImageKind) => {
    if (!p.dbId || settingProfileImage.value) return
    settingProfileImage.value = true
    try {
      profileImageEditor.cropAndSave(kind, await fetchPhotoFile(p.dbId, p.title, { source: true }), { stacked: true })
    } catch {
      toast.displayError({ message: 'Impossible de récupérer cette photo.' })
    } finally {
      settingProfileImage.value = false
    }
  }

  const deletePhoto = (p: IPhoto) => {
    const folder = photoFolderOf(p)
    modalStore.open(
      {
        component: ModalDeletePhoto,
        componentProps: {
          photo: p,
          folder,
          onDeleted: () => {
            // Une photo de sa propre vitrine supprimée libère une place (pas pour une suppression admin).
            if (localIsFeatured.value && context.isOwnContent()) authStore.adjustFeaturedPhotoCount(-1)
            // La modale de suppression (empilée) s'est déjà refermée en revenant sur le visualiseur.
            // Celui-ci écoute cet événement (ModalOpenPhoto.vue) : il glisse vers la photo suivante
            // (ou précédente), ou se ferme s'il n'y a plus de photo.
            bus.emit(EventBusName.PHOTO_DELETED, { folder, photoId: p.id })
          }
        }
      },
      STACKED
    )
  }

  // Afficher en vitrine passe par la modale de tags (au moins un est requis côté backend dès que
  // isDisplayedOnHomePage devient vrai).
  const openFeatureModal = (p: IPhoto) => {
    // Vitrine pleine : le bouton reste actif (demande explicite), mais on explique pourquoi on ne
    // peut pas aller plus loin plutôt que d'ouvrir la modale de tags pour rien.
    if (isVitrineFull.value) {
      toast.displayInfo({
        message: `Votre vitrine est pleine (${planStore.limits.featuredPhotos} photos maximum). Retirez-en une depuis votre profil pour en ajouter une autre.`,
        premiumHint: planStore.isPremium ? undefined : 'Vous pouvez ajouter plus de photos à votre vitrine en passant'
      })
      return
    }
    const folder = photoFolderOf(p)
    modalStore.open(
      {
        component: ModalPhotoTags,
        componentProps: {
          photoId: p.id,
          dbId: p.dbId,
          folder,
          initialTags: localTags.value,
          isFeaturing: true,
          onConfirmed: (tags: string[]) => {
            localIsFeatured.value = true
            authStore.adjustFeaturedPhotoCount(1)
            localTags.value = tags
            bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: { ...p, isDisplayedOnHomePage: true, tags } })
          }
        }
      },
      STACKED
    )
  }

  // Tags indépendants de la vitrine : n'importe quelle photo peut être taguée pour ressortir dans la
  // recherche par thème.
  const openTagsModal = (p: IPhoto) => {
    if (context.onEditTags?.()) return
    const folder = photoFolderOf(p)
    modalStore.open(
      {
        component: ModalPhotoTags,
        componentProps: {
          photoId: p.id,
          dbId: p.dbId,
          folder,
          initialTags: localTags.value,
          isFeaturing: false,
          onConfirmed: (tags: string[]) => {
            localTags.value = tags
            bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: { ...p, tags } })
          }
        }
      },
      STACKED
    )
  }

  const removeFromFeatured = async (p: IPhoto) => {
    const folder = photoFolderOf(p)
    removingFromFeatured.value = true
    try {
      await modifyPhotoEndpoint(p.id, folder, { isDisplayedOnHomePage: false })
      localIsFeatured.value = false
      authStore.adjustFeaturedPhotoCount(-1)
      bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: { ...p, isDisplayedOnHomePage: false } })
      // Sur le profil, la photo quitte la vitrine qu'on est en train de parcourir : on referme.
      if (isFeaturedPhotosPage) modalStore.close()
    } catch (err) {
      toast.displayError({ message: err instanceof Error ? err.message : String(err) })
    } finally {
      removingFromFeatured.value = false
    }
  }

  // Déplacer / copier vers un autre album : depuis la page de l'album uniquement (là où la grille
  // peut se mettre à jour), propriétaire seulement. Un déplacement retire la photo de l'album : le
  // visualiseur passe à la suivante (PHOTO_DELETED) et la page retire la photo (PHOTO_MOVED).
  const albumFolder = computed(() => (route.name === RouteName.VOYAGE_CONSULT ? String(route.params.folder ?? '') : ''))
  const transferPhoto = (p: IPhoto) => {
    const folder = albumFolder.value
    modalStore.open(
      {
        component: ModalTransferPhotos,
        componentProps: {
          photos: [p],
          folder,
          onTransferred: (mode: 'move' | 'copy') => {
            if (mode !== 'move') return
            bus.emit(EventBusName.PHOTO_MOVED, { folder, photo: p })
            bus.emit(EventBusName.PHOTO_DELETED, { folder, photoId: p.id })
          }
        }
      },
      STACKED
    )
  }

  // Visibilité de la photo (public / abonnés / privé) : propriétaire de la photo.
  const changeVisibility = (p: IPhoto) => {
    const folder = photoFolderOf(p)
    modalStore.open(
      {
        component: ModalPhotoVisibility,
        componentProps: {
          photos: [{ ...p, visibility: localVisibility.value, isDisplayedOnHomePage: localIsFeatured.value }],
          folder,
          onSaved: (visibility: PhotoVisibility) => {
            localVisibility.value = visibility
            // Une photo qui n'est plus publique quitte la vitrine (backend)
            const leavesFeatured = visibility !== 'public' && localIsFeatured.value
            if (leavesFeatured) {
              localIsFeatured.value = false
              authStore.adjustFeaturedPhotoCount(-1)
            }
            bus.emit(EventBusName.PHOTO_UPDATED, {
              folder,
              photo: { ...p, visibility, ...(leavesFeatured && { isDisplayedOnHomePage: false }) }
            })
          }
        }
      },
      STACKED
    )
  }

  // Télécharger : la photo en JPEG sur l'appareil (action à part du partage).
  const downloading = ref(false)
  const downloadPhoto = async (p: IPhoto) => {
    if (!p.dbId || downloading.value) return
    downloading.value = true
    try {
      await downloadPhotoFile(p.dbId, p.title)
    } catch {
      toast.displayError({ message: 'Téléchargement impossible, réessayez plus tard.' })
    } finally {
      downloading.value = false
    }
  }

  // Couverture de l'album, depuis la page de l'album : réservée à son créateur (le backend refuse
  // aux membres d'un album partagé). Album partagé : `canDeleteAny` = créateur ; sinon, ses photos.
  const canSetAlbumCover = (p: IPhoto) =>
    !context.readOnly() &&
    !!albumFolder.value &&
    photoFolderOf(p) === albumFolder.value &&
    (!!context.canDeleteAny?.() || (context.isOwnContent() && !p.albumShared))
  const settingAlbumCover = ref(false)
  const setAsAlbumCover = async (p: IPhoto) => {
    const folder = albumFolder.value
    settingAlbumCover.value = true
    try {
      await modifyPhotoEndpoint(p.id, folder, { isMain: true })
      bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: { ...p, isMain: true } })
      toast.displaySuccess({ message: "Couverture de l'album mise à jour.", hideCloseButton: true })
    } catch (err) {
      toast.displayError({ message: err instanceof Error ? err.message : 'Impossible de changer la couverture.' })
    } finally {
      settingAlbumCover.value = false
    }
  }

  // Partager : envoi de la photo (partage natif) ou copie du lien — et téléchargement avec `withDownload`.
  const sharePhoto = (p: IPhoto, withDownload = false) => {
    modalStore.open(
      {
        component: ModalSharePhoto,
        componentProps: { photo: p, folder: photoFolderOf(p), withDownload }
      },
      STACKED
    )
  }

  // Actions de gestion (propriétaire / admin), dans l'ordre d'affichage, suppressions en dernier.
  const actions = computed<IPhotoAction[]>(() => {
    const p = photo.value
    const list: IPhotoAction[] = []
    if (!p) return list
    if (canEditPhoto.value) {
      // Titre, date, position, appareil, couverture de l'album… (ModalEditPhoto.vue).
      list.push({
        key: 'edit',
        label: 'Modifier les informations',
        shortLabel: 'Info',
        icon: mdiInformationOutline,
        onClick: () => editPhoto(p)
      })
      if (p.dbId && p.type !== 'video') {
        list.push({
          key: 'retouch',
          label: 'Retoucher la photo',
          shortLabel: 'Retoucher',
          icon: mdiImageEditOutline,
          onClick: () => retouchPhoto(p)
        })
      } else if (p.dbId && p.videoUrl) {
        // Vidéo : découpe, recadrage, réglages, filtres, son (même éditeur que les photos).
        list.push({
          key: 'retouch',
          label: 'Retoucher la vidéo',
          shortLabel: 'Retoucher',
          icon: mdiMovieEditOutline,
          onClick: () => retouchPhoto(p)
        })
      }
      list.push({
        key: 'tags',
        label: localTags.value.length > 0 ? 'Modifier les tags' : 'Ajouter des tags',
        shortLabel: 'Tags',
        icon: mdiTagOutline,
        onClick: () => openTagsModal(p)
      })
      if (p.type !== 'video' && p.dbId) {
        list.push({
          key: 'as-avatar',
          label: 'Utiliser comme photo de profil',
          shortLabel: 'Profil',
          icon: mdiAccountCircleOutline,
          disabled: settingProfileImage.value,
          onClick: () => useAsProfileImage(p, 'avatar')
        })
        list.push({
          key: 'as-cover',
          label: 'Utiliser comme photo de couverture',
          shortLabel: 'Couverture',
          icon: mdiPanorama,
          disabled: settingProfileImage.value,
          onClick: () => useAsProfileImage(p, 'cover')
        })
      }
      if (p.type === 'video') {
        // Vidéo : pas de vitrine du profil.
      } else if (localIsFeatured.value) {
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
          label: isFeaturedUnavailable.value ? 'Vitrine : photo publique uniquement' : 'Afficher sur mon profil',
          shortLabel: 'Vitrine',
          icon: mdiStarOutline,
          disabled: isFeaturedUnavailable.value,
          onClick: () => openFeatureModal(p)
        })
      }
    }
    if (p.type !== 'video' && !p.isMain && canSetAlbumCover(p)) {
      list.push({
        key: 'album-cover',
        label: "Mettre en couverture de l'album",
        shortLabel: 'Couv. album',
        icon: mdiImageFilterHdr,
        disabled: settingAlbumCover.value,
        onClick: () => setAsAlbumCover(p)
      })
    }
    // Album partagé : visibilité des photos non modifiable (toujours celle de l'album)
    if (canEditPhoto.value && p.publicId && !p.albumShared) {
      const option = photoVisibilityOption(localVisibility.value)
      list.push({
        key: 'visibility',
        label: `Visibilité : ${option.label}`,
        shortLabel: 'Visibilité',
        icon: option.icon,
        onClick: () => changeVisibility(p)
      })
    }
    if (canEditPhoto.value && albumFolder.value) {
      list.push({
        key: 'transfer',
        label: 'Déplacer / copier vers un album',
        shortLabel: 'Déplacer',
        icon: mdiFolderMoveOutline,
        onClick: () => transferPhoto(p)
      })
    }
    if (canDeletePhoto.value) {
      list.push({
        key: 'delete',
        label: p.type === 'video' ? 'Supprimer la vidéo' : 'Supprimer la photo',
        shortLabel: 'Supprimer',
        icon: mdiTrashCanOutline,
        danger: true,
        onClick: () => deletePhoto(p)
      })
    }
    return list
  })

  // « Voir l'album » : ouvre l'album de la photo (sauf si on y est déjà). Ferme le visualiseur.
  const photoFolder = (p: IPhoto) => photoFolderOf(p)
  const goToAlbum = async (p: IPhoto) => {
    modalStore.close()
    await router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: photoFolder(p) } })
  }

  // Visualiseur : « Voir l'album » en tête, puis actions de gestion + partage et téléchargement (pour
  // tout visiteur connecté qui voit la photo), placés avant la suppression.
  const viewerActions = computed<IPhotoAction[]>(() => {
    const p = photo.value
    if (!p) return []
    const list: IPhotoAction[] = []
    const folder = photoFolder(p)
    const isOnThisAlbumPage = route.name === RouteName.VOYAGE_CONSULT && route.params.folder === folder
    if (folder && !isOnThisAlbumPage) {
      list.push({
        key: 'album',
        label: "Voir l'album",
        shortLabel: "Voir l'album",
        icon: mdiImageMultiple,
        primary: true,
        onClick: () => goToAlbum(p)
      })
    }
    // Vitrine de son propre profil : 5 actions seulement (pas de « Plus ») — Voir l'album, Info, Tags,
    // Partager (avec le téléchargement dans la même fenêtre) et Retirer de la vitrine.
    if (isFeaturedPhotosPage && canEditPhoto.value) {
      const byKey = (key: string) => actions.value.filter((a) => a.key === key)
      list.push(...byKey('edit'), ...byKey('tags'))
      if (p.dbId) {
        list.push({
          key: 'share',
          label: 'Partager / télécharger',
          shortLabel: 'Partager',
          icon: mdiShareVariantOutline,
          onClick: () => sharePhoto(p, true)
        })
      }
      list.push(...byKey('unfeature'))
      return list
    }
    list.push(...actions.value.filter((a) => a.key !== 'delete'))
    // Réservés aux utilisateurs connectés : un visiteur arrivé par un lien partagé n'a aucune action
    // sur les photos. Sur mobile, tous deux vont dans le menu « Plus » (ModalOpenPhoto.vue).
    if (p.dbId && authStore.isAuthenticated) {
      list.push({
        key: 'share',
        label: p.type === 'video' ? 'Partager la vidéo' : 'Partager la photo',
        shortLabel: 'Partager',
        icon: mdiShareVariantOutline,
        onClick: () => sharePhoto(p)
      })
      list.push({
        key: 'download',
        label: p.type === 'video' ? 'Télécharger la vidéo' : 'Télécharger la photo',
        shortLabel: 'Télécharger',
        icon: mdiDownload,
        disabled: downloading.value,
        onClick: () => downloadPhoto(p)
      })
      // Photo de quelqu'un d'autre : la signaler aux admins (board admin › Gestion).
      if (!context.isOwnContent()) {
        list.push({
          key: 'report',
          label: p.type === 'video' ? 'Signaler la vidéo' : 'Signaler la photo',
          shortLabel: 'Signaler',
          icon: mdiFlagOutline,
          danger: true,
          onClick: () => modalStore.open({ component: ModalReportPhoto, componentProps: { photo: p } }, STACKED)
        })
      }
    }
    const del = actions.value.find((a) => a.key === 'delete')
    if (del) list.push(del)
    return list
  })

  return { actions, viewerActions, hasAnyPhotoAction, canEditPhoto, localTags, changeVisibility }
}
