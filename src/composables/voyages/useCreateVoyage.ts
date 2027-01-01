import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import useToast from '../utils/useToast'
import { createVoyageEndpoint, type SkippedUpload } from '@/services/voyageService'
import type { IVoyageCreateForm } from '@/views/voyagesPage/interfaces/IVoyageCreateForm'
import { useAlbumUploadStore, WAITING_FOR_NETWORK } from '@/stores/albumUploadStore'
import { usePlanStore } from '@/stores/planStore'
import { ref } from 'vue'
import { uploadPhotosToAlbum } from './albumPhotoUpload'

// Envoi par lots, partagé avec l'ajout de photos et le lien d'envoi depuis un téléphone.
export { chunkFiles, PHOTO_UPLOAD_BATCH_SIZE } from './albumPhotoUpload'

// Raisons des photos refusées par le serveur, pour le message affiché (« format HEIC… »).
export const skippedReasons = (skipped: SkippedUpload[]): string => [...new Set(skipped.map((s) => s.reason))].join(', ')

export const useCreateVoyage = () => {
  const toast = useToast()
  const isLoading = ref(false)
  // Progression de l'envoi des photos (affichée sur la page de création).
  const uploadedPhotos = ref(0)
  const totalPhotos = ref(0)
  // Hors ligne : l'envoi reprend seul au retour du réseau.
  const waitingForNetwork = ref(false)

  const uploadStore = useAlbumUploadStore()
  const planStore = usePlanStore()

  // `controller` : « Arrêter l'envoi » (page de création ou barre du bas) ; l'album reste créé avec
  // les photos déjà envoyées.
  const createVoyage = async (formData: IVoyageCreateForm, { controller }: { controller?: AbortController } = {}) => {
    isLoading.value = true
    uploadedPhotos.value = 0
    totalPhotos.value = formData.photos.length
    // Progression visible partout dans l'appli (l'envoi continue si on quitte la page).
    const uploadKey = formData.photos.length ? uploadStore.start(formData.title || 'Nouvel album', formData.photos.length, {
          cancel: controller ? () => controller.abort() : undefined
        })
      : null
    const report = (patch: Parameters<typeof uploadStore.update>[1]) => {
      if (uploadKey !== null) uploadStore.update(uploadKey, patch)
    }

    try {
      // 1. Création de l'album, sans photo (les abonnés sont notifiés à ce moment-là).
      const formDataToSend = new FormData()
      formDataToSend.append(
        'voyageData',
        JSON.stringify({
          title: formData.title || '',
          resume: formData.resume || '',
          countries: JSON.stringify(formData.countries || []),
          locations: JSON.stringify(formData.locations || []),
          startDate: (formData.startDate || '').replace(/\//g, '-'),
          endDate: (formData.endDate || '').replace(/\//g, '-'),
          tags: JSON.stringify(formData.tags || []),
          visibility: formData.visibility || 'public'
        })
      )
      const response = await createVoyageEndpoint(formDataToSend)
      if (!response.ok) {
        const body = await response.json().catch(() => null)
        throw new Error(body?.error || `Erreur création album: ${response.statusText}`)
      }
      const result = await response.json()
      report({ folder: result?.voyage?.folder })

      // 2. Photos ajoutées à l'album (envoi direct vers le stockage quand c'est possible, cf.
      //    albumPhotoUpload.ts) ; la 1re photo enregistrée devient la couverture. Une photo refusée
      //    n'empêche pas les suivantes : on prévient à la fin.
      const voyageId: number | undefined = result?.voyage?.id
      const reasons: SkippedUpload[] = []
      let failedPhotos = 0
      if (voyageId && formData.photos.length) {
        await planStore.ensureLoaded().catch(() => undefined)
        await uploadPhotosToAlbum(voyageId, formData.photos, planStore.limits.photoMaxSide, {
          visibility: formData.photosVisibility,
          signal: controller?.signal,
          onWaiting: (waiting) => {
            waitingForNetwork.value = waiting
            report({ detail: waiting ? WAITING_FOR_NETWORK : undefined })
          },
          onResult: ({ file, ok, reason }) => {
            if (ok) {
              uploadedPhotos.value++
            } else {
              failedPhotos++
              reasons.push({ name: file.name, reason: reason ?? '' })
            }
            report({ uploaded: uploadedPhotos.value, failed: failedPhotos })
          }
        })
      } else {
        failedPhotos = formData.photos.length
      }
      const stopped = !!controller?.signal.aborted
      if (uploadKey !== null) {
        // Arrêté : les photos jamais parties ne comptent pas comme échecs.
        if (stopped) report({ total: uploadedPhotos.value + failedPhotos, stopping: false, stopped: true })
        uploadStore.finish(uploadKey)
      }

      if (stopped) {
        toast.displaySuccess({
          message: `Album "${formData.title}" créé. Envoi arrêté : ${uploadedPhotos.value} photo${uploadedPhotos.value > 1 ? 's' : ''} sur ${formData.photos.length} ajoutée${uploadedPhotos.value > 1 ? 's' : ''}.`,
          hideCloseButton: true
        })
      } else if (failedPhotos > 0) {
        toast.displayError({
          message: `Album "${formData.title}" créé, mais ${failedPhotos} photo${failedPhotos > 1 ? 's' : ''} n'${failedPhotos > 1 ? 'ont' : 'a'} pas pu être ajoutée${failedPhotos > 1 ? 's' : ''}${reasons.length ? ` (${skippedReasons(reasons)})` : ''}. Vous pouvez les ajouter depuis l'album.`
        })
      } else {
        toast.displaySuccess({ message: `Album "${formData.title}" créé avec succès !`, hideCloseButton: true })
      }
      bus.emit(EventBusName.TRIGGER_SEARCH_VOYAGES)

      return result
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error('❌ Erreur:', errorMessage)
      if (uploadKey !== null) uploadStore.dismiss(uploadKey)
      toast.displayError({ message: `Création album échouée: ${errorMessage}` })
      throw new Error(`Création album échouée: ${errorMessage}`)
    } finally {
      isLoading.value = false
    }
  }

  return { createVoyage, isLoading, uploadedPhotos, totalPhotos, waitingForNetwork }
}
