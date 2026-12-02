import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { computeBadgeCatalog, type BadgeCounts } from './badges.js'
import { feedVisibilityScope } from './ownership.js'
import { visiblePhotoSql } from './photoVisibility.js'

// Nombre de photos "à la une" (au hasard) affichées dans le mini-carrousel de chaque carte
// utilisateur (ExploreUserCard.vue : annuaire Explorer, panneau « Adresses de la communauté »).
const CARD_PHOTOS_LIMIT = 15

export interface UserSummaryRow {
  id: number
  username: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  interests: string
}

export interface UserSummary {
  username: string
  displayName?: string
  avatarUrl?: string
  bio?: string
  interests: string[]
  featuredPhotos: string[]
  badgeCatalog: ReturnType<typeof computeBadgeCatalog>
}

// Contenu d'une carte utilisateur pour une liste de profils, dans l'ordre reçu : vitrine (photos à la
// une publiques, au hasard) et badges, comptés avec la visibilité vue par le visiteur
// (feedVisibilityScope). Une requête groupée par compteur pour toute la liste, pas une par profil.
// `withFeaturedPhotos: false` : sans vitrine (featuredPhotos vide), quand la carte ne l'affiche pas
// (panneau « Adresses de la communauté »).
export async function buildUserSummaries(
  req: AuthRequest,
  rows: UserSummaryRow[],
  { withFeaturedPhotos = true }: { withFeaturedPhotos?: boolean } = {}
): Promise<UserSummary[]> {
  const userIds = rows.map((r) => r.id)
  const featuredPhotosByUser = new Map<number, string[]>()
  const badgeCountsByUser = new Map<number, BadgeCounts>()

  if (userIds.length > 0 && withFeaturedPhotos) {
    // Re-mélangées à chaque chargement (ORDER BY random() sans graine fixe).
    const { rows: photoRows } = await pool.query<{ user_id: number; thumb: string; url: string }>(
      `SELECT user_id, thumb, url FROM (
         SELECT user_id, thumb, url,
           ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY random()) AS rn
         FROM photos
         WHERE user_id = ANY($1) AND "isDisplayedOnHomePage" = true AND visibility = 'public' AND type = 'image'
       ) sub
       WHERE rn <= $2`,
      [userIds, CARD_PHOTOS_LIMIT]
    )
    for (const row of photoRows) {
      const list = featuredPhotosByUser.get(row.user_id) ?? []
      list.push(row.thumb || row.url)
      featuredPhotosByUser.set(row.user_id, list)
    }
  }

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

  return rows.map((r) => ({
    username: r.username,
    displayName: r.display_name ?? undefined,
    avatarUrl: r.avatar_url ?? undefined,
    bio: r.bio ?? undefined,
    interests: JSON.parse(r.interests),
    featuredPhotos: featuredPhotosByUser.get(r.id) ?? [],
    badgeCatalog: computeBadgeCatalog(badgeCountsByUser.get(r.id) ?? { addresses: 0, voyages: 0, geoPhotos: 0, addressLists: 0 })
  }))
}
