import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { randomUUID } from 'crypto'
import type { Request, Response } from 'express'
import sharp from 'sharp'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId, getFriendshipBetween, visibilityScope } from '../lib/ownership.js'
import { sanitizeInterests } from '../lib/interests.js'

const MAX_BIO_LENGTH = 500
const MAX_DISPLAY_NAME_LENGTH = 50
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface UserRow {
  id: number
  username: string
  display_name: string | null
  avatar_url: string | null
  cover_url: string | null
  bio_photo_url: string | null
  albums_cover_url: string | null
  bio: string | null
  interests: string
  is_admin: boolean
}

async function findUserByUsername(username: string): Promise<UserRow | undefined> {
  const { rows } = await pool.query<UserRow>(
    'SELECT id, username, display_name, avatar_url, cover_url, bio_photo_url, albums_cover_url, bio, interests, is_admin FROM users WHERE username = $1',
    [username]
  )
  return rows[0]
}

const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!
  }
})

// L'avatar est toujours affiché comme un cercle : recadrage carré serré côté serveur.
// La couverture s'affiche en `background-size: cover` sur une bannière de ratio variable :
// on se contente de plafonner sa taille, le recadrage visuel se fait au niveau CSS.
// La photo de bio est déjà recadrée côté client (cropper avec le même ratio que le cadre
// d'affichage) : on se contente ici de plafonner sa taille sans la recadrer une deuxième fois.
async function uploadProfileImageToR2(
  buffer: Buffer,
  kind: 'avatars' | 'covers' | 'bio-photos' | 'albums-covers',
  userId: number
): Promise<string> {
  const resized =
    kind === 'avatars'
      ? await sharp(buffer).rotate().resize(512, 512, { fit: 'cover' }).webp({ quality: 85 }).toBuffer()
      : kind === 'covers'
        ? await sharp(buffer).rotate().resize(1920, 960, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
        : kind === 'albums-covers'
          ? await sharp(buffer).rotate().resize(1920, 640, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
          : await sharp(buffer).rotate().resize(1600, 600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()

  const key = `photos/${kind}/${userId}/${randomUUID()}.webp`
  await r2Client.send(new PutObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key, Body: resized, ContentType: 'image/webp' }))
  return `${process.env.R2_PUBLIC_URL}/${key}`
}

// Best-effort : ne supprime que les fichiers qu'on a nous-mêmes stockés sur R2 sous ce préfixe
// (jamais une URL externe arbitraire), et n'empêche pas la réponse de partir si ça échoue.
async function deleteOwnedProfileImage(url: string | null): Promise<void> {
  const publicUrl = process.env.R2_PUBLIC_URL
  if (!url || !publicUrl || !url.startsWith(`${publicUrl}/photos/`)) return
  const key = url.slice(publicUrl.length + 1)
  try {
    await r2Client.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key }))
  } catch (error) {
    console.error('[Users] ⚠️ Failed to delete previous profile image from R2:', error)
  }
}

const EXPLORE_PAGE_SIZE = 30

