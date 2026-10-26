import type { Response } from 'express'
import pool from '../db.js'
import { canViewAlbumContent } from '../lib/sharedAlbums.js'
import type { AuthRequest } from '../middleware/auth.js'
import { canView, currentUserId, getInteractionSettings, getTargetOwnership, isFollowing, isLikeableTargetType, type LikeableTargetType } from '../lib/ownership.js'
import { writeNotification } from '../lib/notifications.js'

const COMMENT_MAX_LENGTH = 500
const COMMENT_MAX_LINES = 6

// Défense en profondeur : la même limite est déjà appliquée côté formulaire (BaseInputTextarea),
// mais rien n'empêche un appel direct à l'API de la contourner.
function validateCommentBody(body: string): string | null {
  if (body.length > COMMENT_MAX_LENGTH) {
    return `Le commentaire ne peut pas dépasser ${COMMENT_MAX_LENGTH} caractères`
  }
  if (body.split('\n').length > COMMENT_MAX_LINES) {
    return `Le commentaire ne peut pas dépasser ${COMMENT_MAX_LINES} lignes`
  }
  return null
}

interface CommentRow {
  id: number
  user_id: number
  username: string
  display_name: string | null
  avatar_url: string | null
  body: string
  created_at: string
  edited_at: string | null
}

function rowToComment(row: CommentRow) {
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name ?? undefined,
    avatarUrl: row.avatar_url ?? undefined,
    body: row.body,
    createdAt: row.created_at,
    editedAt: row.edited_at ?? undefined
  }
}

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

export const commentsRoutes = {
  create: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const body = typeof req.body.body === 'string' ? req.body.body.trim() : ''
    if (!body) {
      res.status(400).json({ error: 'Le commentaire ne peut pas être vide' })
      return
    }
    const bodyError = validateCommentBody(body)
    if (bodyError) {
      res.status(400).json({ error: bodyError })
      return
    }
    const check = await assertCanViewTarget(req.body.target_type, req.body.target_id, req)
    if (!check.ok) {
      res.status(check.status).json({ error: check.error })
      return
    }
    if ((await getInteractionSettings(check.targetType, check.targetId)).commentsDisabled) {
      res.status(403).json({ error: 'Les commentaires sont désactivés sur cet album', reason: 'comments_disabled' })
      return
    }
    // Commenter nécessite de suivre le propriétaire du contenu, quelle que soit sa visibilité
    // (y compris public) — sauf le propriétaire lui-même et un admin. Liker n'a pas cette
    // contrainte (cf. likes.ts) : seule canView() y est vérifiée.
    if (check.ownerId !== null && check.ownerId !== userId && !req.isAdmin) {
      const follows = await isFollowing(userId, check.ownerId)
      if (!follows) {
        res.status(403).json({ error: 'Vous devez suivre cette personne pour commenter son contenu' })
        return
      }
    }
    const { rows } = await pool.query<CommentRow>(
      `INSERT INTO comments (user_id, target_type, target_id, body)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, target_type, target_id, body, created_at, edited_at`,
      [userId, check.targetType, check.targetId, body]
    )
    const { rows: userRows } = await pool.query<{ username: string; display_name: string | null; avatar_url: string | null }>(
      'SELECT username, display_name, avatar_url FROM users WHERE id = $1',
      [userId]
    )
    if (check.ownerId !== null) {
      await writeNotification({
        recipientId: check.ownerId, actorId: userId, type: 'comment',
        targetType: check.targetType, targetId: check.targetId
      })
    }
    res.status(201).json(rowToComment({
      ...rows[0]!,
      username: userRows[0]!.username,
      display_name: userRows[0]!.display_name,
      avatar_url: userRows[0]!.avatar_url
    }))
  },

  update: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const { id } = req.params
    const body = typeof req.body.body === 'string' ? req.body.body.trim() : ''
    if (!body) {
      res.status(400).json({ error: 'Le commentaire ne peut pas être vide' })
      return
    }
    const bodyError = validateCommentBody(body)
    if (bodyError) {
      res.status(400).json({ error: bodyError })
      return
    }
    const { rows } = await pool.query<{ user_id: number; deleted_at: string | null }>(
      'SELECT user_id, deleted_at FROM comments WHERE id = $1',
      [Number(id)]
    )
    if (!rows[0] || rows[0].deleted_at) {
      res.status(404).json({ error: 'Commentaire introuvable' })
      return
    }
    if (rows[0].user_id !== userId && !req.isAdmin) {
      res.status(403).json({ error: 'Non autorisé à modifier ce commentaire' })
      return
    }
    await pool.query('UPDATE comments SET body = $1, edited_at = NOW() WHERE id = $2', [body, Number(id)])
    res.json({ success: true })
  },

  remove: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const { id } = req.params
    const { rows } = await pool.query<{ user_id: number; target_type: LikeableTargetType; target_id: number }>(
      'SELECT user_id, target_type, target_id FROM comments WHERE id = $1 AND deleted_at IS NULL',
      [Number(id)]
    )
    if (!rows[0]) {
      res.status(404).json({ error: 'Commentaire introuvable' })
      return
    }
    const isCommentOwner = rows[0].user_id === userId
    let isTargetOwner = false
    if (!isCommentOwner) {
      const target = await getTargetOwnership(rows[0].target_type, rows[0].target_id)
      isTargetOwner = target?.user_id === userId
    }
    if (!isCommentOwner && !isTargetOwner && !req.isAdmin) {
      res.status(403).json({ error: 'Non autorisé à supprimer ce commentaire' })
      return
    }
    await pool.query('UPDATE comments SET deleted_at = NOW() WHERE id = $1', [Number(id)])
    res.json({ success: true })
  },

  list: async (req: AuthRequest, res: Response): Promise<void> => {
    const check = await assertCanViewTarget(req.query.target_type, req.query.target_id, req)
    if (!check.ok) {
      res.status(check.status).json({ error: check.error })
      return
    }
    // Commentaires désactivés : masqués (conservés en base, ils réapparaissent si on les réactive).
    if ((await getInteractionSettings(check.targetType, check.targetId)).commentsDisabled) {
      res.json([])
      return
    }
    const { rows } = await pool.query<CommentRow>(
      `SELECT c.id, c.user_id, u.username, u.display_name, u.avatar_url, c.body, c.created_at, c.edited_at
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.target_type = $1 AND c.target_id = $2 AND c.deleted_at IS NULL
       ORDER BY c.created_at ASC`,
      [check.targetType, check.targetId]
    )
    res.json(rows.map(rowToComment))
  }
}
