import { randomUUID } from 'crypto'
import sharp from 'sharp'
import pool from '../db.js'
import { IMMUTABLE_CACHE } from './cacheControl.js'
import { deleteR2Object, getR2Object, putR2Object } from './storage.js'
import { SHARP_INPUT } from './sharpInput.js'

// Miniatures carrées de la page « Toutes mes photos » (grille façon galerie de téléphone) : la
// version affichée d'une photo fait 1400 px (200 à 400 Ko), 10 à 20 fois trop lourde pour une case
// de grille. Même principe que lib/coverThumbs.ts : générées à la demande, en arrière-plan et une à
// la fois (petite instance), quand la grille demande ses photos. `grid_thumb_src` = l'url dont la
// miniature a été tirée : une retouche (nouvelle url) la rend périmée, elle est alors refaite. En
// attendant, la grille affiche la version 1400 px. Clé R2 dans `grid_thumb_key`, supprimée avec les
// autres fichiers de la photo (sourceKeysOf, lib/photoSource.ts).

const THUMB_SIZE = 400

export interface GridThumbRow {
  id: number
  voyage_folder: string
  url: string
  grid_thumb_key?: string | null
  grid_thumb_src?: string | null
}

// Deux files : les photos affichées à l'écran passent avant le rattrapage du reste de la photothèque.
const priorityQueue = new Map<number, GridThumbRow>()
const backgroundQueue = new Map<number, GridThumbRow>()
let running = false

// Clé R2 d'une image servie par notre bucket public (sinon null : image externe, pas de miniature).
const r2KeyOf = (url: string): string | null => {
  const publicUrl = process.env.R2_PUBLIC_URL
  return publicUrl && url.startsWith(`${publicUrl}/`) ? decodeURIComponent(url.slice(publicUrl.length + 1)) : null
}

export const needsGridThumb = (row: GridThumbRow): boolean => !!row.url && row.grid_thumb_src !== row.url

// Url de la miniature à jour, sinon null (la grille se rabat sur `url`).
export const gridThumbUrlOf = (row: GridThumbRow): string | null =>
  row.grid_thumb_key && row.grid_thumb_src === row.url ? `${process.env.R2_PUBLIC_URL}/${row.grid_thumb_key}` : null

// Met en file les miniatures à (re)générer ; ne bloque jamais la réponse.
export function queueGridThumbs(rows: GridThumbRow[], priority = false): void {
  for (const row of rows) {
    if (!needsGridThumb(row)) continue
    if (priority) {
      backgroundQueue.delete(row.id)
      priorityQueue.set(row.id, row)
    } else if (!priorityQueue.has(row.id)) {
      backgroundQueue.set(row.id, row)
    }
  }
  if (!running) void drain()
}

async function drain(): Promise<void> {
  running = true
  try {
    while (priorityQueue.size || backgroundQueue.size) {
      const queue = priorityQueue.size ? priorityQueue : backgroundQueue
      const [id, row] = queue.entries().next().value as [number, GridThumbRow]
      queue.delete(id)
      await generateGridThumb(row).catch((err) => console.error('[GridThumbs] ⚠️ Miniature non générée :', row.id, err))
    }
  } finally {
    running = false
  }
}

export async function generateGridThumb(row: GridThumbRow): Promise<void> {
  const source = row.url
  const key = r2KeyOf(source)
  let thumbKey: string | null = null
  if (key) {
    try {
      const resized = await sharp(await getR2Object(key), SHARP_INPUT)
        .rotate()
        .resize(THUMB_SIZE, THUMB_SIZE, { fit: 'cover', withoutEnlargement: true })
        .webp({ quality: 72 })
        .toBuffer()
      thumbKey = `photos/voyages/${row.voyage_folder}/grid-${randomUUID()}.webp`
      await putR2Object(thumbKey, resized, 'image/webp', IMMUTABLE_CACHE)
    } catch (err) {
      // Illisible (fichier absent…) : noté comme traité, la grille garde la version affichée.
      console.error('[GridThumbs] ⚠️ Photo illisible :', source, err)
      thumbKey = null
    }
  }
  // Seulement si la photo n'a pas changé (ni disparu) entre-temps ; l'ancienne miniature est supprimée.
  const { rowCount } = await pool.query('UPDATE photos SET grid_thumb_key = $1, grid_thumb_src = $2 WHERE id = $3 AND url = $2', [
    thumbKey,
    source,
    row.id
  ])
  if (!rowCount) {
    if (thumbKey) await deleteR2Object(thumbKey).catch(() => undefined)
    return
  }
  if (row.grid_thumb_key && row.grid_thumb_key !== thumbKey) await deleteR2Object(row.grid_thumb_key).catch(() => undefined)
}
