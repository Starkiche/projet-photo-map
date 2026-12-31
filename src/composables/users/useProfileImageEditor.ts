import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import ModalCropImage from '@/components/app/ModalCropImage.vue'
import ModalPickAlbumPhoto from '@/components/app/ModalPickAlbumPhoto.vue'
import useModalStore from '@/stores/modalStore'
import { useProfileMedia } from './useProfileMedia'

// Photo de profil (ronde) et couverture du profil (bandeau) : une image (de l'appareil ou
// choisie dans ses albums) est recadrée puis enregistrée. La page de profil et la barre
// latérale suivent (événement PROFILE_MEDIA_UPDATED).
export type ProfileImageKind = 'avatar' | 'cover'

export const AVATAR_ASPECT_RATIO = 1
// Couverture : recadrée au format du bandeau mobile (16:10). Sur PC (et tablette), le bandeau est en
// 2,4:1 et n'en montre que la bande centrale — dessinée en repère dans la fenêtre de recadrage.
export const COVER_ASPECT_RATIO = 16 / 10
export const COVER_DESKTOP_ASPECT_RATIO = 2.4

export const useProfileImageEditor = () => {
  const modalStore = useModalStore()
  const { isUploadingAvatar, isUploadingCover, uploadAvatar, uploadCover } = useProfileMedia()

  // Recadrage puis enregistrement.
  const cropAndSave = (kind: ProfileImageKind, file: File) => {
    modalStore.open({
      component: ModalCropImage,
      componentProps: {
        file,
        aspectRatio: kind === 'avatar' ? AVATAR_ASPECT_RATIO : COVER_ASPECT_RATIO,
        ...(kind === 'cover' && { guideAspectRatio: COVER_DESKTOP_ASPECT_RATIO, guideLabel: 'Partie affichée sur ordinateur' }),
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
        }
      }
    })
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
