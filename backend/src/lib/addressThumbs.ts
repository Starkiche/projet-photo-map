import type { Sharp } from 'sharp'
import pool from '../db.js'
import { IMMUTABLE_CACHE } from './cacheControl.js'
import { deleteR2Object, deleteR2ObjectByUrl, putR2Object } from './storage.js'
import { enqueueThumb, r2KeyOf, renderThumb } from './thumbs.js'

// Miniatures des photos d'adresses (principale et supplémentaires) : 640 px de large, proportions
// gardées, pour les listes, les cartes et la fiche. `addresses.pic_thumbs` associe à l'url de chaque
// photo celle de sa miniature (null = impossible à créer, la page garde la photo).
// Fichier rangé à côté de la photo, au nom déduit du sien (`thumb-<nom>.webp`) : supprimé avec elle,
// et avec le dossier de l'adresse. Pas compté dans le stockage du compte (lib/storageUsage.ts).

const THUMB_WIDTH = 640
const resize = (image: Sharp) => image.resize(THUMB_WIDTH, undefined, { withoutEnlargement: true }).webp({ quality: 76 })

export interface AddressPicsRow {
  id: number
  mainPicSrc: string
  additionalPicsSrc: string
  pic_thumbs?: Record<string, string | null> | null
}

const picsOf = (row: AddressPicsRow): string[] => [row.mainPicSrc, ...(JSON.parse(row.additionalPicsSrc) as string[])].filter(Boolean)

const thumbKeyOf = (url: string): string | null => {
  const key = r2KeyOf(url)
  const match = key && /^(photos\/adresses\/\d+\/)([^/]+)\.\w+$/.exec(key)
  return match ? `${match[1]}thumb-${match[2]}.webp` : null
}

// Photos de l'adresse encore sans miniature.
export const missingAddressThumbs = (row: AddressPicsRow): string[] =>
  picsOf(row).filter((url) => thumbKeyOf(url) !== null && row.pic_thumbs?.[url] === undefined)

// Miniatures prêtes, pour la réponse de l'API (undefined si aucune).
export function readyAddressThumbs(row: AddressPicsRow): Record<string, string> | undefined {
  const ready = picsOf(row).flatMap((url) => {
    const thumb = row.pic_thumbs?.[url]
    return thumb ? [[url, thumb] as const] : []
  })
  return ready.length ? Object.fromEntries(ready) : undefined
}

export function queueAddressThumbs(rows: AddressPicsRow[]): void {
  for (const row of rows) {
    for (const url of missingAddressThumbs(row)) enqueueThumb(`address:${url}`, () => generateAddressThumb(row.id, url))
  }
}

export async function generateAddressThumb(addressId: number, source: string): Promise<void> {
  const key = thumbKeyOf(source)
  if (!key) return
  const resized = await renderThumb(source, resize)
  if (resized) await putR2Object(key, resized, 'image/webp', IMMUTABLE_CACHE)
  // Seulement si l'adresse a toujours cette photo.
  const { rowCount } = await pool.query(
    `UPDATE addresses SET pic_thumbs = pic_thumbs || jsonb_build_object($1::text, $2::text)
      WHERE id = $3 AND ("mainPicSrc" = $1 OR "additionalPicsSrc"::jsonb ? $1)`,
    [source, resized ? `${process.env.R2_PUBLIC_URL}/${key}` : null, addressId]
  )
  if (!rowCount && resized) await deleteR2Object(key).catch(() => undefined)
}

// Photo retirée d'une adresse : son fichier et sa miniature.
export async function deleteAddressPic(url: string): Promise<void> {
  await deleteR2ObjectByUrl(url)
  const key = thumbKeyOf(url)
  if (key) await deleteR2Object(key)
}
