import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId, feedVisibilityScope } from '../lib/ownership.js'
import { applyPhotoVisibilityToAlbums, photoLevelSql, publicPhotoSql } from '../lib/photoVisibility.js'
import { rowToVoyage, type VoyageRow } from './voyages.js'
import { canViewAlbumContent } from '../lib/sharedAlbums.js'
import { gridThumbUrlOf, queueGridThumbs, type GridThumbRow } from '../lib/gridThumbs.js'

const SIMILAR_MAX_LIMIT = 48

const DEFAULT_LIMIT = 20
const MAX_LIMIT = 50
const FEED_WINDOW_DAYS = 30
// Nombre minimal de publications affichées au fil, même plus anciennes que FEED_WINDOW_DAYS.
const FEED_MIN_ITEMS = 3
// Photos mises à la une par une même personne à moins de FEED_PHOTO_GROUP_GAP_HOURS d'écart (chaque
// ajout comparé au précédent) : une seule publication au fil, qui remonte à chaque nouvel ajout.
export const FEED_PHOTO_GROUP_GAP_HOURS = 3
const PREVIEW_PHOTOS_LIMIT = 12 // 3 rangées de 4 sur la carte d'un post album (voir ExploreFeedAlbumCard.vue)

function parsePagination(req: AuthRequest): { limit: number; offset: number } {
  const limit = Math.min(Math.max(Number(req.query.limit) || DEFAULT_LIMIT, 1), MAX_LIMIT)
  const offset = Math.max(Number(req.query.offset) || 0, 0)
  return { limit, offset }
}

// Filtres du fil (pastilles d'Explorer) : type de publication et « mes abonnements » (seulement
// les comptes qu'on suit).
export type FeedType = 'all' | 'albums' | 'photos'
export const parseFeedFilters = (query: Record<string, unknown>): { type: FeedType; following: boolean } => ({
  type: query.type === 'albums' || query.type === 'photos' ? query.type : 'all',
  following: query.following === '1' || query.following === 'true'
})

// Recherche par tags : tags demandés (normalisés comme à la saisie : trim + minuscule) et, sans
// tag, graine du tirage au hasard (lettres et chiffres, 32 max ; absente → pas de tirage).
export const parseTagQuery = (query: Record<string, unknown>): { tags: string[]; randomSeed: string | null } => {
  const raw = typeof query.tags === 'string' ? query.tags : ''
  const tags = [...new Set(raw.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))]
  const seed = typeof query.seed === 'string' && /^[a-zA-Z0-9]{1,32}$/.test(query.seed) ? query.seed : null
  return { tags, randomSeed: query.random === '1' || query.random === 'true' ? (seed ?? 'photomap') : null }
}

interface FeedItemRef {
  feed_type: 'album' | 'photo'
  ref_id: number
  sort_ts: string
  // Publication « photos à la une » : toutes ses photos, dans l'ordre d'ajout (ref_id = la 1re).
  group_ids: number[] | null
}

interface FeedAlbumRow extends VoyageRow {
  owner_display_name: string | null
  owner_avatar_url: string | null
}

interface PreviewPhotoRow extends GridThumbRow {
  photo_id: number
  url: string
  thumb: string
  full: string
}

interface FeedPhotoRow {
  id: number
  photo_id: number
  voyage_folder: string
  title: string
  url: string
  thumb: string
  full: string
  tags: string[]
  displayedOnHomePageAt: string | null
  owner_username: string
  owner_display_name: string | null
  owner_avatar_url: string | null
}

// Aperçu d'un album du fil : seulement les photos que le visiteur peut voir (visibilité photo par
// photo, l'album lui-même étant déjà visible).
async function getPreviewPhotos(folder: string, viewerId: number | null): Promise<PreviewPhotoRow[]> {
  const { rows } = await pool.query<PreviewPhotoRow>(
    `SELECT p.id, p.voyage_folder, p.photo_id, p.url, p.thumb, p."full", p.grid_thumb_key, p.grid_thumb_src FROM photos p JOIN voyages v ON v.folder = p.voyage_folder
     WHERE p.voyage_folder = $1 AND ${photoLevelSql('p', 'v', viewerId !== null ? '$2' : null)}
     ORDER BY p."displayOrder" ASC, p.id ASC
     LIMIT ${PREVIEW_PHOTOS_LIMIT}`,
    viewerId !== null ? [folder, viewerId] : [folder]
  )
  queueGridThumbs(rows, true)
  return rows
}