export const usersRoutes = {
  // Annuaire "Explorer" : liste paginée des utilisateurs, avec recherche optionnelle par
  // username/nom affiché. Les profils sont déjà publics (Phase 3), donc pas de filtrage
  // de visibilité ici — seul le contenu (voyages/photos/adresses) en a besoin.
  list: async (req: Request, res: Response): Promise<void> => {
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    const limit = Math.min(Math.max(Number(req.query.limit) || EXPLORE_PAGE_SIZE, 1), 100)
    const offset = Math.max(Number(req.query.offset) || 0, 0)

    try {
      const whereParams: string[] = []
      let where = ''
      if (search) {
        whereParams.push(`%${search}%`)
        where = 'WHERE username ILIKE $1 OR display_name ILIKE $1'
      }

      const { rows } = await pool.query<{ username: string; display_name: string | null; avatar_url: string | null; bio: string | null; interests: string }>(
        `SELECT username, display_name, avatar_url, bio, interests FROM users
         ${where}
         ORDER BY ${search ? 'username ASC' : 'created_at DESC'}
         LIMIT $${whereParams.length + 1} OFFSET $${whereParams.length + 2}`,
        [...whereParams, limit, offset]
      )
      const { rows: countRows } = await pool.query<{ count: string }>(`SELECT COUNT(*) FROM users ${where}`, whereParams)

      res.json({
        users: rows.map((r) => ({
          username: r.username,
          displayName: r.display_name ?? undefined,
          avatarUrl: r.avatar_url ?? undefined,
          bio: r.bio ?? undefined,
          interests: JSON.parse(r.interests)
        })),
        total: Number(countRows[0]?.count ?? 0)
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to list users', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  getByUsername: async (req: AuthRequest, res: Response): Promise<void> => {
    const { username } = req.params
    try {
      const user = await findUserByUsername(username)
      if (!user) {
        res.status(404).json({ error: 'User not found' })
        return
      }

      const viewerId = currentUserId(req)
      const isOwnProfile = viewerId === user.id
      const { where, params } = await visibilityScope(req, user.id)
      const [followers, following, isFollowing, friendship, voyageCount, addressCount] = await Promise.all([
        pool.query<{ count: string }>('SELECT COUNT(*) FROM follows WHERE followed_id = $1', [user.id]),
        pool.query<{ count: string }>('SELECT COUNT(*) FROM follows WHERE follower_id = $1', [user.id]),
        viewerId && !isOwnProfile
          ? pool.query('SELECT 1 FROM follows WHERE follower_id = $1 AND followed_id = $2', [viewerId, user.id])
          : Promise.resolve({ rows: [] as unknown[] }),
        viewerId && !isOwnProfile ? getFriendshipBetween(viewerId, user.id) : Promise.resolve(undefined),
        pool.query<{ count: string }>(`SELECT COUNT(*) FROM voyages WHERE ${where}`, params),
        pool.query<{ count: string }>(`SELECT COUNT(*) FROM addresses WHERE ${where}`, params)
      ])

      let friendshipStatus: 'none' | 'friends' | 'pending_sent' | 'pending_received' = 'none'
      let friendshipId: number | undefined
      if (friendship) {
        friendshipId = friendship.id
        if (friendship.status === 'accepted') friendshipStatus = 'friends'
        else if (friendship.status === 'pending') {
          friendshipStatus = friendship.requester_id === viewerId ? 'pending_sent' : 'pending_received'
        }
      }

      res.json({
        id: user.id,
        username: user.username,
        displayName: user.display_name ?? undefined,
        avatarUrl: user.avatar_url ?? undefined,
        coverUrl: user.cover_url ?? undefined,
        bioPhotoUrl: user.bio_photo_url ?? undefined,
        albumsCoverUrl: user.albums_cover_url ?? undefined,
        bio: user.bio ?? undefined,
        interests: JSON.parse(user.interests),
        isAdmin: user.is_admin,
        followerCount: Number(followers.rows[0]?.count ?? 0),
        followingCount: Number(following.rows[0]?.count ?? 0),
        isFollowing: isFollowing.rows.length > 0,
        friendshipStatus,
        friendshipId,
        voyageCount: Number(voyageCount.rows[0]?.count ?? 0),
        addressCount: Number(addressCount.rows[0]?.count ?? 0)
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load user', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  updateMe: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    const { displayName, bio, email, interests } = req.body as {
      displayName?: unknown
      bio?: unknown
      email?: unknown
      interests?: unknown
    }

    if (displayName !== undefined && (typeof displayName !== 'string' || displayName.length > MAX_DISPLAY_NAME_LENGTH)) {
      res.status(400).json({ error: `Le nom affiché doit faire au plus ${MAX_DISPLAY_NAME_LENGTH} caractères` })
      return
    }
    if (bio !== undefined && (typeof bio !== 'string' || bio.length > MAX_BIO_LENGTH)) {
      res.status(400).json({ error: `La bio doit faire au plus ${MAX_BIO_LENGTH} caractères` })
      return
    }
    if (email !== undefined && typeof email === 'string' && email.trim() !== '' && !EMAIL_PATTERN.test(email.trim())) {
      res.status(400).json({ error: 'Email invalide' })
      return
    }
    const sanitizedInterests = interests !== undefined ? sanitizeInterests(interests) : undefined
    if (interests !== undefined && sanitizedInterests === null) {
      res.status(400).json({ error: 'Centres d\'intérêt invalides' })
      return
    }

    // Un champ omis ne doit pas être touché, mais un champ envoyé vide doit pouvoir remettre
    // la colonne à NULL (ex. displayName vide -> repli sur le username) : les deux cas sont
    // représentés par la même valeur JS (undefined/''), donc COALESCE seul ne peut pas les
    // distinguer. On construit la requête dynamiquement pour ne SET que les champs fournis.
    const setClauses: string[] = []
    const params: (string | null)[] = []
    if (displayName !== undefined) {
      params.push((displayName as string).trim() || null)
      setClauses.push(`display_name = $${params.length}`)
    }
    if (bio !== undefined) {
      params.push((bio as string).trim() || null)
      setClauses.push(`bio = $${params.length}`)
    }
    if (email !== undefined) {
      params.push((email as string).trim() || null)
      setClauses.push(`email = $${params.length}`)
    }
    if (sanitizedInterests !== undefined) {
      params.push(JSON.stringify(sanitizedInterests))
      setClauses.push(`interests = $${params.length}`)
    }

    try {
      if (setClauses.length === 0) {
        const { rows } = await pool.query<{ display_name: string | null; bio: string | null; email: string | null; interests: string }>(
          'SELECT display_name, bio, email, interests FROM users WHERE id = $1',
          [userId]
        )
        res.json({
          displayName: rows[0]?.display_name ?? undefined,
          bio: rows[0]?.bio ?? undefined,
          email: rows[0]?.email ?? undefined,
          interests: rows[0] ? JSON.parse(rows[0].interests) : []
        })
        return
      }
      params.push(String(userId))
      const { rows } = await pool.query<{ display_name: string | null; bio: string | null; email: string | null; interests: string }>(
        `UPDATE users SET ${setClauses.join(', ')} WHERE id = $${params.length} RETURNING display_name, bio, email, interests`,
        params
      )
      res.json({
        displayName: rows[0]?.display_name ?? undefined,
        bio: rows[0]?.bio ?? undefined,
        email: rows[0]?.email ?? undefined,
        interests: rows[0] ? JSON.parse(rows[0].interests) : []
      })
    } catch (error) {
      const isUniqueViolation = typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === '23505'
      res.status(isUniqueViolation ? 409 : 500).json({
        error: isUniqueViolation ? 'Cet email est déjà utilisé par un autre compte' : 'Failed to update profile',
        details: error instanceof Error ? error.message : 'Unknown error'
      })
    }
  },

  getMeAccount: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    try {
      const { rows } = await pool.query<{ username: string; email: string | null }>('SELECT username, email FROM users WHERE id = $1', [userId])
      if (!rows[0]) {
        res.status(404).json({ error: 'User not found' })
        return
      }
      res.json({ username: rows[0].username, email: rows[0].email ?? undefined })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load account', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  uploadAvatar: async (req: AuthRequest & { file?: Express.Multer.File }, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    if (!req.file) {
      res.status(400).json({ error: 'Aucun fichier reçu' })
      return
    }
    try {
      const { rows: existing } = await pool.query<{ avatar_url: string | null }>('SELECT avatar_url FROM users WHERE id = $1', [userId])
      const url = await uploadProfileImageToR2(req.file.buffer, 'avatars', userId!)
      await pool.query('UPDATE users SET avatar_url = $1 WHERE id = $2', [url, userId])
      await deleteOwnedProfileImage(existing[0]?.avatar_url ?? null)
      res.json({ avatarUrl: url })
    } catch (error) {
      res.status(500).json({ error: 'Failed to upload avatar', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  removeAvatar: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    try {
      const { rows: existing } = await pool.query<{ avatar_url: string | null }>('SELECT avatar_url FROM users WHERE id = $1', [userId])
      await pool.query('UPDATE users SET avatar_url = NULL WHERE id = $1', [userId])
      await deleteOwnedProfileImage(existing[0]?.avatar_url ?? null)
      res.json({ avatarUrl: undefined })
    } catch (error) {
      res.status(500).json({ error: 'Failed to remove avatar', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  uploadCover: async (req: AuthRequest & { file?: Express.Multer.File }, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    if (!req.file) {
      res.status(400).json({ error: 'Aucun fichier reçu' })
      return
    }
    try {
      const { rows: existing } = await pool.query<{ cover_url: string | null }>('SELECT cover_url FROM users WHERE id = $1', [userId])
      const url = await uploadProfileImageToR2(req.file.buffer, 'covers', userId!)
      await pool.query('UPDATE users SET cover_url = $1 WHERE id = $2', [url, userId])
      await deleteOwnedProfileImage(existing[0]?.cover_url ?? null)
      res.json({ coverUrl: url })
    } catch (error) {
      res.status(500).json({ error: 'Failed to upload cover', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  removeCover: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    try {
      const { rows: existing } = await pool.query<{ cover_url: string | null }>('SELECT cover_url FROM users WHERE id = $1', [userId])
      await pool.query('UPDATE users SET cover_url = NULL WHERE id = $1', [userId])
      await deleteOwnedProfileImage(existing[0]?.cover_url ?? null)
      res.json({ coverUrl: undefined })
    } catch (error) {
      res.status(500).json({ error: 'Failed to remove cover', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  uploadBioPhoto: async (req: AuthRequest & { file?: Express.Multer.File }, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    if (!req.file) {
      res.status(400).json({ error: 'Aucun fichier reçu' })
      return
    }
    try {
      const { rows: existing } = await pool.query<{ bio_photo_url: string | null }>('SELECT bio_photo_url FROM users WHERE id = $1', [userId])
      const url = await uploadProfileImageToR2(req.file.buffer, 'bio-photos', userId!)
      await pool.query('UPDATE users SET bio_photo_url = $1 WHERE id = $2', [url, userId])
      await deleteOwnedProfileImage(existing[0]?.bio_photo_url ?? null)
      res.json({ bioPhotoUrl: url })
    } catch (error) {
      res.status(500).json({ error: 'Failed to upload bio photo', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  removeBioPhoto: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    try {
      const { rows: existing } = await pool.query<{ bio_photo_url: string | null }>('SELECT bio_photo_url FROM users WHERE id = $1', [userId])
      await pool.query('UPDATE users SET bio_photo_url = NULL WHERE id = $1', [userId])
      await deleteOwnedProfileImage(existing[0]?.bio_photo_url ?? null)
      res.json({ bioPhotoUrl: undefined })
    } catch (error) {
      res.status(500).json({ error: 'Failed to remove bio photo', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  uploadAlbumsCover: async (req: AuthRequest & { file?: Express.Multer.File }, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    if (!req.file) {
      res.status(400).json({ error: 'Aucun fichier reçu' })
      return
    }
    try {
      const { rows: existing } = await pool.query<{ albums_cover_url: string | null }>('SELECT albums_cover_url FROM users WHERE id = $1', [userId])
      const url = await uploadProfileImageToR2(req.file.buffer, 'albums-covers', userId!)
      await pool.query('UPDATE users SET albums_cover_url = $1 WHERE id = $2', [url, userId])
      await deleteOwnedProfileImage(existing[0]?.albums_cover_url ?? null)
      res.json({ albumsCoverUrl: url })
    } catch (error) {
      res.status(500).json({ error: 'Failed to upload albums cover', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  removeAlbumsCover: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    try {
      const { rows: existing } = await pool.query<{ albums_cover_url: string | null }>('SELECT albums_cover_url FROM users WHERE id = $1', [userId])
      await pool.query('UPDATE users SET albums_cover_url = NULL WHERE id = $1', [userId])
      await deleteOwnedProfileImage(existing[0]?.albums_cover_url ?? null)
      res.json({ albumsCoverUrl: undefined })
    } catch (error) {
      res.status(500).json({ error: 'Failed to remove albums cover', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  meStats: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = req.userId
    try {
      const [voyages, addresses] = await Promise.all([
        pool.query<{ count: string }>('SELECT COUNT(*) FROM voyages WHERE user_id = $1', [userId]),
        pool.query<{ count: string }>('SELECT COUNT(*) FROM addresses WHERE user_id = $1', [userId])
      ])
      res.json({
        voyageCount: Number(voyages.rows[0]?.count ?? 0),
        addressCount: Number(addresses.rows[0]?.count ?? 0),
        // Friends (Phase 4) et messagerie (Phase 6) pas encore implémentés.
        friendCount: 0,
        unreadMessages: 0
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load stats', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  follow: async (req: AuthRequest, res: Response): Promise<void> => {
    const { username } = req.params
    const followerId = currentUserId(req)
    try {
      const target = await findUserByUsername(username)
      if (!target) {
        res.status(404).json({ error: 'User not found' })
        return
      }
      if (target.id === followerId) {
        res.status(400).json({ error: 'Cannot follow yourself' })
        return
      }
      await pool.query(
        'INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [followerId, target.id]
      )
      const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*) FROM follows WHERE followed_id = $1', [target.id])
      res.status(201).json({ following: true, followerCount: Number(rows[0]?.count ?? 0) })
    } catch (error) {
      res.status(500).json({ error: 'Failed to follow user', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  unfollow: async (req: AuthRequest, res: Response): Promise<void> => {
    const { username } = req.params
    const followerId = currentUserId(req)
    try {
      const target = await findUserByUsername(username)
      if (!target) {
        res.status(404).json({ error: 'User not found' })
        return
      }
      await pool.query('DELETE FROM follows WHERE follower_id = $1 AND followed_id = $2', [followerId, target.id])
      const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*) FROM follows WHERE followed_id = $1', [target.id])
      res.json({ following: false, followerCount: Number(rows[0]?.count ?? 0) })
    } catch (error) {
      res.status(500).json({ error: 'Failed to unfollow user', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  getFollowers: async (req: Request, res: Response): Promise<void> => {
    const { username } = req.params
    try {
      const target = await findUserByUsername(username)
      if (!target) {
        res.status(404).json({ error: 'User not found' })
        return
      }
      const { rows } = await pool.query<{ username: string; display_name: string | null; avatar_url: string | null }>(
        `SELECT u.username, u.display_name, u.avatar_url FROM follows f
         JOIN users u ON u.id = f.follower_id
         WHERE f.followed_id = $1 ORDER BY f.created_at DESC`,
        [target.id]
      )
      res.json(rows.map(r => ({ username: r.username, displayName: r.display_name ?? undefined, avatarUrl: r.avatar_url ?? undefined })))
    } catch (error) {
      res.status(500).json({ error: 'Failed to load followers', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  getFollowing: async (req: Request, res: Response): Promise<void> => {
    const { username } = req.params
    try {
      const target = await findUserByUsername(username)
      if (!target) {
        res.status(404).json({ error: 'User not found' })
        return
      }
      const { rows } = await pool.query<{ username: string; display_name: string | null; avatar_url: string | null }>(
        `SELECT u.username, u.display_name, u.avatar_url FROM follows f
         JOIN users u ON u.id = f.followed_id
         WHERE f.follower_id = $1 ORDER BY f.created_at DESC`,
        [target.id]
      )
      res.json(rows.map(r => ({ username: r.username, displayName: r.display_name ?? undefined, avatarUrl: r.avatar_url ?? undefined })))
    } catch (error) {
      res.status(500).json({ error: 'Failed to load following', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
