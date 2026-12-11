import { compressVideo } from '@/composables/photos/videoCompression'
import { uploadVideoEndpoint } from '@/services/voyageService'
import { useAlbumUploadStore } from '@/stores/albumUploadStore'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { usePlanStore } from '@/stores/planStore'
import type { UploadFailure, UploadOptions } from './useAddPhotosToVoyage'

// Vidéos d'un album : chacune est compressée dans le navigateur (720p, cf. videoCompression.ts) puis
// envoyée, l'une après l'autre (mémoire du téléphone). Une vidéo en échec n'empêche pas les suivantes.
// Suivies dans la barre du bas (albumUploadStore) comme les photos : progression visible si le
// modal est fermé, et avertissement si on ferme l'onglet avant la fin (les vidéos restantes ne
// partiraient pas).
export const useAddVideosToVoyage = () => {
  const toast = useToast()
  // Durée maximale des vidéos selon l'offre (60 s / 3 min).
  const planStore = usePlanStore()
  const uploadStore = useAlbumUploadStore()
  const isLoading = ref(false)
  // Avancement affiché pendant l'envoi : vidéo en cours (1-based), total, étape et pourcentage.
  const progress = ref<{ index: number; total: number; step: 'compress' | 'upload'; percent: number } | null>(null)
  const uploadKey = ref<number | null>(null)
  // Affichée dans la barre du bas dès le départ (sinon masquée jusqu'à showInBackground).
  let inBackground = false

  // Renvoie les vidéos non ajoutées, avec la raison (cf. useAddPhotosToVoyage pour les options).
  // `album` : titre et dossier affichés dans la barre du bas ; `hidden` : masquée tant qu'un modal
  // affiche lui-même la progression.
  const addVideosToVoyage = async (
    voyageId: number,
    videos: File[],
    options: UploadOptions & { album?: { title: string; folder?: string }; hidden?: boolean } = {}
  ): Promise<UploadFailure[]> => {
    if (!videos.length) return []
    const { onFileStatus, shouldNotify = () => true, controller } = options
    isLoading.value = true
    const failures: UploadFailure[] = []
    let added = 0
    const key = uploadStore.start(options.album?.title ?? 'Album', videos.length, {
      kind: 'video',
      folder: options.album?.folder,
      hidden: !!options.hidden && !inBackground,
      cancel: controller ? () => controller.abort() : undefined
    })
    uploadKey.value = key
    const report = (detail?: string) => uploadStore.update(key, { uploaded: added, failed: failures.length, detail })
    const counter = (i: number) => (videos.length > 1 ? ` ${i + 1} / ${videos.length}` : '')
    try {
      for (const [i, file] of videos.entries()) {
        if (controller?.signal.aborted) break
        progress.value = { index: i + 1, total: videos.length, step: 'compress', percent: 0 }
        report(`Préparation de la vidéo${counter(i)}…`)
        onFileStatus?.(file, 'uploading')
        try {
          const compressed = await compressVideo(
            file,
            (p) => {
              const percent = Math.round(p * 100)
              if (!progress.value || progress.value.percent === percent) return
              progress.value = { ...progress.value, percent }
              report(`Préparation de la vidéo${counter(i)}… ${percent} %`)
            },
            planStore.limits.videoMaxSeconds
          )
          // Arrêt demandé pendant la préparation : la vidéo n'est pas envoyée.
          if (controller?.signal.aborted) {
            onFileStatus?.(file, 'pending')
            break
          }
          progress.value = { index: i + 1, total: videos.length, step: 'upload', percent: 100 }
          report(`Envoi de la vidéo${counter(i)}…`)
          await uploadVideoEndpoint(voyageId, { ...compressed, title: file.name, visibility: options.visibility })
          added++
          onFileStatus?.(file, 'done')
        } catch (err) {
          console.error('❌ Vidéo non ajoutée:', err)
          const reason = err instanceof Error ? err.message : String(err)
          failures.push({ file, reason })
          onFileStatus?.(file, 'failed', reason)
        }
        report()
      }
      const stopped = !!controller?.signal.aborted
      // Arrêté : les vidéos jamais parties ne comptent pas comme « non envoyées ».
      if (stopped) uploadStore.update(key, { total: added + failures.length, stopping: false, stopped: true })
      uploadStore.update(key, { detail: undefined })
      uploadStore.finish(key)

      const errors = failures.map((f) => f.reason)
      if (!shouldNotify() || stopped) {
        // Résultat affiché par l'appelant.
      } else if (!errors.length) {
        toast.displaySuccess({ message: added > 1 ? 'Vidéos ajoutées !' : 'Vidéo ajoutée !', hideCloseButton: true })
      } else {
        toast.displayError({
          message:
            errors.length === videos.length
              ? `Vidéo${videos.length > 1 ? 's' : ''} non ajoutée${videos.length > 1 ? 's' : ''} : ${errors[0]}`
              : `${errors.length} vidéo${errors.length > 1 ? 's' : ''} sur ${videos.length} non ajoutée${errors.length > 1 ? 's' : ''} : ${errors[0]}`
        })
      }
      return failures
    } catch (err) {
      uploadStore.dismiss(key)
      throw err
    } finally {
      isLoading.value = false
      progress.value = null
    }
  }

  // Modal fermé pendant l'envoi : la progression passe dans la barre du bas (aussi pour les vidéos
  // pas encore commencées, envoyées après les photos).
  const showInBackground = () => {
    inBackground = true
    if (uploadKey.value !== null) uploadStore.update(uploadKey.value, { hidden: false })
  }
  // Envoi terminé avec le modal ouvert : rien à garder dans la barre du bas.
  const dismissUpload = () => {
    if (uploadKey.value !== null) uploadStore.dismiss(uploadKey.value)
  }

  return { addVideosToVoyage, isLoading, progress, showInBackground, dismissUpload }
}
