import useToast from '@/composables/utils/useToast'
import { getAlbumZipUrl } from '@/services/voyageService'
import { ref } from 'vue'

// Téléchargement de toutes les photos d'un album en ZIP (propriétaire uniquement, vérifié aussi
// côté backend). Le ZIP est construit à la volée par le serveur (conversion JPEG photo par photo) :
// le téléchargement démarre tout de suite dans le navigateur mais progresse au rythme de la
// conversion.
export const useAlbumZipDownload = () => {
  const toast = useToast()
  const preparingZip = ref(false)

  const downloadAlbumZip = async (folder: string, photoCount: number) => {
    if (preparingZip.value) return
    preparingZip.value = true
    try {
      const url = await getAlbumZipUrl(folder)
      const link = document.createElement('a')
      link.href = url
      document.body.appendChild(link)
      link.click()
      link.remove()
      toast.displayInfo({
        message: `Téléchargement lancé : le ZIP se remplit au fur et à mesure de la préparation des ${photoCount} photos, patientez jusqu'à la fin.`
      })
    } catch (err) {
      toast.displayError({ message: err instanceof Error ? err.message : 'Téléchargement impossible.' })
    } finally {
      preparingZip.value = false
    }
  }

  return { downloadAlbumZip, preparingZip }
}
