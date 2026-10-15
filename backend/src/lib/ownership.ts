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

// Comme canMutate() ci-dessus, mais SANS le bypass admin : réservé aux actions où un admin ne doit
// avoir aucun droit de modération, seulement le propriétaire (ajouter/éditer/réorganiser du
// contenu — un admin garde le droit de supprimer via canMutate, mais pas de créer ou modifier à la
// place d'un autre utilisateur).
export function isOwner(row: { user_id: number | null }, req: AuthRequest): boolean {
  const userId = currentUserId(req)
  return userId !== null && row.user_id === userId
}

export async function resolveUserIdByUsername(username: string): Promise<number | null> {
  const { rows } = await pool.query<{ id: number }>('SELECT id FROM users WHERE username = $1', [username])
  return rows[0]?.id ?? null
}

export type LikeableTargetType = 'voyage' | 'photo' | 'address' | 'list'

export function isLikeableTargetType(value: unknown): value is LikeableTargetType {
  return value === 'voyage' || value === 'photo' || value === 'address' || value === 'list'
}

// Résout le propriétaire/visibilité d'une cible likable/commentable, pour réutiliser canView() et
// empêcher de liker/commenter un contenu qu'on ne peut pas voir. Cas particulier "list" : une liste
// d'adresses communautaire n'a pas de colonne de visibilité (toujours visible par tout le monde,
// par construction — voir address_lists) — 'public' est renvoyé littéralement pour que canView()
// passe trivialement, le seul champ qui compte vraiment ici est user_id (pour les notifications de
// like/commentaire, adressées au créateur de la liste).
export async function getTargetOwnership(targetType: LikeableTargetType, targetId: number): Promise<OwnedRow | null> {
  if (targetType === 'address') {
    const { rows } = await pool.query<OwnedRow>('SELECT user_id, visibility FROM addresses WHERE id = $1', [targetId])
    return rows[0] ?? null
  }
  if (targetType === 'list') {
    const { rows } = await pool.query<OwnedRow>(
      `SELECT user_id, 'public' AS visibility FROM address_lists WHERE id = $1`, [targetId]
    )
    return rows[0] ?? null
  }
  const table = targetType === 'voyage' ? 'voyages' : 'photos'
  const { rows } = await pool.query<OwnedRow>(`SELECT user_id, visibility FROM ${table} WHERE id = $1`, [targetId])
  return rows[0] ?? null
}

export interface InteractionSettings {
  likesDisabled: boolean
  commentsDisabled: boolean
}

// Likes / commentaires désactivés par le propriétaire d'un album : réglage porté par l'album
// (voyages."likesDisabled"/"commentsDisabled") et hérité par toutes ses photos. Adresses et
// listes : toujours actifs.
export async function getInteractionSettings(targetType: LikeableTargetType, targetId: number): Promise<InteractionSettings> {
  if (targetType !== 'voyage' && targetType !== 'photo') return { likesDisabled: false, commentsDisabled: false }
  const { rows } = await pool.query<InteractionSettings>(
    targetType === 'voyage'
      ? 'SELECT "likesDisabled", "commentsDisabled" FROM voyages WHERE id = $1'
      : `SELECT v."likesDisabled", v."commentsDisabled" FROM photos p
         JOIN voyages v ON v.folder = p.voyage_folder WHERE p.id = $1`,
    [targetId]
  )
  return { likesDisabled: rows[0]?.likesDisabled === true, commentsDisabled: rows[0]?.commentsDisabled === true }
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

// Comme visibilityScope() ci-dessus mais pour un flux global mêlant plusieurs propriétaires (fil
// d'actualité Explorer) : en plus du contenu public et du sien propre, inclut le contenu
// "followers" des comptes qu'on suit. Une sous-requête est nécessaire ici (contrairement à
// visibilityScope(), qui cible toujours un seul profil à la fois) car le propriétaire à comparer
// change d'une ligne à l'autre.
export async function feedVisibilityScope(req: AuthRequest, tableAlias: string): Promise<{ where: string; params: unknown[] }> {
  const viewerId = currentUserId(req)
  if (viewerId === null) {
    return { where: `${tableAlias}.visibility = 'public'`, params: [] }
  }
  return {
    where: `(${tableAlias}.visibility = 'public' OR ${tableAlias}.user_id = $1 OR (${tableAlias}.visibility = 'followers' AND ${tableAlias}.user_id IN (SELECT followed_id FROM follows WHERE follower_id = $1)))`,
    params: [viewerId]
  }
}
