import fs from 'fs'
import path from 'path'
import pool from '../db.js'
import { deleteR2Folder, deleteR2Object, deleteR2ObjectByUrl } from './storage.js'
import { retireChallengePhotos } from './challengePhotos.js'

const dataRoot = path.resolve(process.cwd())

// Un compte n'a le droit d'être supprimé (par lui-même ou par un admin) que s'il reste au moins
// un autre administrateur ensuite — sinon plus personne ne peut accéder à la page admin.
export async function isLastAdmin(userId: number): Promise<boolean> {
  const { rows: target } = await pool.query<{ is_admin: boolean }>('SELECT is_admin FROM users WHERE id = $1', [userId])
  if (!target[0]?.is_admin) return false
  const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*) FROM users WHERE is_admin = TRUE')
  return Number(rows[0]?.count ?? 0) <= 1
}

// Suppression complète d'un compte (RG confirmée avec l'utilisateur : suppression en cascade,
// pas d'anonymisation) : tout ce que l'utilisateur possède (albums/photos/adresses/lieux, fichiers
// R2/GitHub compris) et toute trace de ses interactions (likes/commentaires/abonnements/notifs)
// disparaissent. La transaction ne couvre que les lignes en base ; le nettoyage du stockage
// externe (R2/GitHub/dossiers locaux) est fait juste après, en best-effort, comme le fait déjà
// `deleteVoyage` pour un album seul — une erreur de nettoyage externe est logguée mais ne doit
// pas laisser le compte à moitié supprimé en base.
export async function deleteUserAccount(userId: number): Promise<void> {
  const client = await pool.connect()
  let voyageFolders: string[] = []
  let photoKeys: string[] = []
  let addressIds: number[] = []
  let lieuIds: number[] = []
  let profileImageUrls: (string | null)[] = []

  try {
    await client.query('BEGIN')

    const { rows: voyageRows } = await client.query<{ folder: string }>('SELECT folder FROM voyages WHERE user_id = $1', [userId])
    voyageFolders = voyageRows.map((r) => r.folder)

    if (voyageFolders.length > 0) {
      const { rows: photoRows } = await client.query<{ publicId: string | null }>(
        'SELECT "publicId" FROM photos WHERE voyage_folder = ANY($1::text[])',
        [voyageFolders]
      )
      photoKeys = photoRows.map((r) => r.publicId).filter((k): k is string => !!k)
    }

    const { rows: addressRows } = await client.query<{ id: number }>('SELECT id FROM addresses WHERE user_id = $1', [userId])
    addressIds = addressRows.map((r) => r.id)

    const { rows: lieuRows } = await client.query<{ id: number }>('SELECT id FROM lieux WHERE user_id = $1', [userId])
    lieuIds = lieuRows.map((r) => r.id)

    const { rows: userRows } = await client.query<{
      avatar_url: string | null
      cover_url: string | null
      bio_photo_url: string | null
      albums_cover_url: string | null
    }>('SELECT avatar_url, cover_url, bio_photo_url, albums_cover_url FROM users WHERE id = $1', [userId])
    const u = userRows[0]
    profileImageUrls = u ? [u.avatar_url, u.cover_url, u.bio_photo_url, u.albums_cover_url] : []

    await client.query('DELETE FROM comments WHERE user_id = $1', [userId])
    await client.query('DELETE FROM likes WHERE user_id = $1', [userId])
    await client.query('DELETE FROM notifications WHERE recipient_id = $1 OR actor_id = $1', [userId])
    await client.query('DELETE FROM follows WHERE follower_id = $1 OR followed_id = $1', [userId])
    await client.query('DELETE FROM follow_requests WHERE follower_id = $1 OR followed_id = $1', [userId])
    await client.query('DELETE FROM invites WHERE created_by = $1 OR used_by = $1', [userId])
    if (voyageFolders.length > 0) {
      await client.query('DELETE FROM photos WHERE voyage_folder = ANY($1::text[])', [voyageFolders])
    }
    await client.query('DELETE FROM voyages WHERE user_id = $1', [userId])
    await client.query('DELETE FROM addresses WHERE user_id = $1', [userId])
    await client.query('DELETE FROM lieux WHERE user_id = $1', [userId])
    await client.query('DELETE FROM users WHERE id = $1', [userId])

    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }

  // Droit à l'effacement : ses photos du Défi (copies comprises) disparaissent tout de suite, même
  // celles du défi du jour.
  await retireChallengePhotos({ ownerId: userId }, { immediate: true })

  for (const key of photoKeys) {
    await deleteR2Object(key).catch((e) => console.error('[AccountDeletion] ⚠️ Échec suppression photo R2:', key, e))
  }
  for (const url of profileImageUrls) {
    await deleteR2ObjectByUrl(url).catch((e) => console.error('[AccountDeletion] ⚠️ Échec suppression image de profil R2:', url, e))
  }
  for (const id of addressIds) {
    await deleteR2Folder(`adresses/${id}`).catch((e) => console.error('[AccountDeletion] ⚠️ Échec suppression dossier adresse R2:', id, e))
  }
  for (const id of lieuIds) {
    await deleteR2Folder(`lieux/${id}`).catch((e) => console.error('[AccountDeletion] ⚠️ Échec suppression dossier lieu R2:', id, e))
  }
  for (const folder of voyageFolders) {
    const folderPath = path.join(dataRoot, `data/voyages/${folder}`)
    if (fs.existsSync(folderPath)) {
      try {
        fs.rmSync(folderPath, { recursive: true, force: true })
      } catch (e) {
        console.error('[AccountDeletion] ⚠️ Échec suppression dossier local:', folderPath, e)
      }
    }
  }
}
