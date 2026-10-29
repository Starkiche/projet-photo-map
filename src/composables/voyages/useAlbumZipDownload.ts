import type { AlbumOriginalFile, AlbumOriginals } from '@/services/voyageService'
import { saveFile } from '@/services/photosService'
import { downloadZip } from 'client-zip'
import { ref } from 'vue'

// Téléchargement des originaux d'un album en ZIP, construit dans le navigateur : le serveur ne donne
// que la liste des fichiers et leurs liens directs (GET /api/voyages/:folder/originals), chaque
// original est récupéré directement depuis le stockage R2 et ajouté au ZIP (client-zip, sans
// compression : des photos ne se compressent quasiment plus). Rien ne passe par le serveur.
// - Chrome / Edge sur ordinateur (showSaveFilePicker) : le ZIP s'écrit au fil de l'eau sur le disque,
//   sans limite de taille.
// - Ailleurs (Safari, Firefox, mobiles) : construit en mémoire, découpé en parties d'au plus
//   PART_MAX_BYTES pour ne pas faire planter l'onglet.
// L'écran reste allumé pendant le téléchargement (Wake Lock, si disponible), et quitter la page
// demande confirmation. Prérequis : règle CORS sur le bucket R2 (lecture depuis le site).
export const PART_MAX_BYTES = 300 * 1024 * 1024
// Version retouchée (taille inconnue à l'avance) : estimation pour le découpage en parties.
const UNKNOWN_SIZE_BYTES = 8 * 1024 * 1024

type SaveFilePicker = (options: {
  suggestedName: string
  types: { description: string; accept: Record<string, string[]> }[]
}) => Promise<{ createWritable: () => Promise<WritableStream<Uint8Array>> }>

const savePicker = (): SaveFilePicker | null =>
  (window as unknown as { showSaveFilePicker?: SaveFilePicker }).showSaveFilePicker ?? null

// Écriture directe sur le disque possible (Chrome / Edge ordinateur) : un seul ZIP, quelle que soit la taille.
export const canStreamZipToDisk = () => !!savePicker()

const fileSize = (file: AlbumOriginalFile) => file.size ?? UNKNOWN_SIZE_BYTES

// Parties d'au plus PART_MAX_BYTES (une photo plus lourde que la limite forme sa propre partie).
export const splitIntoParts = (files: AlbumOriginalFile[]): AlbumOriginalFile[][] => {
  const parts: AlbumOriginalFile[][] = []
  let current: AlbumOriginalFile[] = []
  let currentBytes = 0
  for (const file of files) {
    if (current.length && currentBytes + fileSize(file) > PART_MAX_BYTES) {
      parts.push(current)
      current = []
      currentBytes = 0
    }
    current.push(file)
    currentBytes += fileSize(file)
  }
  if (current.length) parts.push(current)
  return parts
}

// Noms dans le ZIP : numérotés dans l'ordre de l'album (garde l'ordre, évite les doublons).
export const zipEntryNames = (files: AlbumOriginalFile[]): string[] => {
  const pad = String(files.length).length
  return files.map((file, index) => `${String(index + 1).padStart(pad, '0')} - ${file.name}`)
}

const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, '_').trim().slice(0, 100) || 'album'

export const useAlbumZipDownload = () => {
  const running = ref(false)
  // Avancement : octets reçus / total estimé, photo en cours, partie en cours (mode en mémoire).
  const receivedBytes = ref(0)
  const totalBytes = ref(0)
  const currentFile = ref(0)
  const currentPart = ref(0)
  const partCount = ref(0)
  let controller: AbortController | null = null

  const preventLeaving = (event: BeforeUnloadEvent) => {
    event.preventDefault()
  }

  // Originaux récupérés un par un depuis R2, comptés au passage pour la barre de progression.
  async function* entries(files: AlbumOriginalFile[], names: string[], signal: AbortSignal) {
    for (const [index, file] of files.entries()) {
      currentFile.value++
      const response = await fetch(file.url, { signal })
      if (!response.ok || !response.body) throw new Error(`Photo « ${file.name} » introuvable (erreur ${response.status})`)
      const counted = response.body.pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform(chunk, ctrl) {
            receivedBytes.value += chunk.byteLength
            ctrl.enqueue(chunk)
          }
        })
      )
      yield { name: names[index]!, input: counted, lastModified: new Date() }
    }
  }

  // Lance le téléchargement : à appeler directement depuis le clic (la fenêtre d'enregistrement de
  // Chrome / Edge exige un geste de l'utilisateur). « cancelled » : enregistrement annulé ou
  // téléchargement interrompu.
  const download = async (album: AlbumOriginals): Promise<'done' | 'cancelled'> => {
    if (running.value || !album.files.length) return 'cancelled'
    const baseName = safeFileName(album.title)
    const names = zipEntryNames(album.files)
    const picker = savePicker()
    let writable: WritableStream<Uint8Array> | null = null
    if (picker) {
      try {
        const handle = await picker({
          suggestedName: `${baseName}.zip`,
          types: [{ description: 'Archive ZIP', accept: { 'application/zip': ['.zip'] } }]
        })
        writable = await handle.createWritable()
      } catch {
        return 'cancelled'
      }
    }

    running.value = true
    receivedBytes.value = 0
    currentFile.value = 0
    totalBytes.value = album.files.reduce((sum, file) => sum + fileSize(file), 0)
    controller = new AbortController()
    const signal = controller.signal
    window.addEventListener('beforeunload', preventLeaving)
    const wakeLock = await (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } })
      .wakeLock?.request('screen')
      .catch(() => null)
    try {
      if (writable) {
        partCount.value = 1
        currentPart.value = 1
        await downloadZip(entries(album.files, names, signal)).body!.pipeTo(writable, { signal })
      } else {
        const parts = splitIntoParts(album.files)
        partCount.value = parts.length
        let offset = 0
        for (const [index, part] of parts.entries()) {
          currentPart.value = index + 1
          const blob = await downloadZip(entries(part, names.slice(offset, offset + part.length), signal)).blob()
          offset += part.length
          const name = parts.length > 1 ? `${baseName} (partie ${index + 1} sur ${parts.length}).zip` : `${baseName}.zip`
          saveFile(new File([blob], name, { type: 'application/zip' }))
        }
      }
      return 'done'
    } catch (error) {
      if (signal.aborted) return 'cancelled'
      throw error
    } finally {
      running.value = false
      controller = null
      window.removeEventListener('beforeunload', preventLeaving)
      await wakeLock?.release().catch(() => undefined)
    }
  }

  const cancel = () => controller?.abort()

  return { download, cancel, running, receivedBytes, totalBytes, currentFile, currentPart, partCount }
}
