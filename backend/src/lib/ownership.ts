import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'

export interface OwnedRow {
  user_id: number | null
  visibility: string
}

export function currentUserId(req: AuthRequest): number | null {
  return req.userId ? Number(req.userId) : null
}

// 'friends' reste accepté en lecture pour ne pas casser les photos/adresses/lieux existants qui
// l'utilisent encore (système d'amis retiré — ce palier n'est plus jamais atteignable pour eux,
// il retombe silencieusement sur "propriétaire uniquement" dans canView/visibilityScope
// ci-dessous). 'followers' est le nouveau palier "visible par mes abonnés", pour les albums.
const VALID_VISIBILITIES = new Set(['public', 'private', 'friends', 'followers'])

export function normalizeVisibility(value: unknown): 'public' | 'private' | 'friends' | 'followers' {
  return typeof value === 'string' && VALID_VISIBILITIES.has(value)
    ? (value as 'public' | 'private' | 'friends' | 'followers')
    : 'public'
}

export async function isFollowing(followerId: number, followedId: number): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM follows WHERE follower_id = $1 AND followed_id = $2 LIMIT 1`,
    [followerId, followedId]
  )
  return rows.length > 0
}

// Le contenu public est visible par tous ; le contenu "followers" par le propriétaire et ses
// abonnés ; le reste (dont "friends", devenu orphelin) seulement par son propriétaire. Volontairement
// pas de bypass admin ici : consulter un profil (liste d'albums, détail...) reste une navigation
// normale, pas une action de modération — un admin qui parcourt un profil doit voir exactement ce
// qu'un visiteur normal verrait. La modération (suppression de contenu, etc.) passe par canMutate()
// ci-dessous, qui garde son bypass admin, ou par les routes /api/admin/* dédiées.
export async function canView(row: OwnedRow, req: AuthRequest): Promise<boolean> {
  if (row.visibility === 'public') return true
  const userId = currentUserId(req)
  if (userId === null) return false
  if (row.user_id === userId) return true
  if (row.visibility === 'followers' && row.user_id !== null) {
    return isFollowing(userId, row.user_id)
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
// Le palier "followers" n'est résolu que dans le cas d'un profil ciblé (targetUserId) :
// sans cible précise (pas utilisé par le frontend actuel, qui scope toujours par profil),
// on ne filtre que public/privé pour rester simple.
export async function visibilityScope(req: AuthRequest, targetUserId: number | null): Promise<{ where: string; params: unknown[] }> {
  const viewerId = currentUserId(req)

  if (targetUserId !== null) {
    // Même choix que canView() ci-dessus : pas de bypass admin, la navigation normale sur un
    // profil doit respecter les mêmes règles de visibilité pour tout le monde.
    const showAll = viewerId === targetUserId
    if (showAll) {
      return { where: 'user_id = $1', params: [targetUserId] }
    }
    const follower = viewerId !== null && (await isFollowing(viewerId, targetUserId))
    return follower
      ? { where: "user_id = $1 AND visibility IN ('public', 'followers')", params: [targetUserId] }
      : { where: "user_id = $1 AND visibility = 'public'", params: [targetUserId] }
  }

  return { where: "visibility = 'public' OR user_id = $1", params: [viewerId] }
}
