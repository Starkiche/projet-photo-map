import { loadPhotosFromAllFolders } from '@/services/photosService'
import useToast from './utils/useToast'

export const useGetHomePagePhotos = () => {
  const toast = useToast()

  const getHomePagePhotos = async () => {
    try {
      const allPictures = await loadPhotosFromAllFolders()
      console.log('🚀 ~ getHomePagePhotos ~ allPictures:', allPictures)
      return allPictures.filter((photo) => photo.isDisplayedOnHomePage)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      toast.displayError({ message: `Erreur lors de la récupération des images: ${errorMessage}` })
      throw new Error(`Erreur lors de la récupération des images: ${errorMessage}`)
    }
  }

  return { getHomePagePhotos }
}
