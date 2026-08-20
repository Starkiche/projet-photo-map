import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { canView, currentUserId, getTargetOwnership, isLikeableTargetType } from '../lib/ownership.js'

async function assertCanViewTarget(
  targetType: unknown,
  targetId: unknown,
  req: AuthRequest
): Promise<{ ok: true; targetType: 'voyage' | 'photo'; targetId: number } | { ok: false; status: number; error: string }> {
  const id = Number(targetId)
  if (!isLikeableTargetType(targetType) || !Number.isFinite(id)) {
    return { ok: false, status: 400, error: 'target_type/target_id invalides' }
  }
  const target = await getTargetOwnership(targetType, id)
  if (!target || !(await canView(target, req))) {
    return { ok: false, status: 404, error: 'Contenu introuvable' }
  }
  return { ok: true, targetType, targetId: id }
}

export const likesRoutes = {
  create: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const check = await assertCanViewTarget(req.body.target_type, req.body.target_id, req)
    if (!check.ok) {
      res.status(check.status).json({ error: check.error })
      return
    }
    await pool.query(
      `INSERT INTO likes (user_id, target_type, target_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [userId, check.targetType, check.targetId]
    )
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
