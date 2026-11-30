import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import bcrypt from 'bcryptjs'
import { randomUUID } from 'crypto'
import type { Request, Response } from 'express'
import sharp from 'sharp'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId, feedVisibilityScope, isFollowing, visibilityScope } from '../lib/ownership.js'
import { PROFILE_PHOTOS_FROM, profilePhotoScope, visiblePhotoSql } from '../lib/photoVisibility.js'
import { sanitizeInterests } from '../lib/interests.js'
import { restoreChallengePhotos, retireChallengePhotos } from '../lib/challengePhotos.js'
import { writeNotification } from '../lib/notifications.js'
import { notify } from '../lib/sharedAlbums.js'
import { computeProfileStats, type AddressStatsRow, type PhotoStatsRow, type VoyageStatsRow } from '../lib/profileStats.js'
import { computeBadgeCatalog, type BadgeCounts } from '../lib/badges.js'
import {
  collectCountries,
  commonCountries,
  computeProfileOverview,
  type OverviewAddressRow,
  type OverviewVoyageRow,
  type OverviewYearRow
} from '../lib/profileOverview.js'
import { queueCoverThumbs } from '../lib/coverThumbs.js'
import { getChallengeAchievements } from '../lib/challengeAchievements.js'
import { deleteUserAccount, isLastAdmin } from '../lib/accountDeletion.js'
import { getUserPhotosUsageMb, PHOTO_STORED_MB_SQL } from '../lib/storage.js'
import { SHARP_INPUT } from '../lib/sharpInput.js'
import { deviceLabel } from '../lib/deviceLabel.js'
import { endPremium, getUserPlan, grantPremium, premiumUserIds, PREMIUM_PRICE_EUR_PER_MONTH, setPremiumCancelAtPeriodEnd } from '../lib/plans.js'

const MAX_BIO_LENGTH = 500
const MAX_DISPLAY_NAME_LENGTH = 50
// Points de la petite carte du profil (HomeProfileShortcuts.vue).
const OVERVIEW_GEO_POINTS_LIMIT = 600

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
  is_private: boolean
}

