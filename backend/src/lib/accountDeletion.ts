import { forgetSession } from '../middleware/auth.js'
import fs from 'fs'
import path from 'path'
import pool from '../db.js'
import { deleteR2Folder, deleteR2Object, deleteR2ObjectByUrl } from './storage.js'
import { retireChallengePhotos } from './challengePhotos.js'
import { notify } from './sharedAlbums.js'
import { ORIGINAL_KEY_SQL } from './photoOriginal.js'
import { SOURCE_KEYS_SQL, sourceKeysOf } from './photoSource.js'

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
  // Plus de compte : ses jetons deviennent invalides dès maintenant (cache de session vidé).
  forgetSession(userId)
  const client = await pool.connect()
  let voyageFolders: string[] = []
  let photoKeys: string[] = []
  let addressIds: number[] = []
  let lieuIds: number[] = []
  let profileImageUrls: (string | null)[] = []
  let foreignFolders: string[] = []
  let sharedAlbumMembers: { title: string; member_id: number }[] = []

  try {
    await client.query('BEGIN')

    const { rows: voyageRows } = await client.query<{ folder: string; cover_thumb: string | null }>('SELECT folder, cover_thumb FROM voyages WHERE user_id = $1', [userId])
    voyageFolders = voyageRows.map((r) => r.folder)
    // Miniatures des couvertures (lib/coverThumbs.ts) : supprimées avec les albums.
    profileImageUrls.push(...voyageRows.map((r) => r.cover_thumb).filter((u): u is string => !!u))

    if (voyageFolders.length > 0) {
      const { rows: photoRows } = await client.query<{ publicId: string | null; original_key: string | null; videoKey: string | null; source_key: string | null; edited_key: string | null }>(
        `SELECT "publicId", ${ORIGINAL_KEY_SQL} AS original_key, "videoKey", ${SOURCE_KEYS_SQL} FROM photos WHERE voyage_folder = ANY($1::text[])`,
        [voyageFolders]
      )
      photoKeys = photoRows.flatMap((r) => [r.publicId, r.original_key, r.videoKey, ...sourceKeysOf(r)]).filter((k): k is string => !!k)
    }

    // Ses photos dans les albums partagés des autres, et les membres de ses propres albums partagés
    // (prévenus après coup).
    const { rows: foreignPhotoRows } = await client.query<{ publicId: string | null; original_key: string | null; videoKey: string | null; source_key: string | null; edited_key: string | null; voyage_folder: string }>(
      `SELECT "publicId", ${ORIGINAL_KEY_SQL} AS original_key, "videoKey", ${SOURCE_KEYS_SQL}, voyage_folder FROM photos WHERE user_id = $1 AND NOT (voyage_folder = ANY($2::text[]))`,
      [userId, voyageFolders]
    )
    photoKeys.push(...foreignPhotoRows.flatMap((r) => [r.publicId, r.original_key, r.videoKey, ...sourceKeysOf(r)]).filter((k): k is string => !!k))
    foreignFolders = [...new Set(foreignPhotoRows.map((r) => r.voyage_folder))]
    const { rows: sharedRows } = await client.query<{ title: string; member_id: number }>(
      `SELECT v.title, m.user_id AS member_id FROM voyages v JOIN voyage_members m ON m.voyage_id = v.id
        WHERE v.user_id = $1 AND m.status = 'accepted'`,
      [userId]
    )
    sharedAlbumMembers = sharedRows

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
    // Visages et personnes reconnus sur ses photos (données biométriques).
    await client.query('DELETE FROM photo_faces WHERE user_id = $1', [userId])
    await client.query('DELETE FROM face_people WHERE user_id = $1', [userId])
    if (voyageFolders.length > 0) {
      await client.query('DELETE FROM photos WHERE voyage_folder = ANY($1::text[])', [voyageFolders])
    }
    await client.query('DELETE FROM photos WHERE user_id = $1', [userId])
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

  // Albums partagés des autres : couverture remplacée si c'était une de ses photos.
  if (foreignFolders.length) {
    await pool.query(
      `UPDATE voyages v SET picture = COALESCE((SELECT p.url FROM photos p WHERE p.voyage_folder = v.folder
                                                ORDER BY p."displayOrder" ASC, p.id ASC LIMIT 1), '')
        WHERE v.folder = ANY($1::text[])
          AND NOT EXISTS (SELECT 1 FROM photos p WHERE p.voyage_folder = v.folder AND p.url = v.picture)`,
      [foreignFolders]
    ).catch((e) => console.error('[AccountDeletion] ⚠️ Couverture des albums partagés:', e))
  }
  for (const { title, member_id } of sharedAlbumMembers) {
    await notify({ recipientId: member_id, actorId: null, type: 'shared_album_deleted', meta: { title } })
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
