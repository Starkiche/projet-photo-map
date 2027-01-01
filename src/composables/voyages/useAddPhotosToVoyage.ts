import type { PhotoVisibility } from '@/services/voyageService'
import { useAlbumUploadStore, WAITING_FOR_NETWORK } from '@/stores/albumUploadStore'
import { usePlanStore } from '@/stores/planStore'
import { ref } from 'vue'
import useToast from '../utils/useToast'
import { uploadPhotosToAlbum } from './albumPhotoUpload'

// Suivi fichier par fichier (modal d'ajout : statut sur chaque miniature, bilan des refus).
export type UploadFileStatus = 'pending' | 'uploading' | 'done' | 'failed'
export interface UploadFailure {
  file: File
  reason: string
}
export interface UploadOptions {
  onFileStatus?: (file: File, status: UploadFileStatus, reason?: string) => void
  // Toast de fin : seulement si personne d'autre n'affiche le résultat (modal fermé en cours d'envoi).
  shouldNotify?: () => boolean
  // Visibilité choisie avant l'envoi (sinon celle de l'album).
  visibility?: PhotoVisibility
  // Arrêt de l'envoi (fin du lot en cours) : depuis le modal, ou la barre du bas via le store.
  controller?: AbortController
}

export const useAddPhotosToVoyage = () => {
  const toast = useToast()
  const isLoading = ref(false)
  // Progression (modal d'ajout) ; aussi dans la barre du bas de l'appli si le modal est fermé.
  const uploaded = ref(0)
  const total = ref(0)
  // Hors ligne : l'envoi reprend seul au retour du réseau.
  const waitingForNetwork = ref(false)
  const uploadKey = ref<number | null>(null)
  const uploadStore = useAlbumUploadStore()
  const planStore = usePlanStore()

  // Envoi par lots, direct vers le stockage quand c'est possible (cf. albumPhotoUpload.ts). Une photo
  // ou un lot en échec n'empêche pas les suivants. Renvoie les photos non ajoutées, avec la raison
  // (refus du serveur ou lot en échec).
  const addPhotosToVoyage = async (
    voyageId: number,
    photos: File[],
    album?: { title: string; folder?: string },
    options: UploadOptions = {}
  ): Promise<UploadFailure[]> => {
    const { onFileStatus, shouldNotify = () => true, visibility, controller } = options
    isLoading.value = true
    uploaded.value = 0
    total.value = photos.length
    // Masqué de la barre du bas tant que le modal est ouvert (cf. showInBackground).
    uploadKey.value = uploadStore.start(album?.title ?? 'Album', photos.length, {
      folder: album?.folder,
      hidden: true,
      cancel: controller ? () => controller.abort() : undefined
    })

    const failures: UploadFailure[] = []
    try {
      await planStore.ensureLoaded().catch(() => undefined)
      await uploadPhotosToAlbum(voyageId, photos, planStore.limits.photoMaxSide, {
        visibility,
        signal: controller?.signal,
        onWaiting: (waiting) => {
          waitingForNetwork.value = waiting
          if (uploadKey.value !== null) uploadStore.update(uploadKey.value, { detail: waiting ? WAITING_FOR_NETWORK : undefined })
        },
        onStart: (batch) => batch.forEach((file) => onFileStatus?.(file, 'uploading')),
        onResult: ({ file, ok, reason }) => {
          if (ok) {
            uploaded.value++
            onFileStatus?.(file, 'done')
          } else {
            failures.push({ file, reason: reason ?? '' })
            onFileStatus?.(file, 'failed', reason)
          }
          if (uploadKey.value !== null) uploadStore.update(uploadKey.value, { uploaded: uploaded.value, failed: failures.length })
        }
      })
      const stopped = !!controller?.signal.aborted
      if (uploadKey.value !== null) {
        // Arrêté : les photos jamais parties ne comptent pas comme « non envoyées » (échecs).
        if (stopped) uploadStore.update(uploadKey.value, { total: uploaded.value + failures.length, stopping: false, stopped: true })
        uploadStore.finish(uploadKey.value)
      }

      if (shouldNotify()) {
        if (stopped) {
          toast.displaySuccess({ message: `Envoi arrêté : ${uploaded.value} photo${uploaded.value > 1 ? 's' : ''} ajoutée${uploaded.value > 1 ? 's' : ''}.`, hideCloseButton: true })
        } else if (!failures.length) {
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

  return { addPhotosToVoyage, isLoading, uploaded, total, waitingForNetwork, showInBackground, dismissUpload }
}
