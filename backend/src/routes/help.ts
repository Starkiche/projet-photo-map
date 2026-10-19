// Centre d'aide (/aide) : catégories et sujets, lus par les utilisateurs connectés, gérés par les
// admins directement depuis le site (contenu Markdown + captures sur R2). Contenu de départ :
// lib/helpSeed.ts. Remplace les anciens tutoriels de page (boutons d'aide).
import type { Request, Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { uploadHelpImageToR2 } from '../lib/storage.js'

const MAX_TITLE = 120
const MAX_SUMMARY = 200
const MAX_CONTENT = 50000
const MAX_ICON = 60

interface CategoryRow {
  id: number
  title: string
  icon: string
  position: number
}

interface TopicRow {
  id: number
  category_id: number
  slug: string
  title: string
  summary: string
  icon: string
  content?: string
  position: number
  published: boolean
  updated_at: string
}

const toTopic = (r: TopicRow) => ({
  id: r.id,
  categoryId: r.category_id,
  slug: r.slug,
  title: r.title,
  summary: r.summary,
  icon: r.icon,
  position: r.position,
  published: r.published,
  updatedAt: r.updated_at,
  ...(r.content !== undefined && { content: r.content })
})

const text = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length <= max ? trimmed : null
}

function slugify(title: string): string {
  return (
    title
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'sujet'
  )
}

