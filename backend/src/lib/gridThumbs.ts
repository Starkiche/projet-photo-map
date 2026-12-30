import { randomUUID } from 'crypto'
import sharp, { type Sharp } from 'sharp'
import pool from '../db.js'
import { IMMUTABLE_CACHE } from './cacheControl.js'
import { deleteR2Object, getR2Object, putR2Object } from './storage.js'
import { SHARP_INPUT } from './sharpInput.js'

// Miniatures des photos : la version affichée fait 1400 px (200 à 400 Ko), bien trop lourde pour une
// case de grille. Deux formats :
//  - « grid » : carrée 400 px, pour les cases carrées (« Toutes mes photos », album sur téléphone, fil) ;
//  - « row »  : 640 px de haut, proportions gardées, pour la grille justifiée d'un album sur PC
//    (rangées de 240 à 340 px, nettes aussi sur un écran haute densité).
// Même principe que lib/coverThumbs.ts : générées à la demande, en arrière-plan et une à la fois, tous
// formats confondus (petite instance), quand une page demande ses photos. `<format>_thumb_src` = l'url
// dont la miniature a été tirée : une retouche (nouvelle url) la rend périmée, elle est alors refaite.
// En attendant, la page affiche la version 1400 px. Clé R2 dans `<format>_thumb_key`, supprimée avec
// les autres fichiers de la photo (sourceKeysOf, lib/photoSource.ts).

const GRID_SIZE = 400
const ROW_HEIGHT = 640

interface PhotoRef {
  id: number
  voyage_folder: string
  url: string
}

export interface GridThumbRow extends PhotoRef {
  grid_thumb_key?: string | null
  grid_thumb_src?: string | null
}

export interface RowThumbRow extends PhotoRef {
  row_thumb_key?: string | null
  row_thumb_src?: string | null
}

type ThumbKind = 'grid' | 'row'
interface ThumbJob {
  kind: ThumbKind
  photo: PhotoRef
  // Miniature actuelle (périmée), supprimée une fois la nouvelle en place.
  oldKey: string | null
}

const RESIZE: Record<ThumbKind, (image: Sharp) => Sharp> = {
  grid: (image) => image.resize(GRID_SIZE, GRID_SIZE, { fit: 'cover', withoutEnlargement: true }).webp({ quality: 72 }),
  row: (image) => image.resize(undefined, ROW_HEIGHT, { withoutEnlargement: true }).webp({ quality: 76 })
}

// Deux files : les photos affichées à l'écran passent avant le rattrapage du reste de la photothèque.
const priorityQueue = new Map<string, ThumbJob>()
const backgroundQueue = new Map<string, ThumbJob>()
let running = false

// Clé R2 d'une image servie par notre bucket public (sinon null : image externe, pas de miniature).
const r2KeyOf = (url: string): string | null => {
  const publicUrl = process.env.R2_PUBLIC_URL
  return publicUrl && url.startsWith(`${publicUrl}/`) ? decodeURIComponent(url.slice(publicUrl.length + 1)) : null
}

export const needsGridThumb = (row: GridThumbRow): boolean => !!row.url && row.grid_thumb_src !== row.url
export const needsRowThumb = (row: RowThumbRow): boolean => !!row.url && row.row_thumb_src !== row.url

const publicUrlOf = (key: string) => `${process.env.R2_PUBLIC_URL}/${key}`

// Url de la miniature à jour, sinon null (la page se rabat sur `url`).
export const gridThumbUrlOf = (row: GridThumbRow): string | null =>
  row.grid_thumb_key && row.grid_thumb_src === row.url ? publicUrlOf(row.grid_thumb_key) : null
export const rowThumbUrlOf = (row: RowThumbRow): string | null =>
  row.row_thumb_key && row.row_thumb_src === row.url ? publicUrlOf(row.row_thumb_key) : null

const gridJob = (row: GridThumbRow): ThumbJob => ({ kind: 'grid', photo: row, oldKey: row.grid_thumb_key ?? null })
const rowJob = (row: RowThumbRow): ThumbJob => ({ kind: 'row', photo: row, oldKey: row.row_thumb_key ?? null })

// Met en file les miniatures à (re)générer ; ne bloque jamais la réponse.
function enqueue(jobs: ThumbJob[], priority: boolean): void {
  for (const job of jobs) {
    const id = `${job.kind}:${job.photo.id}`
    if (priority) {
      backgroundQueue.delete(id)
      priorityQueue.set(id, job)
    } else if (!priorityQueue.has(id)) {
      backgroundQueue.set(id, job)
    }
  }
  if (!running) void drain()
}

export const queueGridThumbs = (rows: GridThumbRow[], priority = false): void =>
  enqueue(rows.filter(needsGridThumb).map(gridJob), priority)
export const queueRowThumbs = (rows: RowThumbRow[], priority = false): void =>
  enqueue(rows.filter(needsRowThumb).map(rowJob), priority)

async function drain(): Promise<void> {
  running = true
  try {
    while (priorityQueue.size || backgroundQueue.size) {
      const queue = priorityQueue.size ? priorityQueue : backgroundQueue
      const [id, job] = queue.entries().next().value as [string, ThumbJob]
      queue.delete(id)
      await generateThumb(job).catch((err) => console.error('[PhotoThumbs] ⚠️ Miniature non générée :', id, err))
    }
  } finally {
    running = false
  }
}

const isMissingFile = (err: unknown): boolean => err instanceof Error && err.name === 'NoSuchKey'

async function generateThumb({ kind, photo, oldKey }: ThumbJob): Promise<void> {
  const source = photo.url
  const key = r2KeyOf(source)
  let thumbKey: string | null = null
  if (key) {
    // Fichier absent : noté comme traité. Autre erreur de lecture ou d'envoi (R2 injoignable…) :
    // passagère, rien n'est noté et la miniature sera redemandée au prochain affichage.
    const original = await getR2Object(key).catch((err) => {
      if (!isMissingFile(err)) throw err
      console.error('[PhotoThumbs] ⚠️ Fichier absent :', source)
      return null
    })
    const resized =
      original &&
      (await RESIZE[kind](sharp(original, SHARP_INPUT).rotate())
        .toBuffer()
        .catch((err) => {
          // Illisible : noté comme traité, la page garde la version affichée.
          console.error('[PhotoThumbs] ⚠️ Photo illisible :', source, err)
          return null
        }))
    if (resized) {
      thumbKey = `photos/voyages/${photo.voyage_folder}/${kind}-${randomUUID()}.webp`
      await putR2Object(thumbKey, resized, 'image/webp', IMMUTABLE_CACHE)
    }
  }
  // Seulement si la photo n'a pas changé (ni disparu) entre-temps ; l'ancienne miniature est supprimée.
  const { rowCount } = await pool.query(
    `UPDATE photos SET ${kind}_thumb_key = $1, ${kind}_thumb_src = $2 WHERE id = $3 AND url = $2`,
    [thumbKey, source, photo.id]
  )
  if (!rowCount) {
    if (thumbKey) await deleteR2Object(thumbKey).catch(() => undefined)
    return
  }
  if (oldKey && oldKey !== thumbKey) await deleteR2Object(oldKey).catch(() => undefined)
}

export const generateGridThumb = (row: GridThumbRow): Promise<void> => generateThumb(gridJob(row))
export const generateRowThumb = (row: RowThumbRow): Promise<void> => generateThumb(rowJob(row))
