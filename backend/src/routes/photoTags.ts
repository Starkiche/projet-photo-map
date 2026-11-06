import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId } from '../lib/ownership.js'
import { publicPhotoSql } from '../lib/photoVisibility.js'
import { applyTagChanges, normalizeTag, parseTagList, renameTagInList, storedTags } from '../lib/photoTags.js'
import { MAX_PHOTO_TAG_LENGTH } from '../lib/interests.js'

// Tags de ses propres photos, à plusieurs à la fois (sélection multiple, page « Mes tags ») et
// suggestions de saisie. Toujours limité aux photos du compte connecté (photos.user_id) : dans un
// album partagé, chacun tague les siennes, comme pour une seule photo (modifyPhotoMeta).

// Plafond d'un appel groupé (« Tout sélectionner » sur toute la photothèque).
export const BULK_TAGS_MAX_PHOTOS = 5000
const SUGGESTIONS_MAX_PHOTOS = 300
const TOP_TAGS_LIMIT = 40

interface ITagCount {
  tag: string
  count: number
}

const parseIds = (value: unknown, max: number): number[] => {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []
  return [...new Set(list.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, max)
}

const toTagCounts = (rows: { tag: string; count: string | number }[]): ITagCount[] =>
  rows.map((r) => ({ tag: r.tag, count: Number(r.count) }))

const requireUser = (req: AuthRequest, res: Response): number | null => {
  const userId = currentUserId(req)
  if (userId === null) res.status(401).json({ error: 'Unauthorized' })
  return userId
}

async function myTagCounts(userId: number, limit?: number): Promise<ITagCount[]> {
  const { rows } = await pool.query<{ tag: string; count: string }>(
    `SELECT tag, COUNT(*) AS count
       FROM photos p, jsonb_array_elements_text(CASE WHEN jsonb_typeof(p.tags) = 'array' THEN p.tags ELSE '[]'::jsonb END) AS tag
      WHERE p.user_id = $1
      GROUP BY tag
      ORDER BY count DESC, tag ASC
      ${limit ? `LIMIT ${Number(limit)}` : ''}`,
    [userId]
  )
  return toTagCounts(rows)
}

export const photoTagsRoutes = {
  // Tous ses tags avec leur nombre de photos (page « Mes tags », filtre de « Toutes mes photos »),
  // plus le nombre de ses photos sans aucun tag.
  listMine: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    try {
      const [tags, untagged] = await Promise.all([
        myTagCounts(userId),
        pool.query<{ count: string }>(
          `SELECT COUNT(*) AS count FROM photos p
            WHERE p.user_id = $1 AND (p.tags IS NULL OR jsonb_typeof(p.tags) <> 'array' OR p.tags = '[]'::jsonb)`,
          [userId]
        )
      ])
      res.json({ tags, untagged: Number(untagged.rows[0]?.count ?? 0) })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load tags', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Suggestions pour taguer une ou plusieurs de ses photos (`?ids=` = photos.id) : thèmes, pays et
  // lieux de leurs albums, tags de ses autres photos de ces albums, ses tags les plus utilisés et les
  // plus utilisés de la communauté (photos publiques seulement : jamais le tag d'une photo privée).
  suggestions: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const ids = parseIds(req.query.ids, SUGGESTIONS_MAX_PHOTOS)
    try {
      const folders = ids.length
        ? (
            await pool.query<{ voyage_folder: string }>(
              'SELECT DISTINCT voyage_folder FROM photos WHERE user_id = $1 AND id = ANY($2::int[])',
              [userId, ids]
            )
          ).rows.map((r) => r.voyage_folder)
        : []
      const [albums, albumTags, mine, popular] = await Promise.all([
        folders.length
          ? pool.query<{ tags: string; countries: string; locations: string }>(
              'SELECT tags, countries, locations FROM voyages WHERE folder = ANY($1::text[])',
              [folders]
            )
          : Promise.resolve({ rows: [] }),
        folders.length
          ? pool.query<{ tag: string; count: string }>(
              `SELECT tag, COUNT(*) AS count
                 FROM photos p, jsonb_array_elements_text(CASE WHEN jsonb_typeof(p.tags) = 'array' THEN p.tags ELSE '[]'::jsonb END) AS tag
                WHERE p.user_id = $1 AND p.voyage_folder = ANY($2::text[])
                GROUP BY tag ORDER BY count DESC, tag ASC LIMIT 20`,
              [userId, folders]
            )
          : Promise.resolve({ rows: [] }),
        myTagCounts(userId, TOP_TAGS_LIMIT),
        pool.query<{ tag: string; count: string }>(
          `SELECT tag, COUNT(*) AS count
             FROM photos p JOIN voyages v ON v.folder = p.voyage_folder,
                  jsonb_array_elements_text(CASE WHEN jsonb_typeof(p.tags) = 'array' THEN p.tags ELSE '[]'::jsonb END) AS tag
            WHERE ${publicPhotoSql('p', 'v')}
            GROUP BY tag ORDER BY count DESC LIMIT ${TOP_TAGS_LIMIT}`
        )
      ])
      const albumThemes = new Set<string>()
      const places = new Set<string>()
      for (const album of albums.rows) {
        storedTags(album.tags).forEach((t) => albumThemes.add(t))
        for (const place of [...storedTags(album.countries), ...storedTags(album.locations)]) {
          const tag = normalizeTag(place)
          if (tag && tag.length <= MAX_PHOTO_TAG_LENGTH) places.add(tag)
        }
      }
      res.json({
        albumThemes: [...albumThemes],
        places: [...places],
        albumTags: toTagCounts(albumTags.rows),
        mine,
        popular: toTagCounts(popular.rows)
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load tag suggestions', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Ajouter / retirer des tags sur plusieurs de ses photos (`photoIds` = photos.id). Une photo qui
  // dépasserait 10 tags, ou une photo de la vitrine qui n'en aurait plus, est laissée telle quelle ;
  // les autres sont modifiées. Renvoie les nouveaux tags de chaque photo modifiée.
  bulk: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const body = (req.body ?? {}) as { photoIds?: unknown; add?: unknown; remove?: unknown }
    const photoIds = parseIds(body.photoIds, BULK_TAGS_MAX_PHOTOS + 1)
    const add = parseTagList(body.add)
    const remove = parseTagList(body.remove)
    if ('error' in add || 'error' in remove) {
      res.status(400).json({ error: 'error' in add ? add.error : (remove as { error: string }).error })
      return
    }
    if (!photoIds.length || photoIds.length > BULK_TAGS_MAX_PHOTOS || (!add.tags.length && !remove.tags.length)) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    try {
      const { rows } = await pool.query<{ id: number; tags: unknown; isDisplayedOnHomePage: boolean }>(
        'SELECT id, tags, "isDisplayedOnHomePage" FROM photos WHERE user_id = $1 AND id = ANY($2::int[])',
        [userId, photoIds]
      )
      const updated: { id: number; tags: string[] }[] = []
      const skipped = { full: 0, featured: 0, notOwned: photoIds.length - rows.length }
      for (const row of rows) {
        const result = applyTagChanges(storedTags(row.tags), add.tags, remove.tags, row.isDisplayedOnHomePage === true)
        if (result.status === 'updated') updated.push({ id: row.id, tags: result.tags })
        else if (result.status === 'skipped') skipped[result.reason]++
      }
      if (updated.length) {
        await pool.query(
          `UPDATE photos AS p SET tags = v.tags::jsonb
             FROM (SELECT unnest($1::int[]) AS id, unnest($2::text[]) AS tags) AS v
            WHERE p.id = v.id AND p.user_id = $3`,
          [updated.map((u) => u.id), updated.map((u) => JSON.stringify(u.tags)), userId]
        )
      }
      res.json({ updated, skipped })
    } catch (error) {
      res.status(500).json({ error: 'Failed to update tags', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Renommer un tag sur toutes ses photos (`from` → `to`) ; s'il existe déjà, les deux sont fusionnés.
  rename: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const body = (req.body ?? {}) as { from?: unknown; to?: unknown }
    const from = typeof body.from === 'string' ? normalizeTag(body.from) : ''
    const parsed = parseTagList(typeof body.to === 'string' ? [body.to] : null)
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error })
      return
    }
    const to = parsed.tags[0] ?? ''
    if (!from || !to) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    if (from === to) {
      res.json({ updated: 0 })
      return
    }
    try {
      const { rows } = await pool.query<{ id: number; tags: unknown }>(
        "SELECT id, tags FROM photos WHERE user_id = $1 AND jsonb_typeof(tags) = 'array' AND tags ? $2",
        [userId, from]
      )
      if (rows.length) {
        await pool.query(
          `UPDATE photos AS p SET tags = v.tags::jsonb
             FROM (SELECT unnest($1::int[]) AS id, unnest($2::text[]) AS tags) AS v
            WHERE p.id = v.id AND p.user_id = $3`,
          [rows.map((r) => r.id), rows.map((r) => JSON.stringify(renameTagInList(storedTags(r.tags), from, to))), userId]
        )
      }
      res.json({ updated: rows.length })
    } catch (error) {
      res.status(500).json({ error: 'Failed to rename tag', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Retirer un tag de toutes ses photos (`?tag=`) ; une photo de la vitrine dont c'est le seul tag le garde.
  remove: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const tag = typeof req.query.tag === 'string' ? normalizeTag(req.query.tag) : ''
    if (!tag) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    try {
      const { rows } = await pool.query<{ id: number; tags: unknown; isDisplayedOnHomePage: boolean }>(
        `SELECT id, tags, "isDisplayedOnHomePage" FROM photos
          WHERE user_id = $1 AND jsonb_typeof(tags) = 'array' AND tags ? $2`,
        [userId, tag]
      )
      const updated: { id: number; tags: string[] }[] = []
      let skippedFeatured = 0
      for (const row of rows) {
        const result = applyTagChanges(storedTags(row.tags), [], [tag], row.isDisplayedOnHomePage === true)
        if (result.status === 'updated') updated.push({ id: row.id, tags: result.tags })
        else if (result.status === 'skipped') skippedFeatured++
      }
      if (updated.length) {
        await pool.query(
          `UPDATE photos AS p SET tags = v.tags::jsonb
             FROM (SELECT unnest($1::int[]) AS id, unnest($2::text[]) AS tags) AS v
            WHERE p.id = v.id AND p.user_id = $3`,
          [updated.map((u) => u.id), updated.map((u) => JSON.stringify(u.tags)), userId]
        )
      }
      res.json({ updated: updated.length, skippedFeatured })
    } catch (error) {
      res.status(500).json({ error: 'Failed to remove tag', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
