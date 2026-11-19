import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import {
  framePhotoId,
  framePhotoIds,
  hasPremiumObjects,
  isAlbumId,
  keepItems,
  sanitizeLibraryLayout,
  withoutPremiumObjects,
  type LibraryLayout
} from '../lib/libraryLayout.js'
import { currentUserId, resolveUserIdByUsername } from '../lib/ownership.js'
import { PROFILE_PHOTOS_FROM, profilePhotoScope } from '../lib/photoVisibility.js'
import { getUserPlan, premiumUserIds } from '../lib/plans.js'

// Routes du rangement de la bibliothèque d'albums (format et règles : lib/libraryLayout.ts).
export { sanitizeLibraryLayout }

// Albums que le visiteur peut voir (publics, les siens, réservés aux abonnés s'il suit le propriétaire).
async function visibleAlbumIds(layout: LibraryLayout, viewerId: number | null): Promise<Set<number>> {
  const ids = layout.shelves.flatMap((shelf) => shelf.items.filter(isAlbumId))
  if (!ids.length) return new Set()
  const { rows } = await pool.query<{ id: number }>(
    `SELECT v.id FROM voyages v
      WHERE v.id = ANY($1::int[])
        AND (v.visibility = 'public'
          OR v.user_id = $2
          OR (v.visibility = 'followers' AND EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $2 AND f.followed_id = v.user_id)))`,
    [ids, viewerId ?? 0]
  )
  return new Set(rows.map((r) => r.id))
}

// Adresse des photos encadrées que le visiteur peut voir (mêmes règles que les photos du profil).
async function framePhotoUrls(layout: LibraryLayout, ownerId: number, viewerId: number | null): Promise<Record<number, string>> {
  const ids = framePhotoIds(layout)
  if (!ids.length) return {}
  const scope = profilePhotoScope(ownerId, viewerId)
  const { rows } = await pool.query<{ id: number; url: string }>(
    `SELECT p.id, COALESCE(NULLIF(p.url, ''), p."full") AS url FROM ${PROFILE_PHOTOS_FROM}
      WHERE ${scope.where} AND p.type = 'image' AND p.id = ANY($${scope.params.length + 1}::int[])`,
    [...scope.params, ids]
  )
  return Object.fromEntries(rows.map((r) => [r.id, r.url]))
}

// Vue visiteur : sans les albums qu'il ne peut pas voir, sans les cadres dont il ne peut pas voir la
// photo, sans les étages devenus vides. Les objets gagnés restent : ils sont publics, comme les
// badges du profil.
async function viewForVisitor(
  layout: LibraryLayout,
  ownerId: number,
  viewerId: number | null
): Promise<{ layout: LibraryLayout; photos: Record<number, string> }> {
  const visible = await visibleAlbumIds(layout, viewerId)
  const kept = keepItems(layout, (item) => !isAlbumId(item) || visible.has(item), true)
  const photos = await framePhotoUrls(kept, ownerId, viewerId)
  return { layout: keepItems(kept, (item) => framePhotoId(item) === null || framePhotoId(item)! in photos, true), photos }
}

export const libraryRoutes = {
  // Réponse : { layout, photos (id → adresse, pour les cadres), ownerIsPremium }. Propriétaire qui
  // n'est plus premium : pas de déco, pour personne (en attendant que la fin du premium la supprime).
  get: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const ownerId = await resolveUserIdByUsername(String(req.params.username ?? ''))
      if (!ownerId) {
        res.status(404).json({ error: 'Utilisateur introuvable' })
        return
      }
      const { rows } = await pool.query<{ library_layout: unknown }>('SELECT library_layout FROM users WHERE id = $1', [ownerId])
      const saved = rows[0]?.library_layout ? sanitizeLibraryLayout(rows[0].library_layout) : null
      const ownerIsPremium = (await premiumUserIds([ownerId])).has(ownerId)
      if (!saved) {
        res.json({ layout: null, photos: {}, ownerIsPremium })
        return
      }
      const layout = ownerIsPremium ? saved : withoutPremiumObjects(saved)
      const viewerId = currentUserId(req)
      if (viewerId === ownerId) {
        res.json({ layout, photos: await framePhotoUrls(layout, ownerId, viewerId), ownerIsPremium })
        return
      }
      res.json({ ...(await viewForVisitor(layout, ownerId, viewerId)), ownerIsPremium })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      res.status(500).json({ error: `Failed to load library layout: ${errorMessage}` })
    }
  },

  // `layout: null` revient au rangement par défaut. Déco réservée au premium (retirée sinon) ; un
  // cadre doit contenir une de ses propres photos.
  save: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    const raw = (req.body as { layout?: unknown })?.layout
    let layout = raw === null ? null : sanitizeLibraryLayout(raw)
    if (raw !== null && !layout) {
      res.status(400).json({ error: 'Rangement invalide' })
      return
    }
    try {
      if (layout && userId !== null && hasPremiumObjects(layout)) {
        if (!(await getUserPlan(userId)).isPremium) {
          layout = withoutPremiumObjects(layout)
        } else {
          const frameIds = framePhotoIds(layout)
          const own = frameIds.length
            ? new Set(
                (await pool.query<{ id: number }>('SELECT id FROM photos WHERE user_id = $1 AND id = ANY($2::int[])', [userId, frameIds])).rows.map(
                  (r) => r.id
                )
              )
            : new Set<number>()
          layout = keepItems(layout, (item) => framePhotoId(item) === null || own.has(framePhotoId(item)!), false)
        }
      }
      await pool.query('UPDATE users SET library_layout = $2 WHERE id = $1', [userId, layout ? JSON.stringify(layout) : null])
      const photos = layout && userId !== null ? await framePhotoUrls(layout, userId, userId) : {}
      res.json({ layout, photos })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      res.status(500).json({ error: `Failed to save library layout: ${errorMessage}` })
    }
  }
}
