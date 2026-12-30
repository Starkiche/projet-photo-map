import type { Response } from 'express'
import pool from '../db.js'
import { checkNewAwards } from '../lib/awards.js'
import type { AuthRequest } from '../middleware/auth.js'
import { canMutate, currentUserId, isFollowing } from '../lib/ownership.js'
import { rowToAddress, type AddressRow } from './addresses.js'
import { queueAddressThumbs } from '../lib/addressThumbs.js'
import { isSamePlace } from '../lib/addressDuplicates.js'
import { notify } from '../lib/sharedAlbums.js'

const DEFAULT_LIMIT = 20
const MAX_LIMIT = 50

function parsePagination(req: AuthRequest): { limit: number; offset: number } {
  const limit = Math.min(Math.max(Number(req.query.limit) || DEFAULT_LIMIT, 1), MAX_LIMIT)
  const offset = Math.max(Number(req.query.offset) || 0, 0)
  return { limit, offset }
}

// Tri de la page Explorer › Adresses de la communauté : plus récentes (défaut), plus likées, plus
// fournies (le plus d'adresses), récemment enrichies (dernière adresse ajoutée).
const BROWSE_SORTS = {
  recent: 'al.created_at DESC, al.id DESC',
  likes: 'like_count DESC, al.created_at DESC, al.id DESC',
  items: 'item_count DESC, al.created_at DESC, al.id DESC',
  // Expression complète (un alias du SELECT n'est pas utilisable dans une expression d'ORDER BY).
  active: 'COALESCE((SELECT MAX(created_at) FROM address_list_items WHERE list_id = al.id), al.created_at) DESC, al.id DESC'
} as const
type BrowseSort = keyof typeof BROWSE_SORTS
export const parseBrowseSort = (value: unknown): BrowseSort =>
  typeof value === 'string' && value in BROWSE_SORTS ? (value as BrowseSort) : 'recent'

function parseContributionScope(value: unknown): 'everyone' | 'followers' {
  return value === 'followers' ? 'followers' : 'everyone'
}

interface AddressListRow {
  id: number
  user_id: number
  title: string
  description: string
  contribution_scope: string
  default_zoom: number | null
  created_at: string
  creator_username: string
  creator_display_name: string | null
  creator_avatar_url: string | null
  item_count: string
  like_count: string
}

interface AddressListBrowseRow extends AddressListRow {
  total_count: string
}

function rowToBrowseItem(r: AddressListRow) {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    contributionScope: r.contribution_scope,
    defaultZoom: r.default_zoom ?? undefined,
    creatorUsername: r.creator_username,
    creatorDisplayName: r.creator_display_name ?? undefined,
    creatorAvatarUrl: r.creator_avatar_url ?? undefined,
    itemCount: Number(r.item_count),
    likeCount: Number(r.like_count),
    createdAt: r.created_at
  }
}

// Aperçu d'une liste pour sa carte (Explorer › Listes) : photos de quelques adresses, lieux et types
// les plus présents, contributeurs. Calculé à partir des adresses de la page de listes affichée.
export interface AddressListPreview {
  coverPhotos: string[]
  places: { name: string; country: string; count: number }[]
  typeCounts: { type: string; count: number }[]
  contributors: { username: string; displayName?: string; avatarUrl?: string }[]
  contributorCount: number
}

interface PreviewRow {
  list_id: number
  mainPicSrc: string
  pic_thumbs?: Record<string, string | null> | null
  typeOfAdress: string
  country: string
  city: string | null
  username: string
  display_name: string | null
  avatar_url: string | null
}

const COVER_PHOTOS = 4
const PREVIEW_PLACES = 2
const PREVIEW_TYPES = 4
const PREVIEW_CONTRIBUTORS = 3

const topCounts = <T>(values: T[], key: (v: T) => string): { value: T; count: number }[] => {
  const counts = new Map<string, { value: T; count: number }>()
  for (const v of values) {
    const k = key(v)
    const entry = counts.get(k)
    if (entry) entry.count++
    else counts.set(k, { value: v, count: 1 })
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)
}

