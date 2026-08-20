import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'

export interface OwnedRow {
  user_id: number | null
  visibility: string
}

export function currentUserId(req: AuthRequest): number | null {
  return req.userId ? Number(req.userId) : null
}

const VALID_VISIBILITIES = new Set(['public', 'private', 'friends'])

export function normalizeVisibility(value: unknown): 'public' | 'private' | 'friends' {
  return typeof value === 'string' && VALID_VISIBILITIES.has(value) ? (value as 'public' | 'private' | 'friends') : 'public'
}

export async function areFriends(userIdA: number, userIdB: number): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM friendships
     WHERE status = 'accepted'
       AND ((requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1))
     LIMIT 1`,
    [userIdA, userIdB]
  )
  return rows.length > 0
}

export interface FriendshipRow {
  id: number
  requester_id: number
  addressee_id: number
  status: string
}

export async function getFriendshipBetween(userIdA: number, userIdB: number): Promise<FriendshipRow | undefined> {
  const { rows } = await pool.query<FriendshipRow>(
    `SELECT id, requester_id, addressee_id, status FROM friendships
     WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)`,
    [userIdA, userIdB]
  )
  return rows[0]
}

// Le contenu public est visible par tous ; le contenu "friends" par le propriétaire et ses amis ;
// le reste seulement par son propriétaire ou un admin.
export async function canView(row: OwnedRow, req: AuthRequest): Promise<boolean> {
  if (row.visibility === 'public') return true
  if (req.isAdmin) return true
  const userId = currentUserId(req)
  if (userId === null) return false
  if (row.user_id === userId) return true
  if (row.visibility === 'friends' && row.user_id !== null) {
    return areFriends(userId, row.user_id)
  }
  return false
}

export function canMutate(row: { user_id: number | null }, req: AuthRequest): boolean {
  if (req.isAdmin) return true
  const userId = currentUserId(req)
  return userId !== null && row.user_id === userId
}

export async function resolveUserIdByUsername(username: string): Promise<number | null> {
  const { rows } = await pool.query<{ id: number }>('SELECT id FROM users WHERE username = $1', [username])
  return rows[0]?.id ?? null
}

export type LikeableTargetType = 'voyage' | 'photo'

export function isLikeableTargetType(value: unknown): value is LikeableTargetType {
  return value === 'voyage' || value === 'photo'
}

// Résout le propriétaire/visibilité d'une cible likable/commentable (voyage ou photo),
// pour réutiliser canView() et empêcher de liker/commenter un contenu qu'on ne peut pas voir.
export async function getTargetOwnership(targetType: LikeableTargetType, targetId: number): Promise<OwnedRow | null> {
  const table = targetType === 'voyage' ? 'voyages' : 'photos'
  const { rows } = await pool.query<OwnedRow>(`SELECT user_id, visibility FROM ${table} WHERE id = $1`, [targetId])
  return rows[0] ?? null
}

// Construit la clause WHERE de visibilité, éventuellement restreinte au contenu
// d'un utilisateur précis (page de profil) plutôt qu'à tout le contenu public.
// Le palier "friends" n'est résolu que dans le cas d'un profil ciblé (targetUserId) :
// sans cible précise (pas utilisé par le frontend actuel, qui scope toujours par profil),
// on ne filtre que public/privé pour rester simple.
export async function visibilityScope(req: AuthRequest, targetUserId: number | null): Promise<{ where: string; params: unknown[] }> {
  const viewerId = currentUserId(req)

  if (targetUserId !== null) {
    const showAll = Boolean(req.isAdmin) || viewerId === targetUserId
    if (showAll) {
      return { where: 'user_id = $1', params: [targetUserId] }
    }
    const friends = viewerId !== null && (await areFriends(viewerId, targetUserId))
    return friends
      ? { where: "user_id = $1 AND visibility IN ('public', 'friends')", params: [targetUserId] }
      : { where: "user_id = $1 AND visibility = 'public'", params: [targetUserId] }
  }

  return { where: "visibility = 'public' OR user_id = $1", params: [viewerId] }
}
