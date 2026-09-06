import { usersService } from '@/services/usersService'
import { ref } from 'vue'
import useToast from '../utils/useToast'

export const useProfileMedia = () => {
  const toast = useToast()
  const isUploadingAvatar = ref(false)
  const isUploadingCover = ref(false)

  const uploadAvatar = async (file: Blob) => {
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

  return {
    isUploadingAvatar,
    isUploadingCover,
    uploadAvatar,
    removeAvatar,
    uploadCover,
    removeCover
  }
}