function rowToFeedPhoto(r: FeedPhotoRow) {
  return {
    id: r.photo_id,
    dbId: r.id,
    folder: r.voyage_folder,
    title: r.title,
    url: r.url,
    thumb: r.thumb,
    full: r.full,
    tags: r.tags ?? [],
    displayedOnHomePageAt: r.displayedOnHomePageAt,
    ownerUsername: r.owner_username,
    ownerDisplayName: r.owner_display_name ?? undefined,
    ownerAvatarUrl: r.owner_avatar_url ?? undefined
  }
}

type FeedPhoto = ReturnType<typeof rowToFeedPhoto>

// Publication « photos à la une » : sa 1re photo (titre, tags…) datée du dernier ajout, et toutes
// ses photos (`groupPhotos`) quand il y en a plusieurs. Photo disparue entre-temps : ignorée.
export function feedPhotoPost(ref: Pick<FeedItemRef, 'ref_id' | 'group_ids' | 'sort_ts'>, photosById: Map<number, FeedPhoto>) {
  const photos = (ref.group_ids ?? [ref.ref_id]).map((id) => photosById.get(id)).filter((p): p is FeedPhoto => !!p)
  const first = photos[0]
  if (!first) return null
  const last = photos[photos.length - 1]!
  return {
    feedType: 'photo' as const,
    ...first,
    displayedOnHomePageAt: last.displayedOnHomePageAt ?? first.displayedOnHomePageAt,
    ...(photos.length > 1 && { groupPhotos: photos })
  }
}

