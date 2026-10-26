import type { Response } from 'express'
import pool from '../db.js'
import { canViewAlbumContent } from '../lib/sharedAlbums.js'
import type { AuthRequest } from '../middleware/auth.js'
import { canView, currentUserId, getInteractionSettings, getTargetOwnership, isLikeableTargetType, type LikeableTargetType } from '../lib/ownership.js'
import { writeNotification } from '../lib/notifications.js'

async function assertCanViewTarget(
  targetType: unknown,
  targetId: unknown,
  req: AuthRequest
): Promise<
  | { ok: true; targetType: LikeableTargetType; targetId: number; ownerId: number | null }
  | { ok: false; status: number; error: string }
> {
  const id = Number(targetId)
  if (!isLikeableTargetType(targetType) || !Number.isFinite(id)) {
    return { ok: false, status: 400, error: 'target_type/target_id invalides' }
  }
  const target = await getTargetOwnership(targetType, id)
  // Contenu d'un album partagé : visible aussi des membres et de leurs abonnés.
  // Photo : son album ET la photo elle-même (visibilité photo par photo) — jamais la seule ligne
  // de la photo, dont la visibilité ne dit rien de celle de l'album.
  const visible =
    !!target &&
    (targetType === 'photo'
      ? await canViewAlbumContent('photo', id, req)
      : (await canView(target, req)) || (targetType === 'voyage' && (await canViewAlbumContent('voyage', id, req))))
  if (!target || !visible) {
    return { ok: false, status: 404, error: 'Contenu introuvable' }
  }
  return { ok: true, targetType, targetId: id, ownerId: target.user_id }
}

export const likesRoutes = {
  create: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const check = await assertCanViewTarget(req.body.target_type, req.body.target_id, req)
    if (!check.ok) {
      res.status(check.status).json({ error: check.error })
      return
    }
    // Likes désactivés par le propriétaire de l'album (retirer son like reste possible).
    if ((await getInteractionSettings(check.targetType, check.targetId)).likesDisabled) {
      res.status(403).json({ error: 'Les likes sont désactivés sur cet album', reason: 'likes_disabled' })
      return
    }
    await pool.query(
      `INSERT INTO likes (user_id, target_type, target_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [userId, check.targetType, check.targetId]
    )
    if (check.ownerId !== null) {
      await writeNotification({
        recipientId: check.ownerId, actorId: userId, type: 'like',
        targetType: check.targetType, targetId: check.targetId
      })
    }
    const { rows } = await pool.query<{ count: string }>(
      'SELECT COUNT(*) FROM likes WHERE target_type = $1 AND target_id = $2',
      [check.targetType, check.targetId]
    )
    res.status(201).json({ liked: true, count: Number(rows[0]?.count ?? 0) })
  },

  remove: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const check = await assertCanViewTarget(req.query.target_type, req.query.target_id, req)
    if (!check.ok) {
      res.status(check.status).json({ error: check.error })
      return
    }
    await pool.query(
      'DELETE FROM likes WHERE user_id = $1 AND target_type = $2 AND target_id = $3',
      [userId, check.targetType, check.targetId]
    )
    const { rows } = await pool.query<{ count: string }>(
      'SELECT COUNT(*) FROM likes WHERE target_type = $1 AND target_id = $2',
      [check.targetType, check.targetId]
    )
    res.json({ liked: false, count: Number(rows[0]?.count ?? 0) })
  },

  summary: async (req: AuthRequest, res: Response): Promise<void> => {
    const check = await assertCanViewTarget(req.query.target_type, req.query.target_id, req)
    if (!check.ok) {
      res.status(check.status).json({ error: check.error })
      return
    }
    const userId = currentUserId(req)
    const { rows } = await pool.query<{ count: string }>(
      'SELECT COUNT(*) FROM likes WHERE target_type = $1 AND target_id = $2',
      [check.targetType, check.targetId]
    )
    let liked = false
    if (userId !== null) {
      const { rows: mine } = await pool.query(
        'SELECT 1 FROM likes WHERE user_id = $1 AND target_type = $2 AND target_id = $3',
        [userId, check.targetType, check.targetId]
      )
      liked = mine.length > 0
    }
    res.json({ count: Number(rows[0]?.count ?? 0), liked })
  },

  // Réglages d'interaction d'un contenu (likes / commentaires désactivés par le propriétaire de
  // l'album), lus par LikeButton.vue / CommentThread.vue pour se masquer.
  interactionSettings: async (req: AuthRequest, res: Response): Promise<void> => {
    const check = await assertCanViewTarget(req.query.target_type, req.query.target_id, req)
    if (!check.ok) {
      res.status(check.status).json({ error: check.error })
      return
    }
    res.json(await getInteractionSettings(check.targetType, check.targetId))
  },

  // Liste des personnes ayant liké — même contrôle de visibilité que `summary`, pour ne pas
  // exposer la liste sur du contenu qu'on ne pourrait pas voir soi-même.
  listLikers: async (req: AuthRequest, res: Response): Promise<void> => {
    const check = await assertCanViewTarget(req.query.target_type, req.query.target_id, req)
    if (!check.ok) {
      res.status(check.status).json({ error: check.error })
      return
    }
    const { rows } = await pool.query<{ username: string; display_name: string | null; avatar_url: string | null }>(
      `SELECT u.username, u.display_name, u.avatar_url FROM likes l
       JOIN users u ON u.id = l.user_id
       WHERE l.target_type = $1 AND l.target_id = $2
       ORDER BY l.created_at DESC`,
      [check.targetType, check.targetId]
    )
    res.json(rows.map((r) => ({ username: r.username, displayName: r.display_name ?? undefined, avatarUrl: r.avatar_url ?? undefined })))
  },

  // Résume les likes pour une liste de cibles en une requête (grilles/galeries),
  // pour éviter un appel par photo. La visibilité n'est pas revérifiée ici : les ids
  // fournis proviennent toujours d'une liste déjà filtrée côté serveur (visibilityScope).
  summaryBatch: async (req: AuthRequest, res: Response): Promise<void> => {
    const { target_type, target_ids } = req.body as { target_type?: unknown; target_ids?: unknown }
    if (!isLikeableTargetType(target_type) || !Array.isArray(target_ids) || target_ids.length === 0) {
      res.status(400).json({ error: 'target_type/target_ids invalides' })
      return
    }
    const ids = target_ids.map(Number).filter((n) => Number.isFinite(n))
    if (ids.length === 0) {
      res.json([])
      return
    }
    const userId = currentUserId(req)
    const { rows: countRows } = await pool.query<{ target_id: number; count: string }>(
      'SELECT target_id, COUNT(*) FROM likes WHERE target_type = $1 AND target_id = ANY($2) GROUP BY target_id',
      [target_type, ids]
    )
    let likedIds = new Set<number>()
    if (userId !== null) {
      const { rows: mine } = await pool.query<{ target_id: number }>(
        'SELECT target_id FROM likes WHERE user_id = $1 AND target_type = $2 AND target_id = ANY($3)',
        [userId, target_type, ids]
      )
      likedIds = new Set(mine.map((r) => r.target_id))
    }
    const countMap = new Map(countRows.map((r) => [r.target_id, Number(r.count)]))
    res.json(ids.map((id) => ({ target_id: id, count: countMap.get(id) ?? 0, liked: likedIds.has(id) })))
  }
}