async function findUserByUsername(username: string): Promise<UserRow | undefined> {
  const { rows } = await pool.query<UserRow>(
    'SELECT id, username, display_name, avatar_url, cover_url, bio_photo_url, albums_cover_url, bio, interests, is_admin, is_private FROM users WHERE username = $1',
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
// La couverture est recadrée côté client en 16:10 (bandeau mobile ; le PC en montre la bande
// centrale 2,4:1) : on se contente de plafonner sa taille sans la recadrer une deuxième fois.
// La photo de bio est déjà recadrée côté client (cropper avec le même ratio que le cadre
// d'affichage) : on se contente ici de plafonner sa taille sans la recadrer une deuxième fois.
async function uploadProfileImageToR2(
  buffer: Buffer,
  kind: 'avatars' | 'covers' | 'bio-photos' | 'albums-covers',
  userId: number
): Promise<string> {
  const resized =
    kind === 'avatars'
      ? await sharp(buffer, SHARP_INPUT).rotate().resize(512, 512, { fit: 'cover' }).webp({ quality: 85 }).toBuffer()
      : kind === 'covers'
        ? await sharp(buffer, SHARP_INPUT).rotate().resize(1920, 1200, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
        : kind === 'albums-covers'
          ? await sharp(buffer, SHARP_INPUT).rotate().resize(1920, 640, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
          : await sharp(buffer, SHARP_INPUT).rotate().resize(1600, 600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()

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
// Nombre de photos "à la une" (au hasard) affichées dans le mini-carrousel de chaque carte
// utilisateur de l'annuaire Explorer (ExploreUserCard.vue).
const EXPLORE_CARD_PHOTOS_LIMIT = 15

export const usersRoutes = {
  // Annuaire "Explorer" : liste paginée des utilisateurs, avec recherche optionnelle par
  // username/nom affiché. Les profils sont déjà publics (Phase 3), donc pas de filtrage
  // de visibilité ici — seul le contenu (voyages/photos/adresses) en a besoin.
  list: async (req: AuthRequest, res: Response): Promise<void> => {
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    const limit = Math.min(Math.max(Number(req.query.limit) || EXPLORE_PAGE_SIZE, 1), 100)
    const offset = Math.max(Number(req.query.offset) || 0, 0)

    // `suggest=1` (colonne « Voyageurs à suivre » du fil) : ni soi-même ni les comptes déjà
    // suivis, les plus actifs d'abord (le plus d'albums publics). Ignore la recherche.
    const viewerId = currentUserId(req)
    const suggest = (req.query.suggest === '1' || req.query.suggest === 'true') && viewerId !== null

    try {
      const whereParams: (string | number)[] = []
      let where = ''
      let orderBy = search ? 'username ASC' : 'created_at DESC'
      if (suggest) {
        whereParams.push(viewerId)
        where = 'WHERE id <> $1 AND id NOT IN (SELECT followed_id FROM follows WHERE follower_id = $1)'
        orderBy = "(SELECT COUNT(*) FROM voyages v WHERE v.user_id = users.id AND v.visibility = 'public') DESC, created_at DESC"
      } else if (search) {
        whereParams.push(`%${search}%`)
        where = 'WHERE username ILIKE $1 OR display_name ILIKE $1'
      }

      const { rows } = await pool.query<{ id: number; username: string; display_name: string | null; avatar_url: string | null; bio: string | null; interests: string }>(
        `SELECT id, username, display_name, avatar_url, bio, interests FROM users
         ${where}
         ORDER BY ${orderBy}
         LIMIT $${whereParams.length + 1} OFFSET $${whereParams.length + 2}`,
        [...whereParams, limit, offset]
      )
      const { rows: countRows } = await pool.query<{ count: string }>(`SELECT COUNT(*) FROM users ${where}`, whereParams)

      // Aperçu carrousel (annuaire Explorer) : quelques-unes des photos "à la une" de chaque
      // profil de cette page, prises au hasard — une seule requête pour tous (ROW_NUMBER +
      // PARTITION BY plutôt qu'une requête par utilisateur), re-mélangées à chaque chargement de
      // page (ORDER BY random() sans graine fixe, demande explicite "au hasard").
      const userIds = rows.map((r) => r.id)
      const featuredPhotosByUser = new Map<number, string[]>()
      if (userIds.length > 0) {
        const { rows: photoRows } = await pool.query<{ user_id: number; thumb: string; url: string }>(
          `SELECT user_id, thumb, url FROM (
             SELECT user_id, thumb, url,
               ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY random()) AS rn
             FROM photos
             WHERE user_id = ANY($1) AND "isDisplayedOnHomePage" = true AND visibility = 'public' AND type = 'image'
           ) sub
           WHERE rn <= $2`,
          [userIds, EXPLORE_CARD_PHOTOS_LIMIT]
        )
        for (const row of photoRows) {
          const list = featuredPhotosByUser.get(row.user_id) ?? []
          list.push(row.thumb || row.url)
          featuredPhotosByUser.set(row.user_id, list)
        }
      }

      // Badges de chaque profil de la page (affichés à côté du nom sur la carte) : mêmes compteurs
      // que getByUsername ci-dessous, avec la même règle de visibilité vue par le visiteur
      // (feedVisibilityScope = visibilityScope appliquée à plusieurs propriétaires) — mais une
      // requête groupée (GROUP BY user_id) par compteur pour toute la page, pas 4 par profil.
      const badgeCountsByUser = new Map<number, BadgeCounts>()
      if (userIds.length > 0) {
        const { where: voyageWhere, params: visibilityParams } = await feedVisibilityScope(req, 'v')
        const { where: addressWhere } = await feedVisibilityScope(req, 'a')
        // Photos : visibles au niveau de leur album ET d'elles-mêmes (cf. lib/photoVisibility.ts)
        const photoWhere = visiblePhotoSql('p', 'pv', visibilityParams.length ? '$1' : null)
        // visibilityParams : 0 ou 1 élément ($1 = visiteur connecté), partagé par les trois clauses.
        const idsPlaceholder = `$${visibilityParams.length + 1}`
        const params = [...visibilityParams, userIds]
        type CountRow = { user_id: number; count: string }
        const [voyageCounts, addressCounts, geoPhotoCounts, listItemCounts] = await Promise.all([
          pool.query<CountRow>(
            `SELECT v.user_id, COUNT(*) FROM voyages v WHERE v.user_id = ANY(${idsPlaceholder}) AND ${voyageWhere} GROUP BY v.user_id`,
            params
          ),
          pool.query<CountRow>(
            `SELECT a.user_id, COUNT(*) FROM addresses a WHERE a.user_id = ANY(${idsPlaceholder}) AND ${addressWhere} GROUP BY a.user_id`,
            params
          ),
          pool.query<CountRow>(
            `SELECT p.user_id, COUNT(*) FROM photos p JOIN voyages pv ON pv.folder = p.voyage_folder
             WHERE p.user_id = ANY(${idsPlaceholder}) AND ${photoWhere} AND p.type = 'image' AND (p.latitude != 0 OR p.longitude != 0)
             GROUP BY p.user_id`,
            params
          ),
          pool.query<CountRow>(
            'SELECT added_by AS user_id, COUNT(*) FROM address_list_items WHERE added_by = ANY($1) GROUP BY added_by',
            [userIds]
          )
        ])
        const countsFor = (id: number): BadgeCounts => {
          let counts = badgeCountsByUser.get(id)
          if (!counts) {
            counts = { addresses: 0, voyages: 0, geoPhotos: 0, addressLists: 0 }
            badgeCountsByUser.set(id, counts)
          }
          return counts
        }
        for (const r of voyageCounts.rows) countsFor(r.user_id).voyages = Number(r.count)
        for (const r of addressCounts.rows) countsFor(r.user_id).addresses = Number(r.count)
        for (const r of geoPhotoCounts.rows) countsFor(r.user_id).geoPhotos = Number(r.count)
        for (const r of listItemCounts.rows) countsFor(r.user_id).addressLists = Number(r.count)
      }

      res.json({
        users: rows.map((r) => ({
          username: r.username,
          displayName: r.display_name ?? undefined,
          avatarUrl: r.avatar_url ?? undefined,
          bio: r.bio ?? undefined,
          interests: JSON.parse(r.interests),
          featuredPhotos: featuredPhotosByUser.get(r.id) ?? [],
          badgeCatalog: computeBadgeCatalog(
            badgeCountsByUser.get(r.id) ?? { addresses: 0, voyages: 0, geoPhotos: 0, addressLists: 0 }
          )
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
      // Photos : visibles au niveau de leur album ET d'elles-mêmes (cf. lib/photoVisibility.ts)
      const photoScope = profilePhotoScope(user.id, viewerId)
      const [followers, following, followRow, pendingRow, voyageCount, addressCount, photoCount, geoPhotoCount, addressListItemCount] =
        await Promise.all([
          pool.query<{ count: string }>('SELECT COUNT(*) FROM follows WHERE followed_id = $1', [user.id]),
          pool.query<{ count: string }>('SELECT COUNT(*) FROM follows WHERE follower_id = $1', [user.id]),
          viewerId && !isOwnProfile
            ? pool.query('SELECT 1 FROM follows WHERE follower_id = $1 AND followed_id = $2', [viewerId, user.id])
            : Promise.resolve({ rows: [] as unknown[] }),
          viewerId && !isOwnProfile
            ? pool.query('SELECT 1 FROM follow_requests WHERE follower_id = $1 AND followed_id = $2', [viewerId, user.id])
            : Promise.resolve({ rows: [] as unknown[] }),
          pool.query<{ count: string }>(`SELECT COUNT(*) FROM voyages WHERE ${where}`, params),
          pool.query<{ count: string }>(`SELECT COUNT(*) FROM addresses WHERE ${where}`, params),
          pool.query<{ count: string }>(`SELECT COUNT(*) FROM ${PROFILE_PHOTOS_FROM} WHERE ${photoScope.where}`, photoScope.params),
          // Même filtre que le globe (PhotoGlobeCesium.vue) pour qu'une photo compte comme
          // "géolocalisée" : image (pas vidéo) + coordonnées non nulles.
          pool.query<{ count: string }>(
            `SELECT COUNT(*) FROM ${PROFILE_PHOTOS_FROM}
              WHERE ${photoScope.where} AND p.type = 'image' AND (p.latitude != 0 OR p.longitude != 0)`,
            photoScope.params
          ),
          // Nombre d'adresses AJOUTÉES par ce profil dans des listes de la communauté (les
          // siennes ou celles de quelqu'un d'autre, cf. address_list_items.added_by) — pas le
          // nombre de listes créées : une seule liste existante à laquelle on contribue
          // massivement doit compter, demande explicite. Pas de notion de visibilité sur les
          // listes d'adresses (toujours "de la communauté"), contrairement aux requêtes ci-dessus.
          pool.query<{ count: string }>('SELECT COUNT(*) FROM address_list_items WHERE added_by = $1', [user.id])
        ])

      const followStatus: 'none' | 'pending' | 'following' =
        followRow.rows.length > 0 ? 'following' : pendingRow.rows.length > 0 ? 'pending' : 'none'

      const badgeCatalog = computeBadgeCatalog({
        addresses: Number(addressCount.rows[0]?.count ?? 0),
        voyages: Number(voyageCount.rows[0]?.count ?? 0),
        geoPhotos: Number(geoPhotoCount.rows[0]?.count ?? 0),
        addressLists: Number(addressListItemCount.rows[0]?.count ?? 0)
      })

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
        isPrivate: user.is_private,
        followerCount: Number(followers.rows[0]?.count ?? 0),
        followingCount: Number(following.rows[0]?.count ?? 0),
        followStatus,
        voyageCount: Number(voyageCount.rows[0]?.count ?? 0),
        addressCount: Number(addressCount.rows[0]?.count ?? 0),
        photoCount: Number(photoCount.rows[0]?.count ?? 0),
        // Photos visibles sur son globe (tuile « Globe » du profil, HomeProfileShortcuts.vue).
        geoPhotoCount: Number(geoPhotoCount.rows[0]?.count ?? 0),
        badgeCatalog,
        // Badge « Premium » du profil.
        isPremium: (await premiumUserIds([user.id])).has(user.id),
        // Succès du Défi quotidien (badges ponctuels, cf. lib/challengeAchievements.ts).
        challengeAchievements: await getChallengeAchievements(user.id)
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load user', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Statistiques publiques de la page profil (pays/appareils/tags/EXIF) — respecte la même
  // visibilité que le reste du profil (visibilityScope), pas d'exposition d'albums invisibles au
  // visiteur courant.
  getStats: async (req: AuthRequest, res: Response): Promise<void> => {
    const { username } = req.params
    try {
      const user = await findUserByUsername(username)
      if (!user) {
        res.status(404).json({ error: 'User not found' })
        return
      }

      const { where, params } = await visibilityScope(req, user.id)
      const photoScope = profilePhotoScope(user.id, currentUserId(req))
      const [voyagesRes, photosRes, addressesRes] = await Promise.all([
        pool.query<VoyageStatsRow>(`SELECT folder, countries, tags FROM voyages WHERE ${where}`, params),
        pool.query<PhotoStatsRow>(
          // Statistiques photo (appareil, réglages, cadrage) : sans les vidéos, seulement les photos
          // visibles par le visiteur (album ET photo, cf. lib/photoVisibility.ts).
          `SELECT p.voyage_folder, p."cameraModel", p."largeurPX", p."longueurPX", p.date, p."iso", p."aperture",
                  p."shutterSpeed", p."focalLength"
           FROM ${PROFILE_PHOTOS_FROM} WHERE ${photoScope.where} AND p.type = 'image'`,
          photoScope.params
        ),
        pool.query<AddressStatsRow>(`SELECT country, city, "typeOfAdress" FROM addresses WHERE ${where}`, params)
      ])

      res.json(computeProfileStats(voyagesRes.rows, photosRes.rows, addressesRes.rows))
    } catch (error) {
      res.status(500).json({ error: 'Failed to load stats', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Aperçu de la page profil (lib/profileOverview.ts) : dernier album, aperçus des rubriques, bande
  // « passeport » et, chez quelqu'un d'autre, ce que le visiteur a en commun avec lui (abonnés en
  // commun, pays en commun). Même visibilité que le reste du profil.
  getOverview: async (req: AuthRequest, res: Response): Promise<void> => {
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
      const photoScope = profilePhotoScope(user.id, viewerId)
      const [voyagesRes, addressesRes, yearsRes, geoRes] = await Promise.all([
        pool.query<OverviewVoyageRow & { id: number; picture: string | null; cover_thumb: string | null; cover_thumb_src: string | null }>(
          `SELECT id, folder, title, picture, cover_thumb, cover_thumb_src, countries, locations, "startDate", "endDate", created_at
           FROM voyages WHERE ${where}`,
          params
        ),
        pool.query<OverviewAddressRow>(`SELECT country, city, "typeOfAdress" FROM addresses WHERE ${where}`, params),
        pool.query<OverviewYearRow>(
          `SELECT substring(p.date from '(\\d{4})') AS year, COUNT(*) AS count
           FROM ${PROFILE_PHOTOS_FROM} WHERE ${photoScope.where} AND p.type = 'image' GROUP BY 1`,
          photoScope.params
        ),
        // Mêmes photos que le globe (image géolocalisée), arrondies et dédoublonnées.
        pool.query<{ lat: string; lng: string }>(
          `SELECT DISTINCT ROUND(p.latitude::numeric, 1) AS lat, ROUND(p.longitude::numeric, 1) AS lng
           FROM ${PROFILE_PHOTOS_FROM}
           WHERE ${photoScope.where} AND p.type = 'image' AND (p.latitude != 0 OR p.longitude != 0)
           LIMIT ${OVERVIEW_GEO_POINTS_LIMIT}`,
          photoScope.params
        )
      ])

      const voyages = voyagesRes.rows.map((v) => ({
        ...v,
        // Miniature de couverture si elle est à jour (cf. lib/coverThumbs.ts), sinon la couverture.
        cover: v.cover_thumb && v.cover_thumb_src === v.picture ? v.cover_thumb : v.picture
      }))
      const overview = computeProfileOverview(
        voyages,
        addressesRes.rows,
        yearsRes.rows,
        geoRes.rows.map((r) => [Number(r.lat), Number(r.lng)] as [number, number])
      )
      // Couvertures des derniers albums sans miniature : générées en arrière-plan pour la prochaine fois.
      const recentFolders = new Set(overview.recentAlbums.map((a) => a.folder))
      queueCoverThumbs(voyagesRes.rows.filter((v) => recentFolders.has(v.folder)))

      let social: {
        mutualFollowers: { count: number; users: { username: string; displayName?: string; avatarUrl?: string }[] }
        commonCountries: string[]
      } | null = null
      if (viewerId !== null && !isOwnProfile) {
        const [mutualRes, viewerVoyages, viewerAddresses] = await Promise.all([
          // Comptes que le visiteur suit et qui suivent ce profil (ceux avec une photo d'abord).
          pool.query<{ username: string; display_name: string | null; avatar_url: string | null; total: string }>(
            `SELECT u.username, u.display_name, u.avatar_url, COUNT(*) OVER () AS total
             FROM follows mine
             JOIN follows theirs ON theirs.follower_id = mine.followed_id AND theirs.followed_id = $2
             JOIN users u ON u.id = mine.followed_id
             WHERE mine.follower_id = $1
             ORDER BY (u.avatar_url IS NULL), random()
             LIMIT 3`,
            [viewerId, user.id]
          ),
          pool.query<{ countries: string }>('SELECT countries FROM voyages WHERE user_id = $1', [viewerId]),
          pool.query<{ country: string | null }>('SELECT country FROM addresses WHERE user_id = $1', [viewerId])
        ])
        social = {
          mutualFollowers: {
            count: Number(mutualRes.rows[0]?.total ?? 0),
            users: mutualRes.rows.map((r) => ({
              username: r.username,
              displayName: r.display_name ?? undefined,
              avatarUrl: r.avatar_url ?? undefined
            }))
          },
          commonCountries: commonCountries(overview.countries, collectCountries(viewerVoyages.rows, viewerAddresses.rows))
        }
      }

      res.json({ ...overview, social })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load overview', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  updateMe: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    // L'email n'est volontairement pas modifiable ici : identifiant de connexion/récupération de
    // compte, un changement non vérifié ouvrirait la voie à un vol de compte si quelqu'un d'autre
    // a accès à l'appareil/session — aucun flux de vérification par email n'existe pour ce cas.
    const { displayName, bio, interests, isPrivate, challengeOptOut } = req.body as {
      displayName?: unknown
      bio?: unknown
      interests?: unknown
      isPrivate?: unknown
      challengeOptOut?: unknown
    }

    if (displayName !== undefined && (typeof displayName !== 'string' || displayName.length > MAX_DISPLAY_NAME_LENGTH)) {
      res.status(400).json({ error: `Le nom affiché doit faire au plus ${MAX_DISPLAY_NAME_LENGTH} caractères` })
      return
    }
    if (bio !== undefined && (typeof bio !== 'string' || bio.length > MAX_BIO_LENGTH)) {
      res.status(400).json({ error: `La bio doit faire au plus ${MAX_BIO_LENGTH} caractères` })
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
    const params: (string | boolean | null)[] = []
    if (displayName !== undefined) {
      params.push((displayName as string).trim() || null)
      setClauses.push(`display_name = $${params.length}`)
    }
    if (bio !== undefined) {
      params.push((bio as string).trim() || null)
      setClauses.push(`bio = $${params.length}`)
    }
    if (sanitizedInterests !== undefined) {
      params.push(JSON.stringify(sanitizedInterests))
      setClauses.push(`interests = $${params.length}`)
    }
    if (isPrivate !== undefined) {
      params.push(Boolean(isPrivate))
      setClauses.push(`is_private = $${params.length}`)
    }
    if (challengeOptOut !== undefined) {
      params.push(Boolean(challengeOptOut))
      setClauses.push(`challenge_opt_out = $${params.length}`)
    }

    try {
      if (setClauses.length === 0) {
        const { rows } = await pool.query<{ display_name: string | null; bio: string | null; interests: string; is_private: boolean }>(
          'SELECT display_name, bio, interests, is_private FROM users WHERE id = $1',
          [userId]
        )
        res.json({
          displayName: rows[0]?.display_name ?? undefined,
          bio: rows[0]?.bio ?? undefined,
          interests: rows[0] ? JSON.parse(rows[0].interests) : [],
          isPrivate: rows[0]?.is_private ?? false
        })
        return
      }
      params.push(String(userId))
      const { rows } = await pool.query<{ display_name: string | null; bio: string | null; interests: string; is_private: boolean }>(
        `UPDATE users SET ${setClauses.join(', ')} WHERE id = $${params.length} RETURNING display_name, bio, interests, is_private`,
        params
      )
      // « Ne pas utiliser mes photos dans le défi » : ses photos déjà tirées en sont retirées (à
      // minuit pour le défi du jour) ; réautorisé avant minuit : retrait annulé.
      if (challengeOptOut !== undefined && userId !== null) {
        if (challengeOptOut) await retireChallengePhotos({ ownerId: userId })
        else await restoreChallengePhotos({ ownerId: userId })
      }
      res.json({
        displayName: rows[0]?.display_name ?? undefined,
        bio: rows[0]?.bio ?? undefined,
        interests: rows[0] ? JSON.parse(rows[0].interests) : [],
        isPrivate: rows[0]?.is_private ?? false
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to update profile', details: error instanceof Error ? error.message : 'Unknown error' })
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

  // Suppression du compte par son propriétaire : mot de passe ré-exigé (comme changePassword)
  // pour confirmer une action irréversible, même si une session est déjà ouverte.
  deleteMe: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    // Compte créé avec Google sans mot de passe : confirmation en retapant son pseudo (`confirmUsername`).
    const { password, confirmUsername } = req.body

    try {
      const { rows } = await pool.query<{ password_hash: string | null; username: string }>(
        'SELECT password_hash, username FROM users WHERE id = $1',
        [userId]
      )
      const user = rows[0]
      if (!user) {
        res.status(401).json({ error: 'Incorrect password', reason: 'invalid_credentials' })
        return
      }
      if (!user.password_hash) {
        if (typeof confirmUsername !== 'string' || confirmUsername.trim().toLowerCase() !== user.username.toLowerCase()) {
          res.status(400).json({ error: 'Username confirmation required', reason: 'invalid_confirmation' })
          return
        }
      } else {
        if (!password) {
          res.status(400).json({ error: 'Password required', reason: 'missing_password' })
          return
        }
        if (!(await bcrypt.compare(password, user.password_hash))) {
          res.status(401).json({ error: 'Incorrect password', reason: 'invalid_credentials' })
          return
        }
      }
      if (userId !== null && (await isLastAdmin(userId))) {
        res.status(403).json({ error: 'Cannot delete the last remaining admin account', reason: 'last_admin' })
        return
      }

      await deleteUserAccount(userId!)
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete account', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Quota de stockage (page paramètres) — strictement "mon compte", pas d'exposition de l'usage
  // d'un autre utilisateur. `photos.size` déjà stocké en Mo, sommé directement sur `user_id`.
  getMeStorage: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    try {
      const usedMb = await getUserPhotosUsageMb(userId)
      // Quota selon l'offre (lib/plans.ts : 10 Go gratuit, 50 Go premium).
      const { limits } = await getUserPlan(userId)
      res.json({ usedMb, quotaMb: limits.storageMb })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load storage usage', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Détail du stockage par album (Paramètres › Stockage utilisé), du plus lourd au plus léger —
  // même calcul que getUserPhotosUsageMb : photos de l'utilisateur (y compris celles ajoutées dans
  // l'album partagé d'un autre), et à part les photos de ses adresses.
  getMeStorageAlbums: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    try {
      const [albums, addresses] = await Promise.all([
        pool.query<{ folder: string; title: string | null; photo_count: string; mb: string }>(
          `SELECT p.voyage_folder AS folder, v.title, COUNT(*) AS photo_count, SUM(${PHOTO_STORED_MB_SQL}) AS mb
             FROM photos p LEFT JOIN voyages v ON v.folder = p.voyage_folder
            WHERE p.user_id = $1
            GROUP BY p.voyage_folder, v.title
            ORDER BY mb DESC`,
          [userId]
        ),
        pool.query<{ mb: string }>('SELECT COALESCE(SUM(r2_bytes), 0) / 1048576.0 AS mb FROM addresses WHERE user_id = $1', [userId])
      ])
      res.json({
        albums: albums.rows.map((r) => ({ folder: r.folder, title: r.title ?? r.folder, photoCount: Number(r.photo_count), usedMb: Number(r.mb) })),
        addressesMb: Number(addresses.rows[0]?.mb ?? 0)
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load storage details', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Réordonnancement manuel des photos "à la une" du profil (mode "Réorganiser" côté frontend,
  // HomeFeaturedPhotos.vue) — même principe que reorderPhotos (voyages.ts) mais sur une colonne
  // dédiée ("featuredOrder") plutôt que "displayOrder" : cette grille mélange des photos de
  // plusieurs albums différents, réordonner "displayOrder" changerait aussi silencieusement
  // l'ordre de la photo dans son album d'origine. `order` est le tableau des `id` (clé technique
  // globale — `photo_id` n'est unique que par album, donc ambigu ici) dans le nouvel ordre voulu.
  reorderFeaturedPhotos: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    const { order } = req.body as { order?: unknown }
    if (!Array.isArray(order) || order.some((id) => typeof id !== 'number')) {
      res.status(400).json({ error: 'Invalid order payload' })
      return
    }
    try {
      const { rows } = await pool.query<{ id: number }>(
        'SELECT id FROM photos WHERE user_id = $1 AND "isDisplayedOnHomePage" = true',
        [userId]
      )
      // L'ensemble reçu doit correspondre exactement aux photos à la une actuelles — un payload
      // client périmé (photo retirée/ajoutée entretemps ailleurs) est rejeté plutôt qu'appliqué
      // en partie.
      const existingIds = new Set(rows.map((r) => r.id))
      const receivedIds = order as number[]
      if (receivedIds.length !== existingIds.size || !receivedIds.every((id) => existingIds.has(id))) {
        res.status(409).json({ error: "L'ordre reçu ne correspond plus aux photos à la une actuelles" })
        return
      }
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        for (let i = 0; i < receivedIds.length; i++) {
          await client.query('UPDATE photos SET "featuredOrder" = $1 WHERE id = $2 AND user_id = $3', [i, receivedIds[i], userId])
        }
        await client.query('COMMIT')
      } catch (e) {
        await client.query('ROLLBACK')
        throw e
      } finally {
        client.release()
      }
      res.json({ success: true })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      res.status(500).json({ error: `Failed to reorder featured photos: ${errorMessage}` })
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
        // Messagerie (Phase 6) pas encore implémentée.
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

      if (target.is_private) {
        const { rows: existingFollow } = await pool.query(
          'SELECT 1 FROM follows WHERE follower_id = $1 AND followed_id = $2', [followerId, target.id]
        )
        if (existingFollow.length === 0) {
          const { rows: existingRequest } = await pool.query(
            'SELECT 1 FROM follow_requests WHERE follower_id = $1 AND followed_id = $2', [followerId, target.id]
          )
          if (existingRequest.length === 0) {
            await pool.query('INSERT INTO follow_requests (follower_id, followed_id) VALUES ($1, $2)', [followerId, target.id])
            await writeNotification({ recipientId: target.id, actorId: followerId!, type: 'follow_request' })
          }
        }
        res.status(201).json({ status: 'pending' })
        return
      }

      await pool.query(
        `INSERT INTO follows (follower_id, followed_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [followerId, target.id]
      )
      await writeNotification({ recipientId: target.id, actorId: followerId!, type: 'follow' })
      const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*) FROM follows WHERE followed_id = $1', [target.id])
      res.status(201).json({ status: 'following', followerCount: Number(rows[0]?.count ?? 0) })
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
      // Annule une demande en attente si c'est le cas (compte privé), sinon se désabonne. Si une
      // demande était bien en attente, on supprime aussi sa notification associée — sinon la
      // renvoyer plus tard crée une notification en double (l'ancienne, périmée, jamais nettoyée).
      const { rows: cancelledRequest } = await pool.query(
        'DELETE FROM follow_requests WHERE follower_id = $1 AND followed_id = $2 RETURNING follower_id',
        [followerId, target.id]
      )
      if (cancelledRequest.length > 0) {
        await pool.query(
          "DELETE FROM notifications WHERE recipient_id = $1 AND actor_id = $2 AND type = 'follow_request'",
          [target.id, followerId]
        )
      }
      await pool.query('DELETE FROM follows WHERE follower_id = $1 AND followed_id = $2', [followerId, target.id])
      const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*) FROM follows WHERE followed_id = $1', [target.id])
      res.json({ status: 'none', followerCount: Number(rows[0]?.count ?? 0) })
    } catch (error) {
      res.status(500).json({ error: 'Failed to unfollow user', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Réponse à une demande de follow reçue (compte privé) — :username identifie le demandeur,
  // seul le destinataire (moi, req.userId) peut y répondre.
  respondFollowRequest: async (req: AuthRequest, res: Response): Promise<void> => {
    const { username } = req.params
    const { status } = req.body as { status?: unknown }
    const followedId = currentUserId(req)
    if (status !== 'accepted' && status !== 'declined') {
      res.status(400).json({ error: 'Invalid status' })
      return
    }
    try {
      const requester = await findUserByUsername(username)
      if (!requester) {
        res.status(404).json({ error: 'User not found' })
        return
      }
      const { rows } = await pool.query(
        'DELETE FROM follow_requests WHERE follower_id = $1 AND followed_id = $2 RETURNING follower_id',
        [requester.id, followedId]
      )
      if (rows.length === 0) {
        res.status(404).json({ error: 'Follow request not found' })
        return
      }
      // Nettoie la notification "demande de follow" désormais périmée (traitée), qu'elle soit
      // acceptée ou refusée — sinon elle reste affichée indéfiniment à côté de la notif "follow"
      // créée juste après en cas d'acceptation.
      await pool.query(
        "DELETE FROM notifications WHERE recipient_id = $1 AND actor_id = $2 AND type = 'follow_request'",
        [followedId, requester.id]
      )
      if (status === 'accepted') {
        await pool.query(
          `INSERT INTO follows (follower_id, followed_id)
           VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [requester.id, followedId]
        )
        await writeNotification({ recipientId: requester.id, actorId: followedId!, type: 'follow' })
      }
      res.json({ status })
    } catch (error) {
      res.status(500).json({ error: 'Failed to respond to follow request', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Retire un follower de MES abonnés — :username doit être moi, :followerUsername celui qu'on retire.
  removeFollower: async (req: AuthRequest, res: Response): Promise<void> => {
    const { username, followerUsername } = req.params
    const userId = currentUserId(req)
    try {
      const me = await findUserByUsername(username)
      if (!me || me.id !== userId) {
        res.status(403).json({ error: 'Not allowed' })
        return
      }
      const follower = await findUserByUsername(followerUsername!)
      if (!follower) {
        res.status(404).json({ error: 'User not found' })
        return
      }
      await pool.query('DELETE FROM follows WHERE follower_id = $1 AND followed_id = $2', [follower.id, me.id])
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to remove follower', details: error instanceof Error ? error.message : 'Unknown error' })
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
  },

  // Annuaire pour la carte "Gestion des comptes" du board admin — même recherche que `list`
  // (public) mais inclut `isAdmin`, pour griser la suppression des comptes admin côté UI.
  adminListUsers: async (req: AuthRequest, res: Response): Promise<void> => {
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    const limit = Math.min(Math.max(Number(req.query.limit) || EXPLORE_PAGE_SIZE, 1), 100)
    const offset = Math.max(Number(req.query.offset) || 0, 0)

    try {
      const whereParams: string[] = []
      let where = ''
      if (search) {
        whereParams.push(`%${search}%`)
        where = 'WHERE username ILIKE $1 OR display_name ILIKE $1 OR email ILIKE $1'
      }

      const { rows } = await pool.query<{
        username: string
        display_name: string | null
        avatar_url: string | null
        email: string | null
        is_admin: boolean
        plan: string
        premium_until: Date | null
        created_at: Date
        last_seen_at: Date | null
        app_opened_at: Date | null
        push_devices: { ua: string | null; at: string }[]
      }>(
        `SELECT username, display_name, avatar_url, email, is_admin, plan, premium_until, created_at, last_seen_at, app_opened_at,
                (SELECT COALESCE(json_agg(json_build_object('ua', s.user_agent, 'at', s.created_at) ORDER BY s.created_at), '[]'::json)
                   FROM push_subscriptions s WHERE s.user_id = users.id) AS push_devices
           FROM users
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
          isAdmin: r.is_admin,
          isPremium: r.plan === 'premium' && (!r.premium_until || r.premium_until.getTime() > Date.now()),
          premiumUntil: r.plan === 'premium' && r.premium_until ? r.premium_until.toISOString() : null,
          email: r.email ?? undefined,
          createdAt: r.created_at.toISOString(),
          lastSeenAt: r.last_seen_at ? r.last_seen_at.toISOString() : null,
          appOpenedAt: r.app_opened_at ? r.app_opened_at.toISOString() : null,
          // Un abonnement par navigateur : le même téléphone peut compter deux fois (navigateur + app
          // installée), un ancien abonnement ne disparaît qu'au premier envoi refusé (lib/push.ts).
          pushDevices: r.push_devices.map((d) => ({ label: deviceLabel(d.ua), since: new Date(d.at).toISOString() }))
        })),
        total: Number(countRows[0]?.count ?? 0)
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to list users', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Offre du compte connecté : limites, échéance, et période de grâce après la fin d'un premium
  // (bandeau d'alerte, page Premium). Applique au passage une fin de premium échue.
  getMePlan: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = currentUserId(req)
      const plan = await getUserPlan(userId)
      const usedMb = await getUserPhotosUsageMb(userId)
      res.json({ ...plan, usedMb, priceEurPerMonth: PREMIUM_PRICE_EUR_PER_MONTH })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load plan', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Résilier son abonnement (premium jusqu'à la fin de la période en cours) / revenir sur la résiliation.
  // Paiement pas encore branché : seul l'état de l'abonnement change.
  cancelMyPremium: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = currentUserId(req)
      if (userId === null || !(await setPremiumCancelAtPeriodEnd(userId, true))) {
        res.status(400).json({ error: "Aucun abonnement Premium à résilier" })
        return
      }
      res.json({ ...(await getUserPlan(userId)), usedMb: await getUserPhotosUsageMb(userId), priceEurPerMonth: PREMIUM_PRICE_EUR_PER_MONTH })
    } catch (error) {
      res.status(500).json({ error: 'Failed to cancel plan', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  resumeMyPremium: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = currentUserId(req)
      if (userId === null || !(await setPremiumCancelAtPeriodEnd(userId, false))) {
        res.status(400).json({ error: "Aucun abonnement Premium en cours" })
        return
      }
      res.json({ ...(await getUserPlan(userId)), usedMb: await getUserPhotosUsageMb(userId), priceEurPerMonth: PREMIUM_PRICE_EUR_PER_MONTH })
    } catch (error) {
      res.status(500).json({ error: 'Failed to resume plan', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Admin : passer un compte en premium (avec ou sans date de fin) ou le repasser en gratuit (fin du
  // premium aujourd'hui : période de grâce, emails… cf. lib/plans.ts). En attendant le paiement.
  adminSetPlan: async (req: AuthRequest, res: Response): Promise<void> => {
    const { username } = req.params
    const { plan, until } = (req.body ?? {}) as { plan?: string; until?: string | null }
    try {
      const { rows } = await pool.query(
        'SELECT id, username, email, first_name, display_name, plan, premium_until, premium_ended_at, premium_reminder_sent_at, premium_cleanup_at FROM users WHERE username = $1',
        [username]
      )
      const target = rows[0]
      if (!target) {
        res.status(404).json({ error: 'User not found' })
        return
      }
      if (plan === 'premium') {
        const untilDate = until ? new Date(until) : null
        if (untilDate && (Number.isNaN(untilDate.getTime()) || untilDate.getTime() <= Date.now())) {
          res.status(400).json({ error: 'La date de fin doit être dans le futur' })
          return
        }
        await grantPremium(target.id, untilDate)
      } else if (plan === 'free') {
        if (target.plan === 'premium') await endPremium(target, new Date())
      } else {
        res.status(400).json({ error: 'Offre inconnue' })
        return
      }
      res.json(await getUserPlan(target.id))
    } catch (error) {
      res.status(500).json({ error: 'Failed to update plan', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Suppression d'un compte par un admin (board admin). Un admin ne peut pas supprimer un autre
  // compte admin via cette route par sécurité — un compte admin ne peut être supprimé que par
  // lui-même (deleteMe ci-dessus), pour éviter qu'un admin en efface un autre par erreur.
  adminDeleteUser: async (req: AuthRequest, res: Response): Promise<void> => {
    const { username } = req.params
    try {
      const { rows } = await pool.query<{ id: number; is_admin: boolean }>('SELECT id, is_admin FROM users WHERE username = $1', [username])
      const target = rows[0]
      if (!target) {
        res.status(404).json({ error: 'User not found' })
        return
      }
      if (target.is_admin) {
        res.status(403).json({ error: 'Cannot delete an admin account from the admin panel', reason: 'cannot_delete_admin' })
        return
      }

      await deleteUserAccount(target.id)
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete user', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Message libre d'un admin à un compte (board admin) : notification dans sa cloche et sur son
  // téléphone, anonyme (aucun auteur enregistré : le destinataire ne sait pas qui l'envoie).
  adminSendMessage: async (req: AuthRequest, res: Response): Promise<void> => {
    const { username } = req.params
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
    if (!message || message.length > ADMIN_MESSAGE_MAX_LENGTH) {
      res.status(400).json({ error: `Le message doit faire entre 1 et ${ADMIN_MESSAGE_MAX_LENGTH} caractères` })
      return
    }
    try {
      const { rows } = await pool.query<{ id: number }>('SELECT id FROM users WHERE username = $1', [username])
      const target = rows[0]
      if (!target) {
        res.status(404).json({ error: 'User not found' })
        return
      }
      await notify({ recipientId: target.id, actorId: null, type: 'admin_message', meta: { message } })
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to send message', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}

const ADMIN_MESSAGE_MAX_LENGTH = 300
