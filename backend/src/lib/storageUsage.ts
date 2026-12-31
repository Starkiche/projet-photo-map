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
  user_id?: number | null
  publicId: string | null
  videoKey: string | null
  originalPhoto: string | null
  source_key: string | null
  edited_key: string | null
}

// Tous les fichiers d'une photo : version affichée, vidéo, original de retouche, fichier
// d'origine et version retouchée pleine résolution.
const photoKeys = (row: PhotoKeysRow): Set<string> =>
  new Set([row.publicId, row.videoKey, originalKeyOf(row.originalPhoto), row.source_key, row.edited_key].filter((key): key is string => !!key))

export function photoStoredBytes(row: PhotoKeysRow, sizes: Map<string, number>): number {
  let total = 0
  for (const key of photoKeys(row)) total += sizes.get(key) ?? 0
  return total
}

// Fichiers d'une adresse : tout ce qui est rangé sous photos/adresses/<id>/ (cf. routes/addresses.ts),
// sauf les miniatures (`thumb-…`, lib/addressThumbs.ts), comme pour les photos d'albums.
const addressIdOf = (key: string): number | null => {
  const match = /^photos\/adresses\/(\d+)\/(?!thumb-)/.exec(key)
  return match ? Number(match[1]) : null
}

export function addressStoredBytes(sizes: Map<string, number>): Map<number, number> {
  const byAddress = new Map<number, number>()
  for (const [key, size] of sizes) {
    const id = addressIdOf(key)
    if (id !== null) byAddress.set(id, (byAddress.get(id) ?? 0) + size)
  }
  return byAddress
}

// Répartition de tout le bucket (page admin « Ressources & limites ») : chaque fichier est compté une
// seule fois, soit chez un utilisateur (ce qui entre dans son quota), soit dans une catégorie « chez
// aucun utilisateur ». La somme des deux est donc toujours le total réel.
export type UnassignedCategory = 'thumbs' | 'challenges' | 'places' | 'orphans' | 'profiles' | 'trips' | 'site' | 'other'

export interface StorageBreakdown {
  measuredAt: string
  totalBytes: number
  fileCount: number
  userBytes: Map<number, number>
  unassigned: { category: UnassignedCategory; bytes: number; files: number }[]
}

// Fichier compté chez aucun utilisateur. `orphans` : fichier d'album ou d'adresse qui n'est rattaché à
// aucune photo ni adresse en base. `other` : emplacement inconnu, à ranger ici s'il apparaît.
export function unassignedCategory(key: string): UnassignedCategory {
  if (/^photos\/voyages\/.*\/(cover|grid|row)-[^/]*$/.test(key) || /^photos\/adresses\/.*\/thumb-[^/]*$/.test(key)) return 'thumbs'
  if (/^photos\/(voyages|adresses)\//.test(key)) return 'orphans'
  if (key.startsWith('photos/challenges/')) return 'challenges'
  if (key.startsWith('photos/lieux/')) return 'places'
  if (/^photos\/(avatars|covers|bio-photos|albums-covers)\//.test(key)) return 'profiles'
  if (/^trip-(tickets|places|stays)\//.test(key)) return 'trips'
  if (/^photos\/(background|tutorials|help)\//.test(key)) return 'site'
  return 'other'
}

export function buildStorageBreakdown(
  sizes: Map<string, number>,
  photos: PhotoKeysRow[],
  addresses: { id: number; user_id: number | null }[]
): StorageBreakdown {
  const ownerByKey = new Map<string, number>()
  for (const photo of photos) if (photo.user_id != null) for (const key of photoKeys(photo)) ownerByKey.set(key, photo.user_id)
  const ownerByAddress = new Map(addresses.map((a) => [a.id, a.user_id]))

  const userBytes = new Map<number, number>()
  const unassigned = new Map<UnassignedCategory, { bytes: number; files: number }>()
  let totalBytes = 0
  for (const [key, size] of sizes) {
    totalBytes += size
    const addressId = addressIdOf(key)
    const owner = ownerByKey.get(key) ?? (addressId !== null ? ownerByAddress.get(addressId) : null)
    if (owner != null) {
      userBytes.set(owner, (userBytes.get(owner) ?? 0) + size)
      continue
    }
    const category = unassignedCategory(key)
    const entry = unassigned.get(category) ?? { bytes: 0, files: 0 }
    unassigned.set(category, { bytes: entry.bytes + size, files: entry.files + 1 })
  }
  return {
    measuredAt: new Date().toISOString(),
    totalBytes,
    fileCount: sizes.size,
    userBytes,
    unassigned: [...unassigned].map(([category, entry]) => ({ category, ...entry })).sort((a, b) => b.bytes - a.bytes)
  }
}

let lastBreakdown: StorageBreakdown | null = null

// Dernière répartition mesurée ; mesurée maintenant s'il n'y en a pas encore (serveur tout juste
// démarré). null si R2 est injoignable.
export async function getStorageBreakdown(): Promise<StorageBreakdown | null> {
  if (!lastBreakdown) await refreshStoredBytes()
  return lastBreakdown
}

async function refresh(): Promise<void> {
  // Lignes lues avant le bucket : un fichier envoyé entre les deux est déjà listé, jamais l'inverse.
  const photos = await pool.query<PhotoKeysRow>(
    'SELECT id, user_id, "publicId", "videoKey", "originalPhoto", source_key, edited_key FROM photos'
  )
  const addresses = await pool.query<{ id: number; user_id: number | null }>('SELECT id, user_id FROM addresses')
  const sizes = await listR2ObjectSizes('')
  lastBreakdown = buildStorageBreakdown(sizes, photos.rows, addresses.rows)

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
