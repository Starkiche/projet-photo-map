import { randomUUID } from 'crypto'
import sharp from 'sharp'
import pool from '../db.js'
import { IMMUTABLE_CACHE } from './cacheControl.js'
import { deleteR2ObjectByUrl, getR2Object, putR2Object } from './storage.js'
import { SHARP_INPUT } from './sharpInput.js'

// Miniatures des couvertures d'albums (cartes de la liste : 360 px de large) : la couverture est la
// photo principale en 1600 px, 5 à 10 fois trop lourde pour une carte. Générées à la demande, en
// arrière-plan et une à la fois (petite instance) : quand la liste des albums est servie, chaque
// couverture sans miniature à jour (`cover_thumb_src` ≠ `picture`) est mise en file. En attendant,
// la carte affiche la couverture d'origine. Rangées dans le dossier R2 de l'album.

const THUMB_WIDTH = 720

interface CoverRow {
  id: number
  folder: string
  picture: string | null
  cover_thumb?: string | null
  cover_thumb_src?: string | null
}

const queue = new Map<number, CoverRow>()
let running = false

// Clé R2 d'une image servie par notre bucket public (sinon null : image externe, pas de miniature).
const r2KeyOf = (url: string): string | null => {
  const publicUrl = process.env.R2_PUBLIC_URL
  return publicUrl && url.startsWith(`${publicUrl}/`) ? decodeURIComponent(url.slice(publicUrl.length + 1)) : null
}

export const needsCoverThumb = (row: CoverRow): boolean => !!row.picture && row.picture !== 'Photo' && row.cover_thumb_src !== row.picture

// Échec déjà noté (couverture traitée, mais sans miniature) : il peut venir d'une panne passagère de R2.
// Retenté une seule fois par démarrage du serveur, pour ne pas s'acharner sur une image illisible.
const retried = new Set<string>()
const shouldRetry = (row: CoverRow): boolean =>
  !!row.picture && !row.cover_thumb && row.cover_thumb_src === row.picture && !retried.has(row.picture) && r2KeyOf(row.picture) !== null

// Met en file les couvertures à (re)générer ; ne bloque jamais la réponse.
export function queueCoverThumbs(rows: CoverRow[]): void {
  for (const row of rows) {
    if (queue.has(row.id)) continue
    if (needsCoverThumb(row)) queue.set(row.id, row)
    else if (shouldRetry(row)) {
      retried.add(row.picture!)
      queue.set(row.id, row)
    }
  }
  if (!running) void drain()
}

async function drain(): Promise<void> {
  running = true
  try {
    while (queue.size) {
      const [id, row] = queue.entries().next().value as [number, CoverRow]
      queue.delete(id)
      await generateCoverThumb(row).catch((err) => console.error('[CoverThumbs] ⚠️ Miniature non générée :', row.folder, err))
    }
  } finally {
    running = false
  }
}

export async function generateCoverThumb(row: CoverRow): Promise<void> {
  const source = row.picture!
  const key = r2KeyOf(source)
  let thumbUrl: string | null = null
  if (key) {
    try {
      const resized = await sharp(await getR2Object(key), SHARP_INPUT)
        .rotate()
        .resize(THUMB_WIDTH, undefined, { withoutEnlargement: true })
        .webp({ quality: 76 })
        .toBuffer()
      const thumbKey = `photos/voyages/${row.folder}/cover-${randomUUID()}.webp`
      await putR2Object(thumbKey, resized, 'image/webp', IMMUTABLE_CACHE)
      thumbUrl = `${process.env.R2_PUBLIC_URL}/${thumbKey}`
    } catch (err) {
      // Illisible (vidéo, fichier absent…) : noté comme traité, la carte garde la couverture d'origine.
      console.error('[CoverThumbs] ⚠️ Couverture illisible :', source, err)
    }
  }
  // Seulement si la couverture n'a pas changé entre-temps ; l'ancienne miniature est supprimée.
  const { rowCount } = await pool.query('UPDATE voyages SET cover_thumb = $1, cover_thumb_src = $2 WHERE id = $3 AND picture = $2', [thumbUrl, source, row.id])
  if (!rowCount) {
    await deleteR2ObjectByUrl(thumbUrl)
    return
  }
  if (row.cover_thumb && row.cover_thumb !== thumbUrl) await deleteR2ObjectByUrl(row.cover_thumb).catch(() => undefined)
}
