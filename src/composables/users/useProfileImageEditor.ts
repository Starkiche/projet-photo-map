import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import ModalCropImage from '@/components/app/ModalCropImage.vue'
import ModalPickAlbumPhoto from '@/components/app/ModalPickAlbumPhoto.vue'
import useToast from '@/composables/utils/useToast'
import useModalStore from '@/stores/modalStore'
import { useProfileMedia } from './useProfileMedia'

// Photo de profil (ronde) et couverture du profil (bandeau) : une image (de l'appareil, d'une photo
// d'album ou choisie dans ses albums) est recadrée puis enregistrée. La page de profil et la barre
// latérale suivent (événement PROFILE_MEDIA_UPDATED).
export type ProfileImageKind = 'avatar' | 'cover'

export const AVATAR_ASPECT_RATIO = 1
export const COVER_ASPECT_RATIO = 1920 / 640

export const useProfileImageEditor = () => {
  const modalStore = useModalStore()
  const toast = useToast()
  const { isUploadingAvatar, isUploadingCover, uploadAvatar, uploadCover } = useProfileMedia()

  // Recadrage puis enregistrement. `stacked` : par-dessus une fenêtre déjà ouverte (visualiseur photo).
  const cropAndSave = (kind: ProfileImageKind, file: File, options?: { stacked?: boolean }) => {
    modalStore.open(
      {
        component: ModalCropImage,
        componentProps: {
          file,
          aspectRatio: kind === 'avatar' ? AVATAR_ASPECT_RATIO : COVER_ASPECT_RATIO,
          onCropped: async (blob: Blob) => {
            if (kind === 'avatar') {
              const result = await uploadAvatar(blob)
              if (!result) return
              bus.emit(EventBusName.PROFILE_MEDIA_UPDATED, { kind, url: result.avatarUrl })
            } else {
              const result = await uploadCover(blob)
              if (!result) return
              bus.emit(EventBusName.PROFILE_MEDIA_UPDATED, { kind, url: result.coverUrl })
            }
            if (options?.stacked) toast.displaySuccess({ message: kind === 'avatar' ? 'Photo de profil mise à jour.' : 'Couverture du profil mise à jour.', hideCloseButton: true })
          }
        }
      },
      options
    )
  }

  // « Choisir dans mes albums » : un album, puis une de ses photos, puis le recadrage.
  const pickFromAlbums = (kind: ProfileImageKind) => {
    modalStore.open({
      component: ModalPickAlbumPhoto,
      componentProps: { kind, onPicked: (file: File) => cropAndSave(kind, file) }
    })
  }

  return { isUploadingAvatar, isUploadingCover, cropAndSave, pickFromAlbums }
}
