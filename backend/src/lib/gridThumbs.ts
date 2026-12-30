import { randomUUID } from 'crypto'
import type { Sharp } from 'sharp'
import pool from '../db.js'
import { IMMUTABLE_CACHE } from './cacheControl.js'
import { deleteR2Object, putR2Object } from './storage.js'
import { enqueueThumb, renderThumb } from './thumbs.js'

// Miniatures des photos : la version affichée fait 1400 px (200 à 400 Ko), bien trop lourde pour une
// case de grille. Deux formats :
//  - « grid » : carrée 400 px, pour les cases carrées (« Toutes mes photos », album sur téléphone, fil) ;
//  - « row »  : 640 px de haut, proportions gardées, pour la grille justifiée d'un album sur PC
//    (rangées de 240 à 340 px, nettes aussi sur un écran haute densité).
// Générées en arrière-plan, une à la fois (lib/thumbs.ts) : après un ajout ou une retouche
// (scheduleAlbumThumbs), sinon quand une page demande ses photos. `<format>_thumb_src` = l'url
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
  for (const job of jobs) enqueueThumb(`${job.kind}:${job.photo.id}`, () => generateThumb(job), priority)
}

export const queueGridThumbs = (rows: GridThumbRow[], priority = false): void =>
  enqueue(rows.filter(needsGridThumb).map(gridJob), priority)
export const queueRowThumbs = (rows: RowThumbRow[], priority = false): void =>
  enqueue(rows.filter(needsRowThumb).map(rowJob), priority)

// Après un ajout, une copie ou une retouche : miniatures de l'album créées d'avance, pour que sa première
// ouverture soit déjà légère. Quelques secondes après le dernier lot d'un envoi, pour ne pas
// s'ajouter au redimensionnement des photos reçues (petite instance).
const ALBUM_DELAY_MS = 5000
const pendingAlbums = new Map<string, NodeJS.Timeout>()

export function scheduleAlbumThumbs(folder: string): void {
  clearTimeout(pendingAlbums.get(folder))
  const timer = setTimeout(() => {
    pendingAlbums.delete(folder)
    queueAlbumThumbs(folder).catch((err) => console.error('[PhotoThumbs] ⚠️ Miniatures non préparées :', folder, err))
  }, ALBUM_DELAY_MS)
  timer.unref()
  pendingAlbums.set(folder, timer)
}

export async function queueAlbumThumbs(folder: string): Promise<void> {
  const { rows } = await pool.query<GridThumbRow & RowThumbRow>(
    `SELECT id, voyage_folder, url, grid_thumb_key, grid_thumb_src, row_thumb_key, row_thumb_src
       FROM photos WHERE voyage_folder = $1 AND url <> ''`,
    [folder]
  )
  queueGridThumbs(rows)
  queueRowThumbs(rows)
}

async function generateThumb({ kind, photo, oldKey }: ThumbJob): Promise<void> {
  const source = photo.url
  const resized = await renderThumb(source, RESIZE[kind])
  const thumbKey = resized && `photos/voyages/${photo.voyage_folder}/${kind}-${randomUUID()}.webp`
  if (resized && thumbKey) await putR2Object(thumbKey, resized, 'image/webp', IMMUTABLE_CACHE)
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