export const feedRoutes = {
  // Fil d'actualité de la page Explorer : derniers albums publiés ET dernières photos mises à la
  // une, tous propriétaires confondus, mélangés dans un seul flux trié par ordre chronologique pur
  // (pas de regroupement par type — un album peut être suivi de plusieurs photos, puis d'un autre
  // album...). Même règle de visibilité que partout ailleurs (public + son propre contenu +
  // "followers" des comptes qu'on suit), voir feedVisibilityScope(). Fenêtre glissante de 30 jours,
  // élargie si besoin pour toujours montrer au moins les FEED_MIN_ITEMS dernières publications.
  //
  // La pagination correcte d'un flux mêlant deux tables nécessite un tri fait en base sur
  // l'ensemble combiné (impossible de paginer indépendamment deux listes puis les merger
  // côté client au-delà de la première page, sous peine de trous/doublons) : on récupère d'abord,
  // via UNION ALL, la page d'identifiants { type, id, date de tri } déjà triée/paginée, puis on
  // va chercher le détail complet de chaque item (deux requêtes ciblées par lot d'ids plutôt
  // qu'un JOIN complexe), et on ré-assemble dans l'ordre d'origine.
  getFeed: async (req: AuthRequest, res: Response): Promise<void> => {
    const { limit, offset } = parsePagination(req)
    try {
      // feedVisibilityScope() renvoie soit une clause sans placeholder + params:[] (visiteur
      // anonyme), soit une clause référençant $1 + params:[viewerId] (connecté) — les deux appels
      // ci-dessous partagent le même req donc sont toujours dans le même cas l'un que l'autre :
      // visibilityParams (0 ou 1 élément) s'applique aux deux clauses à la fois, LIMIT/OFFSET
      // prennent la suite ($1/$2 ou $2/$3 selon le cas).
      const { where: albumWhere, params: visibilityParams } = await feedVisibilityScope(req, 'v')
      const { type, following } = parseFeedFilters(req.query as Record<string, unknown>)
      // « Mes abonnements » : $1 = le visiteur (toujours connecté ici, cf. verifyToken sur /api/feed).
      const followingOnly = following && visibilityParams.length > 0
      const albumFollowing = followingOnly ? 'AND v.user_id IN (SELECT followed_id FROM follows WHERE follower_id = $1)' : ''
      const photoFollowing = followingOnly ? 'AND p.user_id IN (SELECT followed_id FROM follows WHERE follower_id = $1)' : ''
      const albumBranch = `(SELECT 'album'::text AS feed_type, v.id AS ref_id, v.created_at AS sort_ts, NULL::int[] AS group_ids
           FROM voyages v
           WHERE ${albumWhere} AND NOT v."hiddenFromFeed" ${albumFollowing})`
      // Photos à la une regroupées par personne : une nouvelle publication commence quand l'ajout
      // précédent date de plus de FEED_PHOTO_GROUP_GAP_HOURS (new_group = 1), `grp` les numérote.
      // Datée du dernier ajout ; identifiée par sa 1re photo (stable quand la publication grandit).
      const photoBranch = `(SELECT 'photo'::text AS feed_type, (ARRAY_AGG(g.id ORDER BY g.ts, g.id))[1] AS ref_id,
             MAX(g.ts) AS sort_ts, ARRAY_AGG(g.id ORDER BY g.ts, g.id) AS group_ids
           FROM (
             SELECT s.*, SUM(s.new_group) OVER (PARTITION BY s.user_id ORDER BY s.ts, s.id) AS grp
             FROM (
               SELECT p.id, p.user_id, p."displayedOnHomePageAt" AS ts,
                 CASE WHEN p."displayedOnHomePageAt" - LAG(p."displayedOnHomePageAt") OVER (PARTITION BY p.user_id ORDER BY p."displayedOnHomePageAt", p.id)
                   <= INTERVAL '${FEED_PHOTO_GROUP_GAP_HOURS} hours' THEN 0 ELSE 1 END AS new_group
               FROM photos p JOIN voyages pv ON pv.folder = p.voyage_folder
               WHERE p."isDisplayedOnHomePage" = TRUE AND p."displayedOnHomePageAt" IS NOT NULL AND NOT p."hiddenFromFeed"
                 AND ${publicPhotoSql('p', 'pv')} ${photoFollowing}
             ) s
           ) g
           GROUP BY g.user_id, g.grp)`
      const eligibleSql = type === 'albums' ? albumBranch : type === 'photos' ? photoBranch : `${albumBranch}
          UNION ALL
          ${photoBranch}`
      // Photos seules, sans « Mes abonnements » : la requête ne cite pas le visiteur ($1, photos
      // publiques seulement). L'envoyer quand même fait échouer la requête (PostgreSQL ne peut pas
      // typer un paramètre jamais utilisé) : il n'est envoyé que s'il apparaît.
      const queryParams = type === 'photos' && !followingOnly ? [] : visibilityParams

      // `eligible` : tout ce qui pourrait figurer au fil (sans limite de date). `cutoff` : début de
      // la fenêtre, normalement il y a FEED_WINDOW_DAYS jours, mais reculé jusqu'à la date de la
      // FEED_MIN_ITEMS-ième publication la plus récente si elle est plus ancienne — un fil sans
      // activité récente montre ainsi quand même les dernières publications plutôt qu'être vide.
      // Moins de FEED_MIN_ITEMS publications en tout : pas de limite (-infinity).
      const feedCte = `
        WITH eligible AS (
          ${eligibleSql}
        ),
        cutoff AS (
          SELECT LEAST(
            NOW()::timestamp - INTERVAL '${FEED_WINDOW_DAYS} days',
            COALESCE(
              (SELECT sort_ts FROM eligible ORDER BY sort_ts DESC, ref_id DESC OFFSET ${FEED_MIN_ITEMS - 1} LIMIT 1),
              '-infinity'::timestamp
            )
          ) AS ts
        ),
        feed AS (
          SELECT * FROM eligible WHERE sort_ts >= (SELECT ts FROM cutoff)
        )`

      const { rows: countRows } = await pool.query<{ total: string }>(
        `${feedCte} SELECT COUNT(*) AS total FROM feed`,
        queryParams
      )
      const total = Number(countRows[0]?.total ?? 0)

      const limitPlaceholder = `$${queryParams.length + 1}`
      const offsetPlaceholder = `$${queryParams.length + 2}`
      const { rows: refs } = await pool.query<FeedItemRef>(
        `${feedCte}
         SELECT feed_type, ref_id, sort_ts, group_ids FROM feed
         ORDER BY sort_ts DESC, ref_id DESC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        [...queryParams, limit, offset]
      )

      const albumIds = refs.filter((r) => r.feed_type === 'album').map((r) => r.ref_id)
      const photoIds = refs.filter((r) => r.feed_type === 'photo').flatMap((r) => r.group_ids ?? [r.ref_id])

      const albumsById = new Map<number, unknown>()
      const photosById = new Map<number, FeedPhoto>()

      if (albumIds.length > 0) {
        const { rows } = await pool.query<FeedAlbumRow>(
          `SELECT v.*, (SELECT COUNT(*) FROM photos WHERE photos.voyage_folder = v.folder) AS photo_count,
                  u.username AS owner_username, u.display_name AS owner_display_name, u.avatar_url AS owner_avatar_url
           FROM voyages v
           JOIN users u ON u.id = v.user_id
           WHERE v.id = ANY($1::int[])`,
          [albumIds]
        )
        // Nombre de photos et couverture limités à ce que le visiteur peut voir
        await applyPhotoVisibilityToAlbums(rows, req)
        await Promise.all(
          rows.map(async (r) => {
            albumsById.set(r.id, {
              ...rowToVoyage(r),
              ownerUsername: r.owner_username,
              ownerDisplayName: r.owner_display_name ?? undefined,
              ownerAvatarUrl: r.owner_avatar_url ?? undefined,
              previewPhotos: (await getPreviewPhotos(r.folder, currentUserId(req))).map((p) => {
                // Miniature 400 px pour les petites cases à côté de la couverture.
                const gridThumb = gridThumbUrlOf(p)
                return { id: p.photo_id, url: p.url, thumb: p.thumb, full: p.full, ...(gridThumb && { gridThumb }) }
              })
            })
          })
        )
      }

      if (photoIds.length > 0) {
        const { rows } = await pool.query<FeedPhotoRow>(
          `SELECT p.id, p.photo_id, p.voyage_folder, p.title, p.url, p.thumb, p."full", p.tags, p."displayedOnHomePageAt",
                  u.username AS owner_username, u.display_name AS owner_display_name, u.avatar_url AS owner_avatar_url
           FROM photos p
           JOIN users u ON u.id = p.user_id
           WHERE p.id = ANY($1::int[])`,
          [photoIds]
        )
        for (const r of rows) {
          photosById.set(r.id, rowToFeedPhoto(r))
        }
      }

      const items = refs
        .map((ref) => {
          if (ref.feed_type === 'album') {
            const album = albumsById.get(ref.ref_id)
            return album ? { feedType: ref.feed_type, ...album } : null
          }
          return feedPhotoPost(ref, photosById)
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)

      res.json({ items, total })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load feed', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Exploration par thème : TOUTE photo (plus seulement celles à la une, depuis l'ouverture du tag
  // à toute photo) visible par le viewer (même règle de visibilité que le fil) portant TOUS les
  // tags demandés (combinaison, pas juste un seul) — pas de fenêtre de 30 jours ici contrairement au
  // fil, l'idée est de retrouver toutes les photos d'un thème, pas seulement les récentes. `tags`
  // reçu en query en une seule chaîne séparée par des virgules (`?tags=mer,montagne`), chaque tag
  // normalisé comme à la saisie (ModalPhotoTags.vue : trim + minuscule). Matché via l'opérateur de
  // containment jsonb (`@>`) : comme tous les tags stockés sont déjà normalisés en minuscule à
  // l'écriture, une seule comparaison de tableaux suffit — pas besoin d'un `EXISTS` par tag demandé.
  // `tags` est une colonne `jsonb` native avec index GIN (voir initDb) : sans ça, ce containment
  // tournerait en scan séquentiel sur toute la table à chaque recherche.
  getByTag: async (req: AuthRequest, res: Response): Promise<void> => {
    const { tags, randomSeed } = parseTagQuery(req.query)
    const { limit, offset } = parsePagination(req)
    // Sans tag : photos taguées au hasard, tous thèmes confondus (onglet Thème d'Explorer par
    // défaut). Ordre tiré d'une graine choisie par le navigateur : stable d'une page à l'autre
    // (défilement infini sans doublon ni trou), différent à chaque visite.
    if (tags.length === 0) {
      if (!randomSeed) {
        res.json({ photos: [], total: 0 })
        return
      }
      try {
        const { rows } = await pool.query<FeedPhotoRow & { total_count: string }>(
          `SELECT p.id, p.photo_id, p.voyage_folder, p.title, p.url, p.thumb, p."full", p.tags, p."displayedOnHomePageAt",
                  u.username AS owner_username, u.display_name AS owner_display_name, u.avatar_url AS owner_avatar_url,
                  COUNT(*) OVER() AS total_count
           FROM photos p
           JOIN voyages pv ON pv.folder = p.voyage_folder
           JOIN users u ON u.id = p.user_id
           WHERE ${publicPhotoSql('p', 'pv')}
             AND jsonb_typeof(p.tags) = 'array'
             AND p.tags <> '[]'::jsonb
           ORDER BY md5(p.id::text || $1), p.id
           LIMIT $2 OFFSET $3`,
          [randomSeed, limit, offset]
        )
        res.json({ photos: rows.map(rowToFeedPhoto), total: rows[0] ? Number(rows[0].total_count) : 0 })
      } catch (error) {
        res.status(500).json({ error: 'Failed to load random tagged photos', details: error instanceof Error ? error.message : 'Unknown error' })
      }
      return
    }
    try {
      // Vue communautaire : photos publiques d'albums publics seulement (cf. lib/photoVisibility.ts)
      const photoWhere = publicPhotoSql('p', 'pv')
      const visibilityParams: unknown[] = []
      const tagsPlaceholder = '$1'
      const limitPlaceholder = '$2'
      const offsetPlaceholder = '$3'
      const { rows } = await pool.query<FeedPhotoRow & { total_count: string }>(
        `SELECT p.id, p.photo_id, p.voyage_folder, p.title, p.url, p.thumb, p."full", p.tags, p."displayedOnHomePageAt",
                u.username AS owner_username, u.display_name AS owner_display_name, u.avatar_url AS owner_avatar_url,
                COUNT(*) OVER() AS total_count
         FROM photos p
         JOIN voyages pv ON pv.folder = p.voyage_folder
         JOIN users u ON u.id = p.user_id
         WHERE ${photoWhere}
           AND p.tags @> ${tagsPlaceholder}::jsonb
         ORDER BY p."displayedOnHomePageAt" DESC NULLS LAST, p.id DESC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        [...visibilityParams, JSON.stringify(tags), limit, offset]
      )
      res.json({ photos: rows.map(rowToFeedPhoto), total: rows[0] ? Number(rows[0].total_count) : 0 })
    } catch (error) {
      res.status(500).json({ error: 'Failed to search photos by tag', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Photos similaires (visualiseur « découverte ») : photos publiques ayant au moins un tag en commun
  // avec la photo, celles qui en partagent le plus d'abord (puis les plus récemment mises à la une).
  // La photo de départ doit être visible de la personne (ses tags ne fuitent pas sinon).
  getSimilar: async (req: AuthRequest, res: Response): Promise<void> => {
    const photoId = Number(req.params.id)
    if (!Number.isInteger(photoId)) {
      res.status(400).json({ error: 'Invalid photo id' })
      return
    }
    const requested = Number(req.query.limit)
    const limit = Number.isInteger(requested) && requested > 0 ? Math.min(requested, SIMILAR_MAX_LIMIT) : 24
    try {
      const { rows: source } = await pool.query<{ tags: unknown }>('SELECT tags FROM photos WHERE id = $1', [photoId])
      if (!source[0] || !(await canViewAlbumContent('photo', photoId, req))) {
        res.status(404).json({ error: 'Photo not found' })
        return
      }
      const tags = Array.isArray(source[0].tags) ? source[0].tags.filter((t): t is string => typeof t === 'string') : []
      if (tags.length === 0) {
        res.json({ photos: [] })
        return
      }
      const { rows } = await pool.query<FeedPhotoRow & { shared_tags: string }>(
        `SELECT p.id, p.photo_id, p.voyage_folder, p.title, p.url, p.thumb, p."full", p.tags, p."displayedOnHomePageAt",
                u.username AS owner_username, u.display_name AS owner_display_name, u.avatar_url AS owner_avatar_url,
                (SELECT COUNT(*) FROM jsonb_array_elements_text(p.tags) t WHERE t = ANY($2::text[])) AS shared_tags
         FROM photos p
         JOIN voyages pv ON pv.folder = p.voyage_folder
         JOIN users u ON u.id = p.user_id
         WHERE ${publicPhotoSql('p', 'pv')}
           AND p.id <> $1
           AND jsonb_typeof(p.tags) = 'array'
           AND p.tags ?| $2::text[]
         ORDER BY shared_tags DESC, p."displayedOnHomePageAt" DESC NULLS LAST, p.id DESC
         LIMIT $3`,
        [photoId, tags, limit]
      )
      res.json({ photos: rows.map((row) => ({ ...rowToFeedPhoto(row), sharedTagCount: Number(row.shared_tags) })) })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load similar photos', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Points légers pour le globe de la communauté (Explorer) : uniquement de quoi placer un
  // marqueur (coordonnées + de quoi retrouver la photo au clic), pas le détail complet — celui-ci
  // n'est récupéré qu'au clic sur un point (voir loadPhotosFromFolder côté frontend), pour ne
  // jamais télécharger l'image ou l'EXIF de milliers de photos d'un coup. Pas de pagination
  // (chargé en un seul appel), juste un plafond défensif.
  getCommunityPhotoPoints: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      // Vue communautaire : photos publiques d'albums publics seulement (cf. lib/photoVisibility.ts)
      const photoWhere = publicPhotoSql('p', 'pv')
      const { rows } = await pool.query<{
        id: number
        db_id: number
        folder: string
        latitude: number
        longitude: number
        owner_username: string
        owner_display_name: string | null
        owner_avatar_url: string | null
        url: string
        grid_thumb_key: string | null
        grid_thumb_src: string | null
      }>(
        `SELECT p.photo_id AS id, p.id AS db_id, p.voyage_folder AS folder, p.latitude, p.longitude, p.url, p.grid_thumb_key, p.grid_thumb_src,
                u.username AS owner_username, u.display_name AS owner_display_name, u.avatar_url AS owner_avatar_url
         FROM photos p
         JOIN voyages pv ON pv.folder = p.voyage_folder
         JOIN users u ON u.id = p.user_id
         WHERE p.type = 'image' AND p.latitude != 0 AND p.longitude != 0 AND ${photoWhere}
         LIMIT 20000`
      )
      res.json(
        rows.map((r) => ({
          id: r.id,
          dbId: r.db_id,
          folder: r.folder,
          latitude: r.latitude,
          longitude: r.longitude,
          ownerUsername: r.owner_username,
          ownerDisplayName: r.owner_display_name ?? undefined,
          ownerAvatarUrl: r.owner_avatar_url ?? undefined,
          // Vignette de la carte communautaire : miniature 400 px, sinon la photo le temps qu'elle existe
          imageUrl: gridThumbUrlOf({ ...r, voyage_folder: r.folder }) || r.url || undefined
        }))
      )
    } catch (error) {
      res.status(500).json({ error: 'Failed to load community photo points', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
