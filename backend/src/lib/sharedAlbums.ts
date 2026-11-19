// Albums partagés (cf. V2_SPEC.md, « Albums partagés ») : le créateur (voyages.user_id) invite
// jusqu'à MAX_ALBUM_MEMBERS membres (voyage_members), qui ajoutent leurs propres photos — stockées
// chez eux (photos.user_id = l'auteur, donc dans SON quota) — et écrivent leurs propres notes par
// jour (voyage_member_notes).
//  - Visibilité : public ou abonnés seulement (jamais privé). « Abonnés » = abonnés du créateur ET
//    des membres ; les membres (et les invités en attente) voient toujours l'album.
//  - Droits : chacun gère ses photos et sa note ; le créateur peut en plus retirer celles des
//    autres, gère les infos, la couverture, l'ordre, les membres, et seul lui supprime l'album.
//  - Album supprimé → photos de tous supprimées, membres notifiés ; membre qui quitte / est retiré
//    → ses photos et ses notes sont supprimées.
import pool from '../db.js'
import { pushNotificationInBackground } from './push.js'
import type { AuthRequest } from '../middleware/auth.js'
import { canView, currentUserId, type OwnedRow } from './ownership.js'
import { deleteR2Object } from './storage.js'
import { ORIGINAL_KEY_SQL } from './photoOriginal.js'
import { SOURCE_KEYS_SQL, sourceKeysOf } from './photoSource.js'
import { getPlanLimits } from './plans.js'
import { retireChallengePhotos } from './challengePhotos.js'
import { canSeePhoto, photoViewerContext } from './photoVisibility.js'

export const MAX_ALBUM_MEMBERS = 10
// Même limite de photos pour tous les albums, partagés ou non. Pas de limite de taille par album :
// seul le quota de stockage de chaque utilisateur compte (USER_STORAGE_QUOTA_MB, lib/storage.ts).
export const MAX_PHOTOS_PER_ALBUM = 300

export interface AlbumRow extends OwnedRow {
  id: number
  folder: string
  is_shared?: boolean
}

// Photos et vidéos par album : selon l'offre du créateur de l'album (lib/plans.ts : 300 / 600).
export const albumPhotoLimit = async (album: { user_id: number | null }) => (await getPlanLimits(album.user_id)).photosPerAlbum

export type MembershipStatus = 'pending' | 'accepted'

// Album avec des membres ou des invitations en attente : jamais privé.
export async function hasMembersOrInvites(voyageId: number): Promise<boolean> {
  const { rows } = await pool.query('SELECT 1 FROM voyage_members WHERE voyage_id = $1 LIMIT 1', [voyageId])
  return rows.length > 0
}

export async function getMembership(voyageId: number, userId: number | null): Promise<MembershipStatus | null> {
  if (userId === null) return null
  const { rows } = await pool.query<{ status: MembershipStatus }>(
    'SELECT status FROM voyage_members WHERE voyage_id = $1 AND user_id = $2',
    [voyageId, userId]
  )
  return rows[0]?.status ?? null
}

// Créateur ou membre ayant accepté : peut ajouter ses photos et sa note (pas de bypass admin).
export async function isContributor(album: AlbumRow, req: AuthRequest): Promise<boolean> {
  const userId = currentUserId(req)
  if (userId === null) return false
  if (album.user_id === userId) return true
  return (await getMembership(album.id, userId)) === 'accepted'
}

// Lecture d'un album (et de son contenu : photos, likes, commentaires) : règle classique, plus,
// pour un album partagé, les membres / invités et les abonnés de n'importe quel membre.
export async function canViewAlbum(album: AlbumRow, req: AuthRequest): Promise<boolean> {
  if (await canView(album, req)) return true
  const userId = currentUserId(req)
  if (userId === null) return false
  // Membre ou invité en attente (l'album n'est "partagé" qu'au premier membre qui accepte, mais
  // l'invité doit pouvoir l'ouvrir pour répondre).
  if (await getMembership(album.id, userId)) return true
  if (!album.is_shared || album.visibility !== 'followers') return false
  const { rows } = await pool.query(
    `SELECT 1 FROM follows f
       JOIN voyage_members m ON m.user_id = f.followed_id AND m.voyage_id = $2 AND m.status = 'accepted'
      WHERE f.follower_id = $1 LIMIT 1`,
    [userId, album.id]
  )
  return rows.length > 0
}

// Album par id, ou photo (par id en base) : son album ET la photo elle-même (visibilité photo par
// photo, cf. lib/photoVisibility.ts) — pour les likes, commentaires et téléchargements.
export async function canViewAlbumContent(targetType: 'voyage' | 'photo', targetId: number, req: AuthRequest): Promise<boolean> {
  const { rows } = await pool.query<AlbumRow & { photo_visibility?: string; photo_user_id?: number | null }>(
    targetType === 'voyage'
      ? 'SELECT id, folder, user_id, visibility, is_shared FROM voyages WHERE id = $1'
      : `SELECT v.id, v.folder, v.user_id, v.visibility, v.is_shared,
                p.visibility AS photo_visibility, p.user_id AS photo_user_id
           FROM photos p JOIN voyages v ON v.folder = p.voyage_folder WHERE p.id = $1`,
    [targetId]
  )
  const album = rows[0]
  if (!album || !(await canViewAlbum(album, req))) return false
  if (targetType === 'voyage') return true
  const ctx = await photoViewerContext(req, album)
  return canSeePhoto({ visibility: album.photo_visibility ?? 'private', user_id: album.photo_user_id ?? null }, ctx)
}

