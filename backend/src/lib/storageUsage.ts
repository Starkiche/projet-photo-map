// Place réellement occupée sur R2 par chaque photo d'album et chaque adresse (colonnes
// photos.r2_bytes / addresses.r2_bytes), base du stockage utilisé de chaque compte
// (getUserPhotosUsageMb, lib/storage.ts).
//
// Recalculée en listant le bucket (1 opération de classe A par tranche de 1 000 fichiers) : au
// démarrage, toutes les heures, et 2 min après un ajout ou une retouche. Entre deux calculs, une
// photo pas encore mesurée compte pour la taille du fichier envoyé (photos.size) et une adresse
// pour 0.
import pool from '../db.js'
import { originalKeyOf } from './photoOriginal.js'
import { listR2ObjectSizes } from './storage.js'

const REFRESH_DELAY_MS = 2 * 60 * 1000
let pendingRefresh: NodeJS.Timeout | null = null
let running: Promise<void> | null = null

interface PhotoKeysRow {
  id: number
  publicId: string | null
  videoKey: string | null
  originalPhoto: string | null
  source_key: string | null
  edited_key: string | null
}

// Tous les fichiers d'une photo : version affichée, vidéo, original de retouche, fichier
// d'origine et version retouchée pleine résolution.
export function photoStoredBytes(row: PhotoKeysRow, sizes: Map<string, number>): number {
  const keys = new Set([row.publicId, row.videoKey, originalKeyOf(row.originalPhoto), row.source_key, row.edited_key])
  let total = 0
  for (const key of keys) if (key) total += sizes.get(key) ?? 0
  return total
}

// Fichiers d'une adresse : tout ce qui est rangé sous photos/adresses/<id>/ (cf. routes/addresses.ts),
// sauf les miniatures (`thumb-…`, lib/addressThumbs.ts), comme pour les photos d'albums.
export function addressStoredBytes(sizes: Map<string, number>): Map<number, number> {
  const byAddress = new Map<number, number>()
  for (const [key, size] of sizes) {
    const match = /^photos\/adresses\/(\d+)\/(?!thumb-)/.exec(key)
    if (match) byAddress.set(Number(match[1]), (byAddress.get(Number(match[1])) ?? 0) + size)
  }
  return byAddress
}

async function refresh(): Promise<void> {
  // Lignes lues avant le bucket : un fichier envoyé entre les deux est déjà listé, jamais l'inverse.
  const photos = await pool.query<PhotoKeysRow>(
    'SELECT id, "publicId", "videoKey", "originalPhoto", source_key, edited_key FROM photos'
  )
  const addresses = await pool.query<{ id: number }>('SELECT id FROM addresses')
  const sizes = await listR2ObjectSizes('photos/')

  const photoIds = photos.rows.map((r) => r.id)
  const photoBytes = photos.rows.map((r) => photoStoredBytes(r, sizes))
  await pool.query(
    `UPDATE photos p SET r2_bytes = v.bytes
       FROM unnest($1::int[], $2::bigint[]) AS v(id, bytes)
      WHERE p.id = v.id AND p.r2_bytes IS DISTINCT FROM v.bytes`,
    [photoIds, photoBytes]
  )

  const byAddress = addressStoredBytes(sizes)
  const addressIds = addresses.rows.map((r) => r.id)
  await pool.query(
    `UPDATE addresses a SET r2_bytes = v.bytes
       FROM unnest($1::int[], $2::bigint[]) AS v(id, bytes)
      WHERE a.id = v.id AND a.r2_bytes IS DISTINCT FROM v.bytes`,
    [addressIds, addressIds.map((id) => byAddress.get(id) ?? 0)]
  )
  console.log(`[Storage] ✅ Stockage réel recalculé : ${sizes.size} fichiers, ${photoIds.length} photos, ${addressIds.length} adresses`)
}

export function refreshStoredBytes(): Promise<void> {
  running ??= refresh()
    .catch((error) => console.error('[Storage] ⚠️ Calcul du stockage réel impossible:', error))
    .finally(() => {
      running = null
    })
  return running
}

// Après un ajout, une retouche ou une modification d'adresse : un seul calcul pour toute une série.
export function scheduleStoredBytesRefresh(): void {
  if (pendingRefresh) clearTimeout(pendingRefresh)
  pendingRefresh = setTimeout(() => {
    pendingRefresh = null
    void refreshStoredBytes()
  }, REFRESH_DELAY_MS)
  pendingRefresh.unref()
}
