import type { Sharp } from 'sharp'
import sharp from 'sharp'
import { getR2Object } from './storage.js'
import { SHARP_INPUT } from './sharpInput.js'

// Base commune des miniatures de photos (albums : lib/gridThumbs.ts, adresses : lib/addressThumbs.ts).
// Tout passe par une même file, une miniature à la fois (petite instance). Deux priorités : les
// photos affichées à l'écran passent avant le rattrapage du reste.

type Job = () => Promise<void>
const priorityQueue = new Map<string, Job>()
const backgroundQueue = new Map<string, Job>()
let running = false

// `id` : une miniature déjà en file n'y est pas ajoutée deux fois. Ne bloque jamais la réponse.
export function enqueueThumb(id: string, job: Job, priority = false): void {
  if (priority) {
    backgroundQueue.delete(id)
    priorityQueue.set(id, job)
  } else if (!priorityQueue.has(id)) {
    backgroundQueue.set(id, job)
  }
  if (!running) void drain()
}

async function drain(): Promise<void> {
  running = true
  try {
    while (priorityQueue.size || backgroundQueue.size) {
      const queue = priorityQueue.size ? priorityQueue : backgroundQueue
      const [id, job] = queue.entries().next().value as [string, Job]
      queue.delete(id)
      await job().catch((err) => console.error('[Thumbs] ⚠️ Miniature non générée :', id, err))
    }
  } finally {
    running = false
  }
}

// Clé R2 d'une image servie par notre bucket public (sinon null : image externe, pas de miniature).
export const r2KeyOf = (url: string): string | null => {
  const publicUrl = process.env.R2_PUBLIC_URL
  return publicUrl && url.startsWith(`${publicUrl}/`) ? decodeURIComponent(url.slice(publicUrl.length + 1)) : null
}

const isMissingFile = (err: unknown): boolean => err instanceof Error && err.name === 'NoSuchKey'

// Miniature d'une photo de notre bucket, ou null si elle est impossible à créer (fichier absent ou
// illisible) : à noter comme traitée. Toute autre erreur (R2 injoignable…) est passagère : elle est
// relancée, rien n'est noté et la miniature sera redemandée au prochain affichage.
export async function renderThumb(source: string, resize: (image: Sharp) => Sharp): Promise<Buffer | null> {
  const key = r2KeyOf(source)
  if (!key) return null
  const original = await getR2Object(key).catch((err) => {
    if (!isMissingFile(err)) throw err
    console.error('[Thumbs] ⚠️ Fichier absent :', source)
    return null
  })
  if (!original) return null
  return resize(sharp(original, SHARP_INPUT).rotate())
    .toBuffer()
    .catch((err) => {
      console.error('[Thumbs] ⚠️ Photo illisible :', source, err)
      return null
    })
}
