// Contrôle du quota de stockage (10 Go en gratuit, 50 Go en Premium : lib/plans.ts), à appeler avant
// tout ce qui ajoute des fichiers à un compte : photos et vidéos d'albums, copies, retouches, photos
// d'adresses.
import { getPlanLimits } from './plans.js'
import { getUserPhotosUsageMb, r2ObjectSize } from './storage.js'

export interface StorageQuotaError {
  error: string
  reason: 'storage_quota_exceeded'
}

const BYTES_PER_MB = 1024 * 1024

// Place prévue pour une photo d'adresse : elle est réduite à 1 400 px (WebP) avant d'être stockée,
// donc jamais plus de 1 Mo environ, même envoyée en pleine résolution.
const ADDRESS_PIC_MAX_BYTES = BYTES_PER_MB
export const addressPicBytes = (sentBytes = ADDRESS_PIC_MAX_BYTES) => Math.min(sentBytes, ADDRESS_PIC_MAX_BYTES)

// Place d'une photo déjà en base, en octets : mesurée sur R2, sinon taille du fichier envoyé (même
// règle que PHOTO_STORED_MB_SQL, lib/storage.ts).
export const storedPhotoBytes = (row: { r2_bytes?: string | number | null; size: number | string | null }): number =>
  row.r2_bytes != null ? Number(row.r2_bytes) : (Number(row.size) || 0) * BYTES_PER_MB

// `ownerId` : le compte à qui les fichiers appartiendront, pas forcément la personne qui fait la
// requête (un admin qui ajoute des photos chez quelqu'un est plafonné par le quota de ce compte).
export async function checkUserStorageQuota(ownerId: number | null, newFilesBytes: number): Promise<StorageQuotaError | null> {
  const usedMb = await getUserPhotosUsageMb(ownerId)
  const quotaMb = (await getPlanLimits(ownerId)).storageMb
  if (usedMb + newFilesBytes / BYTES_PER_MB <= quotaMb) return null

  const usedGb = (usedMb / 1024).toFixed(2)
  const remainingGb = Math.max(0, quotaMb - usedMb) / 1024
  return {
    error: `Vous avez atteint votre quota de ${Math.round(quotaMb / 1024)} Go de photos (${usedGb} Go déjà utilisés, ${remainingGb.toFixed(2)} Go restants). Supprimez des photos existantes pour libérer de la place.`,
    reason: 'storage_quota_exceeded'
  }
}

// Retouche : seule la place en plus compte. `replacedKeys` : fichiers supprimés par cette retouche
// (version retouchée précédente, ancien aperçu). Une retouche qui n'alourdit pas le compte passe
// toujours, même au-dessus du quota.
export async function checkEditStorageQuota(ownerId: number | null, newBytes: number, replacedKeys: (string | null | undefined)[]): Promise<StorageQuotaError | null> {
  const sizes = await Promise.all(replacedKeys.map((key) => (key ? r2ObjectSize(key) : 0)))
  const addedBytes = newBytes - sizes.reduce<number>((sum, size) => sum + (size ?? 0), 0)
  return addedBytes > 0 ? checkUserStorageQuota(ownerId, addedBytes) : null
}
