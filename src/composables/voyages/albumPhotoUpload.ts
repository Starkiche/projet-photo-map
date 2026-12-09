import { resizeForDisplay, type DisplayImage } from '@/helpers/imageResize.helper'
import { useFaceScanStore } from '@/stores/faceScanStore'
import {
  addPhotosToVoyageEndpoint,
  ApiError,
  putToSignedUrl,
  registerDirectUpload,
  requestDirectUploadSlots,
  type PhotoVisibility,
  type SkippedUpload
} from '@/services/voyageService'

// Envoi classique (photos traitées par le serveur) : photos par requête. Le backend garde en mémoire
// tous les fichiers d'une requête (multer memoryStorage) avant de les redimensionner un par un :
// envoyer un album entier d'un coup (ex : 25 photos) faisait tomber l'instance de prod, faute de
// mémoire, en plein traitement. Par lots, la mémoire et la durée de chaque requête restent bornées.
export const PHOTO_UPLOAD_BATCH_SIZE = 5

export const chunkFiles = (files: File[], size = PHOTO_UPLOAD_BATCH_SIZE): File[][] => {
  const chunks: File[][] = []
  for (let i = 0; i < files.length; i += size) chunks.push(files.slice(i, i + size))
  return chunks
}

// Envoi direct (navigateur → R2) : photos préparées et enregistrées ensemble (10 au plus côté
// serveur), et fichiers envoyés en même temps vers R2.
const DIRECT_CHUNK_SIZE = 6
const PUT_CONCURRENCY = 4

// Envoi direct indisponible (serveur sans ces routes, règle CORS absente sur le bucket…) : constaté
// une fois, tout le reste de la session passe par l'envoi classique sans retenter.
let directUploadUnavailable = false

export interface PhotoUploadOutcome {
  file: File
  ok: boolean
  reason?: string
}

interface UploadHooks {
  // Lot sur le point d'être envoyé (statut « en cours » sur ses miniatures).
  onStart?: (files: File[]) => void
  // Résultat de chaque photo, dès qu'il est connu.
  onResult: (outcome: PhotoUploadOutcome) => void
  // Visibilité choisie avant l'envoi (sinon celle de l'album, côté serveur).
  visibility?: PhotoVisibility
  // « Arrêter l'envoi » : on s'arrête à la fin du lot en cours (pas en plein milieu, pour ne pas
  // laisser sur le stockage des fichiers jamais enregistrés). Les photos non envoyées n'ont pas de résultat.
  signal?: AbortSignal
}

interface PreparedPhoto {
  file: File
  display: DisplayImage
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))

