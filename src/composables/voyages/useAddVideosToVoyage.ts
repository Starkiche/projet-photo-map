import { compressVideo } from '@/composables/photos/videoCompression'
import { uploadVideoEndpoint } from '@/services/voyageService'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { usePlanStore } from '@/stores/planStore'

// Vidéos d'un album : chacune est compressée dans le navigateur (720p, cf. videoCompression.ts) puis
// envoyée, l'une après l'autre (mémoire du téléphone). Une vidéo en échec n'empêche pas les suivantes.
export const useAddVideosToVoyage = () => {
  const toast = useToast()
  // Durée maximale des vidéos selon l'offre (60 s / 3 min).
  const planStore = usePlanStore()
  const isLoading = ref(false)
  // Avancement affiché pendant l'envoi : vidéo en cours (1-based), total, étape et pourcentage.
  const progress = ref<{ index: number; total: number; step: 'compress' | 'upload'; percent: number } | null>(null)

  const addVideosToVoyage = async (voyageId: number, videos: File[]): Promise<number> => {
    if (!videos.length) return 0
    isLoading.value = true
    const errors: string[] = []
    let added = 0
    try {
      for (const [i, file] of videos.entries()) {
        progress.value = { index: i + 1, total: videos.length, step: 'compress', percent: 0 }
        try {
          const compressed = await compressVideo(
            file,
            (p) => {
              if (progress.value) progress.value = { ...progress.value, percent: Math.round(p * 100) }
            },
            planStore.limits.videoMaxSeconds
          )
          progress.value = { index: i + 1, total: videos.length, step: 'upload', percent: 100 }
          await uploadVideoEndpoint(voyageId, { ...compressed, title: file.name })
          added++
        } catch (err) {
          console.error('❌ Vidéo non ajoutée:', err)
          errors.push(err instanceof Error ? err.message : String(err))
        }
      }
      if (!errors.length) {
        toast.displaySuccess({ message: added > 1 ? 'Vidéos ajoutées !' : 'Vidéo ajoutée !', hideCloseButton: true })
      } else {
        toast.displayError({
          message:
            errors.length === videos.length
              ? `Vidéo${videos.length > 1 ? 's' : ''} non ajoutée${videos.length > 1 ? 's' : ''} : ${errors[0]}`
              : `${errors.length} vidéo${errors.length > 1 ? 's' : ''} sur ${videos.length} non ajoutée${errors.length > 1 ? 's' : ''} : ${errors[0]}`
        })
      }
      return added
    } finally {
      isLoading.value = false
      progress.value = null
    }
  }

  return { addVideosToVoyage, isLoading, progress }
}