export const buildListPreview = (rows: PreviewRow[]): AddressListPreview => {
  const photos = [...new Set(rows.map((r) => r.pic_thumbs?.[r.mainPicSrc] || r.mainPicSrc).filter(Boolean))]
  // Lieu = ville si renseignée, sinon pays.
  const places = topCounts(
    rows.map((r) => ({ name: r.city?.trim() || r.country, country: r.country })),
    (p) => p.name.toLowerCase()
  )
  const types = topCounts(
    rows.flatMap((r) => {
      try {
        const parsed = JSON.parse(r.typeOfAdress) as unknown
        return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === 'string') : []
      } catch {
        return []
      }
    }),
    (t) => t
  )
  const contributors = topCounts(rows, (r) => r.username)
  return {
    coverPhotos: photos.slice(0, COVER_PHOTOS),
    places: places.slice(0, PREVIEW_PLACES).map((p) => ({ ...p.value, count: p.count })),
    typeCounts: types.slice(0, PREVIEW_TYPES).map((t) => ({ type: t.value, count: t.count })),
    contributors: contributors.slice(0, PREVIEW_CONTRIBUTORS).map(({ value: r }) => ({
      username: r.username,
      displayName: r.display_name ?? undefined,
      avatarUrl: r.avatar_url ?? undefined
    })),
    contributorCount: contributors.length
  }
}

async function loadListPreviews(listIds: number[]): Promise<Map<number, AddressListPreview>> {
  const previews = new Map<number, AddressListPreview>()
  if (!listIds.length) return previews
  // Adresses les plus likées d'abord (même ordre que le détail de la liste) : les photos de
  // couverture sont celles de ses meilleures adresses.
  const { rows } = await pool.query<PreviewRow>(
    `SELECT ali.list_id, a."mainPicSrc", a.pic_thumbs, a."typeOfAdress", a.country, a.city,
            u.username, u.display_name, u.avatar_url
     FROM address_list_items ali
     JOIN addresses a ON a.id = ali.address_id
     JOIN users u ON u.id = ali.added_by
     LEFT JOIN (SELECT target_id, COUNT(*) AS like_count FROM likes WHERE target_type = 'address' GROUP BY target_id) lc
       ON lc.target_id = a.id
     WHERE ali.list_id = ANY($1::int[])
     ORDER BY COALESCE(lc.like_count, 0) DESC, ali.id ASC`,
    [listIds]
  )
  for (const id of listIds) previews.set(id, buildListPreview(rows.filter((r) => r.list_id === id)))
  return previews
}

interface AddressListItemRow extends AddressRow {
  item_id: number
  added_by_username: string
  added_by_display_name: string | null
  added_by_avatar_url: string | null
  like_count: string
}

// Explorer › Adresses de la communauté : une page de listes, triée et filtrée (cf. browse).
export async function browseLists(req: AuthRequest, res: Response): Promise<void> {
  const { limit, offset } = parsePagination(req)
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  const sort = parseBrowseSort(req.query.sort)
  const where = search ? 'WHERE al.title ILIKE $1' : ''
  const whereParams = search ? [`%${search}%`] : []
  const { rows } = await pool.query<AddressListBrowseRow>(
    `SELECT al.id, al.user_id, al.title, al.description, al.contribution_scope, al.default_zoom, al.created_at,
            u.username AS creator_username, u.display_name AS creator_display_name, u.avatar_url AS creator_avatar_url,
            (SELECT COUNT(*) FROM address_list_items WHERE list_id = al.id) AS item_count,
            COALESCE(lc.like_count, 0) AS like_count,
            COUNT(*) OVER() AS total_count
     FROM address_lists al
     JOIN users u ON u.id = al.user_id
     LEFT JOIN (SELECT target_id, COUNT(*) AS like_count FROM likes WHERE target_type = 'list' GROUP BY target_id) lc
       ON lc.target_id = al.id
     ${where}
     ORDER BY ${BROWSE_SORTS[sort]}
     LIMIT $${whereParams.length + 1} OFFSET $${whereParams.length + 2}`,
    [...whereParams, limit, offset]
  )
  const previews = await loadListPreviews(rows.map((r) => r.id))
  res.json({
    items: rows.map((r) => ({ ...rowToBrowseItem(r), preview: previews.get(r.id) })),
    total: rows[0] ? Number(rows[0].total_count) : 0
  })
}