async function uniqueSlug(title: string, excludeId?: number): Promise<string> {
  const base = slugify(title)
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`
    const { rows } = await pool.query('SELECT 1 FROM help_topics WHERE slug = $1 AND id <> $2', [candidate, excludeId ?? 0])
    if (!rows.length) return candidate
  }
  return `${base}-${Date.now().toString(36)}`
}

// Champs d'un sujet envoyés par l'éditeur admin (création ou modification).
async function readTopicBody(body: Record<string, unknown>): Promise<
  { ok: true; categoryId: number; title: string; summary: string; icon: string; content: string; published: boolean } | { ok: false; error: string }
> {
  const categoryId = Number(body.categoryId)
  const title = text(body.title, MAX_TITLE)
  const summary = text(body.summary ?? '', MAX_SUMMARY)
  const icon = text(body.icon ?? 'mdiHelpCircleOutline', MAX_ICON)
  const content = typeof body.content === 'string' && body.content.length <= MAX_CONTENT ? body.content : null
  if (!Number.isInteger(categoryId)) return { ok: false, error: 'Catégorie invalide' }
  if (!title) return { ok: false, error: `Titre obligatoire (${MAX_TITLE} caractères maximum)` }
  if (summary === null) return { ok: false, error: `Résumé : ${MAX_SUMMARY} caractères maximum` }
  if (!icon) return { ok: false, error: 'Icône invalide' }
  if (content === null) return { ok: false, error: 'Contenu invalide' }
  const { rows } = await pool.query('SELECT 1 FROM help_categories WHERE id = $1', [categoryId])
  if (!rows.length) return { ok: false, error: 'Catégorie introuvable' }
  return { ok: true, categoryId, title, summary, icon, content, published: body.published !== false }
}

export const helpRoutes = {
  // Catégories et cartes (sans le contenu). Brouillons visibles des admins seulement.
  list: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows: categories } = await pool.query<CategoryRow>(
        'SELECT id, title, icon, position FROM help_categories ORDER BY position ASC, id ASC'
      )
      const { rows: topics } = await pool.query<TopicRow>(
        `SELECT id, category_id, slug, title, summary, icon, position, published, updated_at FROM help_topics
          ${req.isAdmin ? '' : 'WHERE published'}
          ORDER BY position ASC, id ASC`
      )
      res.json(
        categories.map((c) => ({
          ...c,
          topics: topics.filter((t) => t.category_id === c.id).map(toTopic)
        }))
      )
    } catch (error) {
      res.status(500).json({ error: 'Failed to load help', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Recherche plein texte (titre, résumé, contenu).
  search: async (req: AuthRequest, res: Response): Promise<void> => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    if (q.length < 2) {
      res.json([])
      return
    }
    const { rows } = await pool.query<TopicRow>(
      `SELECT id, category_id, slug, title, summary, icon, position, published, updated_at FROM help_topics
        WHERE (title ILIKE $1 OR summary ILIKE $1 OR content ILIKE $1) ${req.isAdmin ? '' : 'AND published'}
        ORDER BY (title ILIKE $1) DESC, position ASC LIMIT 30`,
      [`%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`]
    )
    res.json(rows.map(toTopic))
  },

  // Un sujet avec son contenu, sa catégorie et les autres sujets de la catégorie.
  get: async (req: AuthRequest, res: Response): Promise<void> => {
    const { rows } = await pool.query<TopicRow & { category_title: string; category_icon: string }>(
      `SELECT t.id, t.category_id, t.slug, t.title, t.summary, t.icon, t.content, t.position, t.published, t.updated_at,
              c.title AS category_title, c.icon AS category_icon
         FROM help_topics t JOIN help_categories c ON c.id = t.category_id
        WHERE t.slug = $1`,
      [req.params.slug]
    )
    const topic = rows[0]
    if (!topic || (!topic.published && !req.isAdmin)) {
      res.status(404).json({ error: 'Sujet introuvable' })
      return
    }
    const { rows: siblings } = await pool.query<TopicRow>(
      `SELECT id, category_id, slug, title, summary, icon, position, published, updated_at FROM help_topics
        WHERE category_id = $1 ${req.isAdmin ? '' : 'AND published'}
        ORDER BY position ASC, id ASC`,
      [topic.category_id]
    )
    res.json({
      ...toTopic(topic),
      category: { id: topic.category_id, title: topic.category_title, icon: topic.category_icon },
      siblings: siblings.map(toTopic)
    })
  },

  // ─── Admin ────────────────────────────────────────────────────────────────────────────────
  createCategory: async (req: Request, res: Response): Promise<void> => {
    const title = text(req.body?.title, MAX_TITLE)
    const icon = text(req.body?.icon ?? 'mdiFolderOutline', MAX_ICON)
    if (!title || !icon) {
      res.status(400).json({ error: 'Titre obligatoire' })
      return
    }
    const { rows } = await pool.query<CategoryRow>(
      `INSERT INTO help_categories (title, icon, position)
       VALUES ($1, $2, (SELECT COALESCE(MAX(position), -1) + 1 FROM help_categories)) RETURNING id, title, icon, position`,
      [title, icon]
    )
    res.status(201).json({ ...rows[0], topics: [] })
  },

  updateCategory: async (req: Request, res: Response): Promise<void> => {
    const title = text(req.body?.title, MAX_TITLE)
    const icon = text(req.body?.icon, MAX_ICON)
    if (!title || !icon) {
      res.status(400).json({ error: 'Titre obligatoire' })
      return
    }
    const { rowCount } = await pool.query('UPDATE help_categories SET title = $1, icon = $2 WHERE id = $3', [title, icon, Number(req.params.id)])
    if (!rowCount) {
      res.status(404).json({ error: 'Catégorie introuvable' })
      return
    }
    res.json({ success: true })
  },

  // Seulement une catégorie vide (déplacer ou supprimer ses sujets d'abord).
  deleteCategory: async (req: Request, res: Response): Promise<void> => {
    const id = Number(req.params.id)
    const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*) FROM help_topics WHERE category_id = $1', [id])
    if (Number(rows[0]?.count ?? 0) > 0) {
      res.status(409).json({ error: 'Cette catégorie contient encore des sujets : déplacez-les ou supprimez-les d\'abord' })
      return
    }
    await pool.query('DELETE FROM help_categories WHERE id = $1', [id])
    res.json({ success: true })
  },

  reorderCategories: async (req: Request, res: Response): Promise<void> => {
    const ids: unknown[] = Array.isArray(req.body?.ids) ? req.body.ids : []
    for (const [index, id] of ids.entries()) {
      await pool.query('UPDATE help_categories SET position = $1 WHERE id = $2', [index, Number(id)])
    }
    res.json({ success: true })
  },

  createTopic: async (req: Request, res: Response): Promise<void> => {
    const body = await readTopicBody(req.body ?? {})
    if (!body.ok) {
      res.status(400).json({ error: body.error })
      return
    }
    const slug = await uniqueSlug(body.title)
    const { rows } = await pool.query<TopicRow>(
      `INSERT INTO help_topics (category_id, slug, title, summary, icon, content, published, position)
       VALUES ($1, $2, $3, $4, $5, $6, $7, (SELECT COALESCE(MAX(position), -1) + 1 FROM help_topics WHERE category_id = $1))
       RETURNING id, category_id, slug, title, summary, icon, content, position, published, updated_at`,
      [body.categoryId, slug, body.title, body.summary, body.icon, body.content, body.published]
    )
    res.status(201).json(toTopic(rows[0]!))
  },

  // Modification ; changer de titre ne change pas l'adresse (slug) d'un sujet existant.
  updateTopic: async (req: Request, res: Response): Promise<void> => {
    const id = Number(req.params.id)
    const body = await readTopicBody(req.body ?? {})
    if (!body.ok) {
      res.status(400).json({ error: body.error })
      return
    }
    const { rows: current } = await pool.query<{ category_id: number }>('SELECT category_id FROM help_topics WHERE id = $1', [id])
    if (!current[0]) {
      res.status(404).json({ error: 'Sujet introuvable' })
      return
    }
    // Changement de catégorie : placé à la fin de la nouvelle.
    const movedPosition = current[0].category_id !== body.categoryId
    const { rows } = await pool.query<TopicRow>(
      `UPDATE help_topics SET category_id = $1, title = $2, summary = $3, icon = $4, content = $5, published = $6,
              position = CASE WHEN $8 THEN (SELECT COALESCE(MAX(position), -1) + 1 FROM help_topics WHERE category_id = $1) ELSE position END,
              updated_at = NOW()
        WHERE id = $7
        RETURNING id, category_id, slug, title, summary, icon, content, position, published, updated_at`,
      [body.categoryId, body.title, body.summary, body.icon, body.content, body.published, id, movedPosition]
    )
    res.json(toTopic(rows[0]!))
  },

  deleteTopic: async (req: Request, res: Response): Promise<void> => {
    await pool.query('DELETE FROM help_topics WHERE id = $1', [Number(req.params.id)])
    res.json({ success: true })
  },

  // Ordre des sujets d'une catégorie (glisser-déposer).
  reorderTopics: async (req: Request, res: Response): Promise<void> => {
    const ids: unknown[] = Array.isArray(req.body?.ids) ? req.body.ids : []
    for (const [index, id] of ids.entries()) {
      await pool.query('UPDATE help_topics SET position = $1 WHERE id = $2', [index, Number(id)])
    }
    res.json({ success: true })
  },

  // Capture insérée dans le contenu d'un sujet.
  uploadImage: async (req: Request & { file?: Express.Multer.File }, res: Response): Promise<void> => {
    if (!req.file) {
      res.status(400).json({ error: 'Aucune image' })
      return
    }
    try {
      const url = await uploadHelpImageToR2(req.file.buffer)
      res.status(201).json({ url })
    } catch (error) {
      res.status(500).json({ error: 'Upload failed', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
