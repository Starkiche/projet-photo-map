import { resizeForDisplay, type DisplayImage } from '@/helpers/imageResize.helper'
import {
  isNetworkError,
  isOffline,
  isTransientError,
  UploadStoppedError,
  waitBeforeRetry,
  waitForNetwork,
  withRetry
} from '@/helpers/uploadRetry.helper'
import { useFaceScanStore } from '@/stores/faceScanStore'
import {
  addPhotosToVoyageEndpoint,
  ApiError,
  putToSignedUrl,
  registerDirectUpload,
  requestDirectUploadSlots,
  type DirectUploadSlot,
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

// Enregistrement : première nouvelle tentative plus tardive, pour laisser finir une requête dont seule
// la réponse s'est perdue (sinon les mêmes photos pourraient être enregistrées deux fois).
const REGISTER_RETRY_DELAYS_MS = [5000, 10000, 20000]
// Liens signés valables 30 min côté serveur : au-delà (longue coupure), on en redemande.
const SIGNED_URL_MAX_AGE_MS = 25 * 60 * 1000

// Envoi direct indisponible (serveur sans ces routes, ou plusieurs lots de suite refusés par le
// stockage alors que l'envoi classique passe : règle CORS absente…) : tout le reste de la session
// passe par l'envoi classique. Un seul lot raté ne suffit pas (coupure passagère).
const MAX_FAILED_DIRECT_CHUNKS = 3
let failedDirectChunks = 0
let directUploadUnavailable = false

// Lots de suite entièrement perdus faute de réseau, malgré les nouvelles tentatives : on n'insiste pas
// sur tout le reste de l'album.
const MAX_LOST_CHUNKS = 3
const CONNECTION_LOST = 'connexion perdue'

export interface PhotoUploadOutcome {
  file: File
  ok: boolean
  reason?: string
  // Échec dû au réseau, pas à un refus.
  network?: boolean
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
  // Hors ligne : true pendant l'attente du retour du réseau, puis false.
  onWaiting?: (waiting: boolean) => void
}

interface PreparedPhoto {
  file: File
  display: DisplayImage
}

// Message du navigateur en anglais (« Failed to fetch ») pour une coupure : remplacé.
const errorMessage = (error: unknown) =>
  isNetworkError(error) ? CONNECTION_LOST : error instanceof Error ? error.message : String(error)
const failure = (file: File, error: unknown): PhotoUploadOutcome => ({
  file,
  ok: false,
  reason: errorMessage(error),
  network: isNetworkError(error)
})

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

// Photos déjà parties au serveur quand la connexion coupe : impossible de savoir si elles sont
// enregistrées, donc pas de nouvelle tentative (risque de doublons), sauf si l'appareil était déjà hors
// ligne au départ de la requête.
const sendLegacyBatch = async (voyageId: number, formData: FormData, hooks: UploadHooks) => {
  for (;;) {
    const offlineBefore = isOffline()
    try {
      return await addPhotosToVoyageEndpoint(voyageId, formData)
    } catch (error) {
      if (!offlineBefore || !isNetworkError(error)) throw error
      await waitForNetwork(hooks)
      if (hooks.signal?.aborted) throw new UploadStoppedError()
    }
  }
}

const legacyUpload = async (voyageId: number, files: File[], hooks: UploadHooks) => {
  for (const batch of chunkFiles(files)) {
    try {
      const formData = new FormData()
      batch.forEach((file) => formData.append('photos', file))
      // Date du fichier sur l'appareil : date de repli quand la photo n'en contient pas (backend lib/photoDate.ts).
      formData.append('fileDates', JSON.stringify(batch.map((file) => file.lastModified)))
      if (hooks.visibility) formData.append('visibility', hooks.visibility)
      const skipped = (await sendLegacyBatch(voyageId, formData, hooks)).skipped ?? []
      outcomesFromSkipped(batch, skipped).forEach(hooks.onResult)
    } catch (error) {
      if (error instanceof UploadStoppedError) return
      console.error('❌ Lot de photos non envoyé:', error)
      batch.forEach((file) => hooks.onResult(failure(file, error)))
    }
  }
}

// Envoie les fichiers vers R2, puis retente ensemble ceux en échec passager. Renvoie l'erreur de
// chaque fichier (null : arrivé), et `stopped` si l'arrêt a été demandé entre deux tentatives.
const putFiles = async (tasks: (() => Promise<void>)[], hooks: UploadHooks) => {
  const errors: unknown[] = tasks.map(() => null)
  let pending = tasks.map((_, i) => i)
  let used = 0
  for (;;) {
    const results = await runLimited(pending.map((i) => tasks[i]!), PUT_CONCURRENCY)
    results.forEach((result, n) => {
      errors[pending[n]!] = result.status === 'rejected' ? (result.reason ?? new Error('Envoi échoué')) : null
    })
    pending = pending.filter((i) => errors[i] !== null && isTransientError(errors[i]))
    if (!pending.length) return { errors, stopped: false }
    try {
      const next = await waitBeforeRetry(used, hooks)
      if (next === null) return { errors, stopped: false }
      used = next
    } catch {
      return { errors, stopped: true }
    }
  }
}

interface DirectResult {
  // Photos à repasser par l'envoi classique.
  fallback: File[]
  // Aucune version d'affichage n'est passée, alors que le serveur répond.
  refused: boolean
}

const directUpload = async (voyageId: number, photos: PreparedPhoto[], hooks: UploadHooks): Promise<DirectResult> => {
  const nothingLeft: DirectResult = { fallback: [], refused: false }
  let slots: DirectUploadSlot[]
  try {
    slots = await withRetry(
      () =>
        requestDirectUploadSlots(
          voyageId,
          photos.map(({ file, display }) => ({ name: file.name, size: file.size, mime: file.type, displayType: display.type }))
        ),
      hooks
    )
  } catch (error) {
    if (error instanceof UploadStoppedError) return nothingLeft
    if (error instanceof ApiError && error.status === 404) {
      directUploadUnavailable = true
      return { fallback: photos.map((p) => p.file), refused: false }
    }
    // Refus réel (quota, limite de photos par album…) : l'envoi classique serait refusé aussi.
    photos.forEach(({ file }) => hooks.onResult(failure(file, error)))
    return nothingLeft
  }
  const issuedAt = Date.now()

  // Version d'affichage et original de chaque photo, envoyés en parallèle (4 fichiers à la fois).
  const { errors, stopped } = await putFiles(
    photos.flatMap(({ file, display }, i) => {
      const slot = slots[i]!
      return [
        () => putToSignedUrl(slot.displayUploadUrl, display.blob, display.type),
        () => putToSignedUrl(slot.sourceUploadUrl, file, slot.sourceContentType)
      ]
    }),
    hooks
  )
  const sent = photos.map((photo, i) => ({ photo, slot: slots[i]!, displayError: errors[i * 2], sourceError: errors[i * 2 + 1] }))
  const arrived = sent.filter((s) => s.displayError === null && s.sourceError === null)

  if (arrived.length) {
    try {
      const { skipped = [] } = await withRetry(
        () =>
          registerDirectUpload(
            voyageId,
            arrived.map(({ photo: { file, display }, slot }) => ({
              displayKey: slot.displayKey,
              sourceKey: slot.sourceKey,
              name: file.name,
              mime: slot.sourceContentType,
              width: display.width,
              height: display.height,
              lastModified: file.lastModified
            })),
            hooks.visibility
          ),
        { ...hooks, delays: REGISTER_RETRY_DELAYS_MS }
      )
      const byKey = new Map(skipped.map((s) => [s.displayKey, s]))
      const unkeyed = skipped.filter((s) => !s.displayKey)
      for (const { photo, slot } of arrived) {
        const refusal = byKey.get(slot.displayKey) ?? unkeyed.find((s) => s.name === photo.file.name)
        // Déjà enregistrée : la réponse d'une tentative précédente s'était perdue.
        if (!refusal || refusal.alreadyRegistered) hooks.onResult({ file: photo.file, ok: true })
        else hooks.onResult({ file: photo.file, ok: false, reason: refusal.reason })
      }
    } catch (error) {
      if (error instanceof UploadStoppedError) return nothingLeft
      arrived.forEach(({ photo }) => hooks.onResult(failure(photo.file, error)))
    }
  }
  // Arrêté pendant une attente : les photos pas encore arrivées n'ont pas de résultat.
  if (stopped) return nothingLeft

  // Liens périmés après une longue coupure : on recommence ces photos avec de nouveaux liens.
  const tooOld = Date.now() - issuedAt > SIGNED_URL_MAX_AGE_MS
  const isExpired = (error: unknown) => tooOld && error instanceof ApiError && error.status === 403
  const expired = sent.filter((s) => isExpired(s.displayError) || isExpired(s.sourceError))
  const failed = sent.filter((s) => !arrived.includes(s) && !expired.includes(s))

  // Original non arrivé : photo signalée non envoyée, plutôt que gardée sans son original.
  failed.filter((s) => s.displayError === null).forEach((s) => hooks.onResult(failure(s.photo.file, s.sourceError)))

  const fallback = failed.filter((s) => s.displayError !== null).map((s) => s.photo.file)
  const refused = sent.every((s) => s.displayError !== null) && !expired.length
  if (refused) console.warn('Envoi direct vers le stockage impossible, envoi classique à la place.', sent[0]!.displayError)
  if (!expired.length || hooks.signal?.aborted) return { fallback, refused }
  const renewed = await directUpload(voyageId, expired.map((s) => s.photo), hooks)
  return { fallback: [...fallback, ...renewed.fallback], refused: renewed.refused }
}

/**
 * Ajoute des photos à un album existant. Envoi direct vers R2 quand c'est possible : le navigateur
 * réduit chaque photo (taille d'affichage `maxSide`), envoie la version d'affichage et l'original
 * directement sur R2, puis le serveur les enregistre. Le lot suivant est préparé pendant l'envoi du
 * lot en cours. Une erreur passagère est retentée, une coupure attend le retour du réseau
 * (helpers/uploadRetry.helper.ts). Repli sur l'envoi classique (photos traitées par le serveur) pour
 * les fichiers que le navigateur ne sait pas lire, ou si l'envoi direct n'est pas disponible.
 */
export const uploadPhotosToAlbum = async (voyageId: number, files: File[], maxSide: number, uploadHooks: UploadHooks) => {
  let chunkSucceeded = 0
  let chunkLost = 0
  const hooks: UploadHooks = {
    ...uploadHooks,
    onResult: (outcome) => {
      if (outcome.ok) chunkSucceeded++
      else if (outcome.network) chunkLost++
      uploadHooks.onResult(outcome)
    }
  }

  const chunks = chunkFiles(files, DIRECT_CHUNK_SIZE)
  let nextPreparation: ReturnType<typeof preparePhotos> | null = null
  let lostChunks = 0
  for (let i = 0; i < chunks.length; i++) {
    if (hooks.signal?.aborted) break
    const chunk = chunks[i]!
    if (lostChunks >= MAX_LOST_CHUNKS) {
      chunk.forEach((file) => hooks.onResult({ file, ok: false, reason: CONNECTION_LOST, network: true }))
      continue
    }
    chunkSucceeded = 0
    chunkLost = 0
    hooks.onStart?.(chunk)
    if (directUploadUnavailable) {
      nextPreparation = null
      await legacyUpload(voyageId, chunk, hooks)
    } else {
      const { prepared, undecodable } = await (nextPreparation ?? preparePhotos(chunk, maxSide))
      const following = chunks[i + 1]
      nextPreparation = following ? preparePhotos(following, maxSide) : null
      const { fallback, refused } = prepared.length ? await directUpload(voyageId, prepared, hooks) : { fallback: [], refused: false }
      if (prepared.length && !refused) failedDirectChunks = 0
      if (fallback.length) {
        const before = chunkSucceeded
        await legacyUpload(voyageId, fallback, hooks)
        // Le réseau marche mais le stockage refuse l'envoi direct.
        if (refused && chunkSucceeded > before && ++failedDirectChunks >= MAX_FAILED_DIRECT_CHUNKS) directUploadUnavailable = true
      }
      if (undecodable.length && !hooks.signal?.aborted) await legacyUpload(voyageId, undecodable, hooks)
    }
    lostChunks = chunkLost === chunk.length ? lostChunks + 1 : 0
  }
  // Reconnaissance des personnes activée : les nouvelles photos sont analysées juste après.
  useFaceScanStore().scanNewSoon(files.length)
}