// Membres d'un album (créateur exclu), pour notifier.
export async function memberIds(voyageId: number, status: MembershipStatus | 'any' = 'accepted'): Promise<number[]> {
  const { rows } = await pool.query<{ user_id: number }>(
    `SELECT user_id FROM voyage_members WHERE voyage_id = $1 ${status === 'any' ? '' : 'AND status = $2'}`,
    status === 'any' ? [voyageId] : [voyageId, status]
  )
  return rows.map((r) => r.user_id)
}

// Notification sans contrainte d'auteur (writeNotification ignore l'auteur = destinataire), avec un
// texte figé (`meta`, ex : titre d'un album supprimé, nombre de photos ajoutées).
export async function notify(args: {
  recipientId: number
  actorId: number | null
  type: string
  targetType?: string
  targetId?: number
  meta?: Record<string, unknown>
}): Promise<void> {
  if (args.actorId !== null && args.actorId === args.recipientId) return
  try {
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO notifications (recipient_id, actor_id, type, target_type, target_id, meta)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [args.recipientId, args.actorId, args.type, args.targetType ?? null, args.targetId ?? null, args.meta ? JSON.stringify(args.meta) : null]
    )
    pushNotificationInBackground(rows[0]?.id)
  } catch (error) {
    console.error('[SharedAlbums] ⚠️ Notification impossible:', error)
  }
}

// Photos d'un membre dans un album : supprimées (fichiers R2 compris) quand il quitte l'album ou
// en est retiré. Ses notes du jour aussi.
export async function deleteMemberContent(voyageId: number, folder: string, userId: number): Promise<void> {
  const { rows } = await pool.query<{ id: number; publicId: string | null; original_key: string | null; videoKey: string | null; source_key: string | null; edited_key: string | null; isMain: boolean; url: string }>(
    `SELECT id, "publicId", ${ORIGINAL_KEY_SQL} AS original_key, "videoKey", ${SOURCE_KEYS_SQL}, "isMain", url FROM photos WHERE voyage_folder = $1 AND user_id = $2`,
    [folder, userId]
  )
  if (rows.length) {
    await retireChallengePhotos({ photoIds: rows.map((r) => r.id) })
    await pool.query('DELETE FROM photos WHERE voyage_folder = $1 AND user_id = $2', [folder, userId])
    for (const r of rows) {
      if (r.publicId) await deleteR2Object(r.publicId).catch((e) => console.error('[SharedAlbums] ⚠️ Suppression R2 impossible:', r.publicId, e))
      if (r.videoKey) await deleteR2Object(r.videoKey).catch((e) => console.error('[SharedAlbums] ⚠️ Suppression R2 impossible:', r.videoKey, e))
      if (r.original_key) await deleteR2Object(r.original_key).catch((e) => console.error('[SharedAlbums] ⚠️ Suppression R2 impossible:', r.original_key, e))
      for (const key of sourceKeysOf(r)) await deleteR2Object(key).catch((e) => console.error('[SharedAlbums] ⚠️ Suppression R2 impossible:', key, e))
    }
    // Couverture partie avec ses photos : la première photo restante la remplace.
    const { rows: albumRows } = await pool.query<{ picture: string }>('SELECT picture FROM voyages WHERE id = $1', [voyageId])
    if (rows.some((r) => r.isMain || r.url === albumRows[0]?.picture)) {
      const { rows: remaining } = await pool.query<{ id: number; url: string }>(
        'SELECT id, url FROM photos WHERE voyage_folder = $1 ORDER BY "displayOrder" ASC, id ASC LIMIT 1',
        [folder]
      )
      await pool.query('UPDATE photos SET "isMain" = (id = $1) WHERE voyage_folder = $2', [remaining[0]?.id ?? 0, folder])
      await pool.query('UPDATE voyages SET picture = $1 WHERE id = $2', [remaining[0]?.url ?? '', voyageId])
    }
  }
  await pool.query('DELETE FROM voyage_member_notes WHERE voyage_id = $1 AND user_id = $2', [voyageId, userId])
}

// Un album n'est "partagé" qu'à partir du moment où au moins un invité a accepté, et tant qu'il
// reste au moins un membre (une invitation en attente ne suffit pas).
// Album devenu partagé : toutes ses photos passent en public (visibles par tous ceux qui voient
// l'album, cf. lib/photoVisibility.ts) — prévenu au moment d'inviter.
export async function refreshSharedFlag(voyageId: number): Promise<void> {
  const { rows } = await pool.query<{ folder: string; is_shared: boolean }>(
    "UPDATE voyages SET is_shared = EXISTS (SELECT 1 FROM voyage_members WHERE voyage_id = $1 AND status = 'accepted') WHERE id = $1 RETURNING folder, is_shared",
    [voyageId]
  )
  if (rows[0]?.is_shared) {
    await pool.query("UPDATE photos SET visibility = 'public' WHERE voyage_folder = $1 AND visibility <> 'public'", [
      rows[0].folder
    ])
  }
}
