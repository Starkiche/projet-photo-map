import { addPhotosToVoyageEndpoint } from '@/services/voyageService'
import { useAlbumUploadStore } from '@/stores/albumUploadStore'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { chunkFiles } from './useCreateVoyage'

// Suivi fichier par fichier (modal d'ajout : statut sur chaque miniature, bilan des refus).
export type UploadFileStatus = 'uploading' | 'done' | 'failed'
export interface UploadFailure {
  file: File
  reason: string
}
export interface UploadOptions {
  onFileStatus?: (file: File, status: UploadFileStatus, reason?: string) => void
  // Toast de fin : seulement si personne d'autre n'affiche le résultat (modal fermé en cours d'envoi).
  shouldNotify?: () => boolean
}

export const useAddPhotosToVoyage = () => {
  const toast = useToast()
  const isLoading = ref(false)
  // Progression (modal d'ajout) ; aussi dans la barre du bas de l'appli si le modal est fermé.
  const uploaded = ref(0)
  const total = ref(0)
  const uploadKey = ref<number | null>(null)
  const uploadStore = useAlbumUploadStore()

  // Envoi par lots (cf. PHOTO_UPLOAD_BATCH_SIZE dans useCreateVoyage.ts) : un gros envoi d'un seul
  // coup peut épuiser la mémoire du serveur de prod. Un lot en échec n'empêche pas les suivants.
  // Renvoie les photos non ajoutées, avec la raison (refus du serveur ou lot en échec).
  const addPhotosToVoyage = async (
    voyageId: number,
    photos: File[],
    album?: { title: string; folder?: string },
    options: UploadOptions = {}
  ): Promise<UploadFailure[]> => {
    const { onFileStatus, shouldNotify = () => true } = options
    isLoading.value = true
    uploaded.value = 0
    total.value = photos.length
    // Masqué de la barre du bas tant que le modal est ouvert (cf. showInBackground).
    uploadKey.value = uploadStore.start(album?.title ?? 'Album', photos.length, { folder: album?.folder, hidden: true })

    const failures: UploadFailure[] = []
    try {
      for (const batch of chunkFiles(photos)) {
        batch.forEach((file) => onFileStatus?.(file, 'uploading'))
        try {
          const formData = new FormData()
          batch.forEach((file) => formData.append('photos', file))
          const skipped = (await addPhotosToVoyageEndpoint(voyageId, formData)).skipped ?? []
          // Refus du serveur rattachés aux fichiers par leur nom (une fois chacun).
          const pending = [...skipped]
          for (const file of batch) {
            const i = pending.findIndex((s) => s.name === file.name)
            if (i === -1) {
              uploaded.value++
              onFileStatus?.(file, 'done')
            } else {
              failures.push({ file, reason: pending[i]!.reason })
              onFileStatus?.(file, 'failed', pending[i]!.reason)
              pending.splice(i, 1)
            }
          }
        } catch (batchError) {
          console.error('❌ Lot de photos non envoyé:', batchError)
          const reason = batchError instanceof Error ? batchError.message : String(batchError)
          for (const file of batch) {
            failures.push({ file, reason })
            onFileStatus?.(file, 'failed', reason)
          }
        }
        if (uploadKey.value !== null) uploadStore.update(uploadKey.value, { uploaded: uploaded.value, failed: failures.length })
      }
      if (uploadKey.value !== null) uploadStore.finish(uploadKey.value)

      if (shouldNotify()) {
        if (!failures.length) {
          toast.displaySuccess({ message: 'Photos ajoutées avec succès !', hideCloseButton: true })
        } else {
          const n = failures.length
          toast.displayError({
            message: `${n} photo${n > 1 ? 's' : ''} sur ${photos.length} n'${n > 1 ? 'ont' : 'a'} pas pu être ajoutée${n > 1 ? 's' : ''} : ${failures[0]!.reason}`
          })
        }
      }
      return failures
    } finally {
      isLoading.value = false
    }
  }

  // Modal fermé pendant l'envoi : la progression passe dans la barre du bas.
  const showInBackground = () => {
    if (uploadKey.value !== null) uploadStore.update(uploadKey.value, { hidden: false })
  }
  // Envoi terminé avec le modal ouvert : rien à garder dans la barre du bas.
  const dismissUpload = () => {
    if (uploadKey.value !== null) uploadStore.dismiss(uploadKey.value)
  }

  return { addPhotosToVoyage, isLoading, uploaded, total, showInBackground, dismissUpload }
}
