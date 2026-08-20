import { usersService } from '@/services/usersService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useProfileMedia = () => {
  const toast = useToast()
  const isUploadingAvatar = ref(false)
  const isUploadingCover = ref(false)
  const isUploadingBioPhoto = ref(false)
  const isUploadingAlbumsCover = ref(false)

  const uploadAvatar = async (file: File) => {
    isUploadingAvatar.value = true
    try {
      return await usersService.uploadAvatar(file)
    } catch (err) {
      toast.displayError({ message: `Erreur lors de l'envoi de la photo de profil: ${err instanceof Error ? err.message : String(err)}` })
      return null
    } finally {
      isUploadingAvatar.value = false
    }
  }

  const removeAvatar = async () => {
    isUploadingAvatar.value = true
    try {
      return await usersService.removeAvatar()
    } catch (err) {
      toast.displayError({ message: `Erreur lors de la suppression de la photo de profil: ${err instanceof Error ? err.message : String(err)}` })
      return null
    } finally {
      isUploadingAvatar.value = false
    }
  }

  const uploadCover = async (file: Blob) => {
    isUploadingCover.value = true
    try {
      return await usersService.uploadCover(file)
    } catch (err) {
      toast.displayError({ message: `Erreur lors de l'envoi de la photo de couverture: ${err instanceof Error ? err.message : String(err)}` })
      return null
    } finally {
      isUploadingCover.value = false
    }
  }

  const removeCover = async () => {
    isUploadingCover.value = true
    try {
      return await usersService.removeCover()
    } catch (err) {
      toast.displayError({ message: `Erreur lors de la suppression de la photo de couverture: ${err instanceof Error ? err.message : String(err)}` })
      return null
    } finally {
      isUploadingCover.value = false
    }
  }

  const uploadBioPhoto = async (file: Blob) => {
    isUploadingBioPhoto.value = true
    try {
      return await usersService.uploadBioPhoto(file)
    } catch (err) {
      toast.displayError({ message: `Erreur lors de l'envoi de la photo de bio: ${err instanceof Error ? err.message : String(err)}` })
      return null
    } finally {
      isUploadingBioPhoto.value = false
    }
  }

  const removeBioPhoto = async () => {
    isUploadingBioPhoto.value = true
    try {
      return await usersService.removeBioPhoto()
    } catch (err) {
      toast.displayError({ message: `Erreur lors de la suppression de la photo de bio: ${err instanceof Error ? err.message : String(err)}` })
      return null
    } finally {
      isUploadingBioPhoto.value = false
    }
  }

  const uploadAlbumsCover = async (file: Blob) => {
    isUploadingAlbumsCover.value = true
    try {
      return await usersService.uploadAlbumsCover(file)
    } catch (err) {
      toast.displayError({ message: `Erreur lors de l'envoi de la couverture des albums: ${err instanceof Error ? err.message : String(err)}` })
      return null
    } finally {
      isUploadingAlbumsCover.value = false
    }
  }

  const removeAlbumsCover = async () => {
    isUploadingAlbumsCover.value = true
    try {
      return await usersService.removeAlbumsCover()
    } catch (err) {
      toast.displayError({ message: `Erreur lors de la suppression de la couverture des albums: ${err instanceof Error ? err.message : String(err)}` })
      return null
    } finally {
      isUploadingAlbumsCover.value = false
    }
  }

  return {
    isUploadingAvatar,
    isUploadingCover,
    isUploadingBioPhoto,
    isUploadingAlbumsCover,
    uploadAvatar,
    removeAvatar,
    uploadCover,
    removeCover,
    uploadBioPhoto,
    removeBioPhoto,
    uploadAlbumsCover,
    removeAlbumsCover
  }
}