// Une adresse ajoutée à une liste garde son propriétaire d'origine (celui qui l'a ajoutée) — les
// listes référencent des adresses existantes du répertoire personnel de chacun, elles n'en sont
// jamais propriétaires. isOwnProfile côté frontend (AdresseCardSidebar.vue) doit donc être calculé
// par adresse sélectionnée à partir de `addedByUsername`, pas une seule fois pour toute la page.
export const addressListsRoutes = {
  create: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const { title, description, contributionScope } = req.body as { title?: unknown; description?: unknown; contributionScope?: unknown }
    if (typeof title !== 'string' || !title.trim()) {
      res.status(400).json({ error: 'Le titre est requis' })
      return
    }
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO address_lists (title, description, user_id, contribution_scope)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [title.trim(), typeof description === 'string' ? description.trim() : '', userId, parseContributionScope(contributionScope)]
    )
    const newId = rows[0]!.id
    res.status(201).json({ id: newId })
  },

  // Toutes les listes, triées selon `sort` (cf. BROWSE_SORTS, plus récentes par défaut) —
  // pas de fenêtre temporelle contrairement au fil d'actualité, une liste utile reste utile.
  // `search` (optionnel) filtre par titre, même motif ILIKE que la recherche d'utilisateurs (users.ts).
  browse: async (req: AuthRequest, res: Response): Promise<void> => {
    // Express 4 ne capte pas les erreurs async : sans ce try, une erreur SQL fait tomber le serveur.
    try {
      await browseLists(req, res)
    } catch (error) {
      console.error('[address-lists] browse', error)
      if (!res.headersSent) res.status(500).json({ error: 'Erreur lors du chargement des listes' })
    }
  },

  // Pas de canView() ici : une liste est toujours visible par tout le monde, par construction (pas
  // de colonne visibility). canContribute reflète le droit d'AJOUTER une adresse (voir addItem).
  getById: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query<AddressListRow>(
      `SELECT al.*, u.username AS creator_username, u.display_name AS creator_display_name, u.avatar_url AS creator_avatar_url,
              (SELECT COUNT(*) FROM address_list_items WHERE list_id = al.id) AS item_count,
              COALESCE((SELECT COUNT(*) FROM likes WHERE target_type = 'list' AND target_id = al.id), 0) AS like_count
       FROM address_lists al
       JOIN users u ON u.id = al.user_id
       WHERE al.id = $1`,
      [parseInt(id)]
    )
    const list = rows[0]
    if (!list) {
      res.status(404).json({ error: 'Liste introuvable' })
      return
    }
    const userId = currentUserId(req)
    const isOwner = userId !== null && userId === list.user_id
    const canContribute =
      isOwner ||
      (userId !== null &&
        (list.contribution_scope === 'everyone' || (list.contribution_scope === 'followers' && (await isFollowing(userId, list.user_id)))))
    res.json({ ...rowToBrowseItem(list), isOwner, canContribute })
  },

  // PATCH générique pour les réglages d'une liste dont le créateur est propriétaire : description
  // et/ou zoom par défaut de la carte. Chaque champ n'est mis à jour que s'il est fourni, pour
  // permettre à l'appelant de n'en modifier qu'un seul sans écraser l'autre.
  update: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { description, defaultZoom } = req.body as { description?: unknown; defaultZoom?: unknown }
    if (description === undefined && defaultZoom === undefined) {
      res.status(400).json({ error: 'Aucune modification fournie' })
      return
    }
    if (description !== undefined && typeof description !== 'string') {
      res.status(400).json({ error: 'description invalide' })
      return
    }
    if (defaultZoom !== undefined && (typeof defaultZoom !== 'number' || !Number.isFinite(defaultZoom))) {
      res.status(400).json({ error: 'defaultZoom invalide' })
      return
    }
    const { rows } = await pool.query<{ user_id: number; description: string; default_zoom: number | null }>(
      'SELECT user_id, description, default_zoom FROM address_lists WHERE id = $1',
      [parseInt(id)]
    )
    if (!rows[0]) {
      res.status(404).json({ error: 'Liste introuvable' })
      return
    }
    if (!canMutate(rows[0], req)) {
      res.status(403).json({ error: 'Not allowed to modify this list' })
      return
    }
    const nextDescription = typeof description === 'string' ? description.trim() : rows[0].description
    const nextDefaultZoom = typeof defaultZoom === 'number' ? Math.round(defaultZoom) : rows[0].default_zoom
    await pool.query('UPDATE address_lists SET description = $1, default_zoom = $2 WHERE id = $3', [nextDescription, nextDefaultZoom, parseInt(id)])
    res.json({ success: true })
  },

  remove: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query<{ user_id: number }>('SELECT user_id FROM address_lists WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Liste introuvable' })
      return
    }
    if (!canMutate(rows[0], req)) {
      res.status(403).json({ error: 'Not allowed to delete this list' })
      return
    }
    await pool.query('DELETE FROM address_lists WHERE id = $1', [parseInt(id)])
    res.json({ success: true })
  },

  listItems: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows: listRows } = await pool.query('SELECT 1 FROM address_lists WHERE id = $1', [parseInt(id)])
    if (!listRows[0]) {
      res.status(404).json({ error: 'Liste introuvable' })
      return
    }
    const { rows } = await pool.query<AddressListItemRow>(
      `SELECT ali.id AS item_id, a.*,
              u.username AS added_by_username, u.display_name AS added_by_display_name, u.avatar_url AS added_by_avatar_url,
              COALESCE(lc.like_count, 0) AS like_count
       FROM address_list_items ali
       JOIN addresses a ON a.id = ali.address_id
       JOIN users u ON u.id = ali.added_by
       LEFT JOIN (SELECT target_id, COUNT(*) AS like_count FROM likes WHERE target_type = 'address' GROUP BY target_id) lc
         ON lc.target_id = a.id
       WHERE ali.list_id = $1
       ORDER BY like_count DESC, ali.id ASC`,
      [parseInt(id)]
    )
    queueAddressThumbs(rows)
    res.json(
      rows.map((r) => ({
        itemId: r.item_id,
        address: rowToAddress(r),
        addedByUsername: r.added_by_username,
        addedByDisplayName: r.added_by_display_name ?? undefined,
        addedByAvatarUrl: r.added_by_avatar_url ?? undefined,
        likeCount: Number(r.like_count)
      }))
    )
  },

  // On ne peut ajouter que ses PROPRES adresses (répertoire personnel) — pas n'importe quelle
  // adresse publique d'un autre utilisateur, pour éviter qu'une liste ne devienne un moyen
  // détourné de republier le contenu de quelqu'un d'autre sans son accord.
  addItem: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const { id } = req.params
    const listId = parseInt(id)
    const addressId = Number((req.body as { addressId?: unknown }).addressId)
    if (!Number.isFinite(addressId)) {
      res.status(400).json({ error: 'addressId invalide' })
      return
    }

    const { rows: listRows } = await pool.query<{ user_id: number; contribution_scope: string }>(
      'SELECT user_id, contribution_scope FROM address_lists WHERE id = $1',
      [listId]
    )
    const list = listRows[0]
    if (!list) {
      res.status(404).json({ error: 'Liste introuvable' })
      return
    }

    const { rows: addressRows } = await pool.query<{
      user_id: number | null
      title: string
      latitude: number
      longitude: number
      googleMapsLink: string | null
    }>('SELECT user_id, title, latitude, longitude, "googleMapsLink" FROM addresses WHERE id = $1', [addressId])
    const address = addressRows[0]
    if (!address) {
      res.status(404).json({ error: 'Adresse introuvable' })
      return
    }
    if (address.user_id !== userId) {
      res.status(403).json({ error: 'Vous ne pouvez ajouter que vos propres adresses' })
      return
    }

    const isOwner = list.user_id === userId
    const canContribute =
      isOwner || list.contribution_scope === 'everyone' || (list.contribution_scope === 'followers' && (await isFollowing(userId, list.user_id)))
    if (!canContribute) {
      res.status(403).json({ error: "Vous ne pouvez pas ajouter d'adresse à cette liste" })
      return
    }

    // Même lieu déjà ajouté par quelqu'un (sa propre fiche du même endroit) : refusé (cf. addressDuplicates.ts).
    const { rows: existing } = await pool.query<{
      title: string
      latitude: number
      longitude: number
      googleMapsLink: string | null
      username: string
      display_name: string | null
    }>(
      `SELECT a.title, a.latitude, a.longitude, a."googleMapsLink", u.username, u.display_name
       FROM address_list_items ali
       JOIN addresses a ON a.id = ali.address_id
       JOIN users u ON u.id = ali.added_by
       WHERE ali.list_id = $1`,
      [listId]
    )
    const duplicate = existing.find((e) => isSamePlace(e, address))
    if (duplicate) {
      res.status(409).json({
        error: `« ${duplicate.title} » est déjà dans la liste (ajoutée par ${duplicate.display_name || duplicate.username}).`,
        reason: 'duplicate_place'
      })
      return
    }

    const { rows: inserted } = await pool.query<{ id: number }>(
      `INSERT INTO address_list_items (list_id, address_id, added_by) VALUES ($1, $2, $3)
       ON CONFLICT (list_id, address_id) DO NOTHING RETURNING id`,
      [listId, addressId, userId]
    )
    if (!inserted[0]) {
      res.status(409).json({ error: 'Cette adresse est déjà dans la liste.' })
      return
    }
    void checkNewAwards(currentUserId(req))
    res.status(201).json({ itemId: inserted[0].id })
  },

  // Autorisé pour celui qui a ajouté l'adresse, OU le créateur de la liste (modération), OU un
  // admin — règle validée explicitement avec l'utilisateur avant implémentation.
  removeItem: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const { id, itemId } = req.params
    const { rows } = await pool.query<{ added_by: number; list_owner: number; address_title: string }>(
      `SELECT ali.added_by, al.user_id AS list_owner, a.title AS address_title
       FROM address_list_items ali
       JOIN address_lists al ON al.id = ali.list_id
       JOIN addresses a ON a.id = ali.address_id
       WHERE ali.id = $1 AND ali.list_id = $2`,
      [parseInt(itemId), parseInt(id)]
    )
    const item = rows[0]
    if (!item) {
      res.status(404).json({ error: 'Adresse introuvable dans cette liste' })
      return
    }
    if (item.added_by !== userId && item.list_owner !== userId && !req.isAdmin) {
      res.status(403).json({ error: 'Non autorisé à retirer cette adresse' })
      return
    }
    await pool.query('DELETE FROM address_list_items WHERE id = $1', [parseInt(itemId)])
    // Adresse de quelqu'un d'autre retirée (par le créateur de la liste ou un admin) : il est prévenu.
    if (item.added_by !== userId) {
      await notify({
        recipientId: item.added_by,
        actorId: userId,
        type: 'address_list_item_removed',
        targetType: 'list',
        targetId: parseInt(id),
        meta: { addressTitle: item.address_title }
      })
    }
    res.json({ success: true })
  }
}