// Exécute les tâches `limit` par `limit`, dans l'ordre, sans s'arrêter sur un échec.
const runLimited = async <T>(tasks: (() => Promise<T>)[], limit: number): Promise<PromiseSettledResult<T>[]> => {
  const results: PromiseSettledResult<T>[] = Array.from({ length: tasks.length })
  let next = 0
  const worker = async () => {
    while (next < tasks.length) {
      const index = next++
      try {
        results[index] = { status: 'fulfilled', value: await tasks[index]!() }
      } catch (reason) {
        results[index] = { status: 'rejected', reason }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker))
  return results
}

// Réduction dans le navigateur, une photo à la fois (mémoire du téléphone). Fichier illisible par le
// navigateur (ex : HEIC hors Safari) : envoi classique.
const preparePhotos = async (files: File[], maxSide: number) => {
  const prepared: PreparedPhoto[] = []
  const undecodable: File[] = []
  for (const file of files) {
    try {
      prepared.push({ file, display: await resizeForDisplay(file, maxSide) })
    } catch {
      undecodable.push(file)
    }
  }
  return { prepared, undecodable }
}

// Refus du serveur rattachés aux fichiers par leur nom (une fois chacun).
const outcomesFromSkipped = (files: File[], skipped: SkippedUpload[]): PhotoUploadOutcome[] => {
  const pending = [...skipped]
  return files.map((file) => {
    const i = pending.findIndex((s) => s.name === file.name)
    if (i === -1) {
      return { file, ok: true }
    }
    const reason = pending[i]!.reason
    pending.splice(i, 1)
    return { file, ok: false, reason }
  })
}

const legacyUpload = async (voyageId: number, files: File[], hooks: UploadHooks) => {
  for (const batch of chunkFiles(files)) {
    try {
      const formData = new FormData()
      batch.forEach((file) => formData.append('photos', file))
      // Date du fichier sur l'appareil : date de repli quand la photo n'en contient pas (backend lib/photoDate.ts).
      formData.append('fileDates', JSON.stringify(batch.map((file) => file.lastModified)))
      if (hooks.visibility) formData.append('visibility', hooks.visibility)
      const skipped = (await addPhotosToVoyageEndpoint(voyageId, formData)).skipped ?? []
      outcomesFromSkipped(batch, skipped).forEach(hooks.onResult)
    } catch (error) {
      console.error('❌ Lot de photos non envoyé:', error)
      batch.forEach((file) => hooks.onResult({ file, ok: false, reason: errorMessage(error) }))
    }
  }
}

// Un lot en envoi direct. Renvoie les photos à repasser par l'envoi classique.
const directUpload = async (voyageId: number, photos: PreparedPhoto[], hooks: UploadHooks): Promise<File[]> => {
  let slots
  try {
    slots = await requestDirectUploadSlots(
      voyageId,
      photos.map(({ file, display }) => ({ name: file.name, size: file.size, mime: file.type, displayType: display.type }))
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      directUploadUnavailable = true
      return photos.map((p) => p.file)
    }
    // Refus réel (quota, limite de photos par album…) : l'envoi classique serait refusé aussi.
    photos.forEach(({ file }) => hooks.onResult({ file, ok: false, reason: errorMessage(error) }))
    return []
  }

  // Version d'affichage et original de chaque photo, envoyés en parallèle (4 fichiers à la fois).
  const tasks = photos.flatMap(({ file, display }, i) => {
    const slot = slots[i]!
    return [
      () => putToSignedUrl(slot.displayUploadUrl, display.blob, display.type),
      () => putToSignedUrl(slot.sourceUploadUrl, file, slot.sourceContentType)
    ]
  })
  const results = await runLimited(tasks, PUT_CONCURRENCY)
  const displayOk = photos.map((_, i) => results[i * 2]!.status === 'fulfilled')
  const sourceOk = photos.map((_, i) => results[i * 2 + 1]!.status === 'fulfilled')

  // Aucune version d'affichage n'est passée : envoi direct impossible ici (CORS, lien refusé…).
  if (!displayOk.some(Boolean)) {
    console.warn('Envoi direct vers le stockage impossible, envoi classique à la place.', results[0])
    directUploadUnavailable = true
    return photos.map((p) => p.file)
  }

  const uploaded = photos.filter((_, i) => displayOk[i])
  try {
    const { skipped = [] } = await registerDirectUpload(
      voyageId,
      photos.flatMap(({ file, display }, i) =>
        displayOk[i]
          ? [
              {
                displayKey: slots[i]!.displayKey,
                // Original non arrivé : la photo est gardée sans original, comme avec l'envoi classique.
                sourceKey: sourceOk[i] ? slots[i]!.sourceKey : null,
                name: file.name,
                mime: slots[i]!.sourceContentType,
                width: display.width,
                height: display.height,
                lastModified: file.lastModified
              }
            ]
          : []
      ),
      hooks.visibility
    )
    outcomesFromSkipped(
      uploaded.map((p) => p.file),
      skipped
    ).forEach(hooks.onResult)
  } catch (error) {
    uploaded.forEach(({ file }) => hooks.onResult({ file, ok: false, reason: errorMessage(error) }))
  }
  // Version d'affichage non envoyée pour certaines seulement : retentées par l'envoi classique.
  return photos.filter((_, i) => !displayOk[i]).map((p) => p.file)
}

/**
 * Ajoute des photos à un album existant. Envoi direct vers R2 quand c'est possible : le navigateur
 * réduit chaque photo (taille d'affichage `maxSide`), envoie la version d'affichage et l'original
 * directement sur R2, puis le serveur les enregistre. Le lot suivant est préparé pendant l'envoi du
 * lot en cours. Repli sur l'envoi classique (photos traitées par le serveur) pour les fichiers que le
 * navigateur ne sait pas lire, ou si l'envoi direct n'est pas disponible.
 */
export const uploadPhotosToAlbum = async (voyageId: number, files: File[], maxSide: number, hooks: UploadHooks) => {
  const chunks = chunkFiles(files, DIRECT_CHUNK_SIZE)
  let nextPreparation: ReturnType<typeof preparePhotos> | null = null
  for (let i = 0; i < chunks.length; i++) {
    if (hooks.signal?.aborted) break
    const chunk = chunks[i]!
    hooks.onStart?.(chunk)
    if (directUploadUnavailable) {
      nextPreparation = null
      await legacyUpload(voyageId, chunk, hooks)
      continue
    }
    const { prepared, undecodable } = await (nextPreparation ?? preparePhotos(chunk, maxSide))
    const following = chunks[i + 1]
    nextPreparation = following ? preparePhotos(following, maxSide) : null
    const fallback = prepared.length ? await directUpload(voyageId, prepared, hooks) : []
    const legacyFiles = [...undecodable, ...fallback]
    if (legacyFiles.length) {
      await legacyUpload(voyageId, legacyFiles, hooks)
    }
  }
  // Reconnaissance des personnes activée : les nouvelles photos sont analysées juste après.
  useFaceScanStore().scanNewSoon(files.length)
}
