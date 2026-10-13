import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'

// Suivi de dépenses perso (relevés BNP importés en CSV) — sans rapport avec le reste de l'app,
// réservé à l'admin (toutes les routes passent par requireAdmin dans server.ts). Les données
// restent néanmoins scopées par user_id, au cas où un deuxième compte admin existerait un jour.

interface TransactionRow {
  id: number
  date: string
  label: string
  amount: string
  section_id: number | null
  source: string
  comment: string | null
}

interface SectionRow {
  id: number
  name: string
  color_index: number
  position: number
  group_id: number | null
}

// Groupe = "super section" (ex. "Frais fixes" contenant "Maison" et "Perso") : simple contenant
// ordonné de sections, sans opérations rattachées directement.
interface GroupRow {
  id: number
  name: string
  color_index: number
  position: number
}

const toTransaction = (row: TransactionRow) => ({
  id: row.id,
  date: row.date,
  label: row.label,
  amount: Number(row.amount),
  sectionId: row.section_id,
  source: row.source,
  comment: row.comment ?? ''
})

const toSection = (row: SectionRow) => ({
  id: row.id,
  name: row.name,
  colorIndex: row.color_index,
  position: row.position,
  groupId: row.group_id
})

const toGroup = (row: GroupRow) => ({
  id: row.id,
  name: row.name,
  colorIndex: row.color_index,
  position: row.position
})

const readName = (body: unknown) => {
  const value = (body as { name?: unknown } | undefined)?.name
  return typeof value === 'string' ? value.trim().slice(0, 100) : ''
}

// Nombre de teintes de la palette catégorielle côté front (financePalette.ts) : une couleur choisie
// par l'utilisateur est forcément l'une d'elles.
const PALETTE_SIZE = 8

// PATCH d'une section/d'un groupe : nom et/ou couleur (index dans la palette), chacun optionnel.
const readNameAndColorUpdate = (body: unknown): { sets: string[]; values: unknown[] } | { error: string } => {
  const { name, colorIndex } = (body ?? {}) as { name?: unknown; colorIndex?: unknown }
  const sets: string[] = []
  const values: unknown[] = []
  if (name !== undefined) {
    const trimmed = readName(body)
    if (!trimmed) return { error: 'Invalid name' }
    values.push(trimmed)
    sets.push(`name = $${values.length}`)
  }
  if (colorIndex !== undefined) {
    if (!Number.isInteger(colorIndex) || (colorIndex as number) < 0 || (colorIndex as number) >= PALETTE_SIZE) {
      return { error: 'Invalid colorIndex' }
    }
    values.push(colorIndex)
    sets.push(`color_index = $${values.length}`)
  }
  if (!sets.length) return { error: 'Nothing to update' }
  return { sets, values }
}

const isValidDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))

// Commentaire libre sur une opération : vide → NULL, plafonné à 1000 caractères
const normalizeComment = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, 1000) : null

const isValidAmount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

// Une section passée par le client doit appartenir à l'utilisateur — sinon on pourrait rattacher
// une ligne à la section de quelqu'un d'autre.
const sectionBelongsToUser = async (sectionId: number, userId: string) => {
  const { rowCount } = await pool.query('SELECT 1 FROM finance_sections WHERE id = $1 AND user_id = $2', [
    sectionId,
    userId
  ])
  return (rowCount ?? 0) > 0
}

export const financeRoutes = {
  listTransactions: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<TransactionRow>(
        `SELECT id, to_char(date, 'YYYY-MM-DD') AS date, label, amount, section_id, source, comment
         FROM finance_transactions WHERE user_id = $1 ORDER BY date DESC, id DESC`,
        [req.userId]
      )
      res.json(rows.map(toTransaction))
    } catch (error) {
      console.error('finance listTransactions', error)
      res.status(500).json({ error: 'Failed to fetch transactions' })
    }
  },

  createTransaction: async (req: AuthRequest, res: Response): Promise<void> => {
    const { date, label, amount, sectionId, comment } = req.body ?? {}
    if (!isValidDate(date) || typeof label !== 'string' || !label.trim() || !isValidAmount(amount)) {
      res.status(400).json({ error: 'Invalid transaction' })
      return
    }
    try {
      if (sectionId != null && !(await sectionBelongsToUser(Number(sectionId), req.userId!))) {
        res.status(400).json({ error: 'Unknown section' })
        return
      }
      const { rows } = await pool.query<TransactionRow>(
        `INSERT INTO finance_transactions (user_id, date, label, amount, section_id, source, comment)
         VALUES ($1, $2, $3, $4, $5, 'manual', $6)
         RETURNING id, to_char(date, 'YYYY-MM-DD') AS date, label, amount, section_id, source, comment`,
        [req.userId, date, label.trim(), amount, sectionId ?? null, normalizeComment(comment)]
      )
      res.status(201).json(toTransaction(rows[0]!))
    } catch (error) {
      console.error('finance createTransaction', error)
      res.status(500).json({ error: 'Failed to create transaction' })
    }
  },

  // Import d'un relevé déjà parsé côté client. Dédoublonnage via import_hash (date|libellé|montant|
  // rang de l'occurrence identique dans le fichier) : réimporter le même relevé, ou un relevé qui
  // chevauche le précédent, n'ajoute que les lignes nouvelles.
  importTransactions: async (req: AuthRequest, res: Response): Promise<void> => {
    const items = req.body?.transactions
    if (!Array.isArray(items) || items.length === 0 || items.length > 5000) {
      res.status(400).json({ error: 'Invalid transactions payload' })
      return
    }
    const valid = items.filter(
      (t: { date?: unknown; label?: unknown; amount?: unknown; hash?: unknown }) =>
        isValidDate(t.date) &&
        typeof t.label === 'string' &&
        isValidAmount(t.amount) &&
        typeof t.hash === 'string' &&
        t.hash.length <= 512
    ) as { date: string; label: string; amount: number; hash: string }[]

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      let inserted = 0
      for (const t of valid) {
        const result = await client.query(
          `INSERT INTO finance_transactions (user_id, date, label, amount, source, import_hash)
           VALUES ($1, $2, $3, $4, 'import', $5)
           ON CONFLICT (user_id, import_hash) DO NOTHING`,
          [req.userId, t.date, t.label.trim().slice(0, 500), t.amount, t.hash]
        )
        inserted += result.rowCount ?? 0
      }
      await client.query('COMMIT')
      res.json({ inserted, skipped: valid.length - inserted, invalid: items.length - valid.length })
    } catch (error) {
      await client.query('ROLLBACK')
      console.error('finance importTransactions', error)
      res.status(500).json({ error: 'Failed to import transactions' })
    } finally {
      client.release()
    }
  },

  updateTransaction: async (req: AuthRequest, res: Response): Promise<void> => {
    const id = Number(req.params.id)
    const { date, label, amount, sectionId, comment } = req.body ?? {}
    const sets: string[] = []
    const values: unknown[] = []
    if (date !== undefined) {
      if (!isValidDate(date)) {
        res.status(400).json({ error: 'Invalid date' })
        return
      }
      values.push(date)
      sets.push(`date = $${values.length}`)
    }
    if (label !== undefined) {
      if (typeof label !== 'string' || !label.trim()) {
        res.status(400).json({ error: 'Invalid label' })
        return
      }
      values.push(label.trim())
      sets.push(`label = $${values.length}`)
    }
    if (amount !== undefined) {
      if (!isValidAmount(amount)) {
        res.status(400).json({ error: 'Invalid amount' })
        return
      }
      values.push(amount)
      sets.push(`amount = $${values.length}`)
    }
    if (comment !== undefined) {
      if (comment !== null && typeof comment !== 'string') {
        res.status(400).json({ error: 'Invalid comment' })
        return
      }
      values.push(normalizeComment(comment))
      sets.push(`comment = $${values.length}`)
    }
    if (sectionId !== undefined) {
      values.push(sectionId === null ? null : Number(sectionId))
      sets.push(`section_id = $${values.length}`)
    }
    if (!sets.length) {
      res.status(400).json({ error: 'Nothing to update' })
      return
    }
    try {
      if (sectionId != null && !(await sectionBelongsToUser(Number(sectionId), req.userId!))) {
        res.status(400).json({ error: 'Unknown section' })
        return
      }
      values.push(id, req.userId)
      const { rows } = await pool.query<TransactionRow>(
        `UPDATE finance_transactions SET ${sets.join(', ')}
         WHERE id = $${values.length - 1} AND user_id = $${values.length}
         RETURNING id, to_char(date, 'YYYY-MM-DD') AS date, label, amount, section_id, source, comment`,
        values
      )
      if (!rows[0]) {
        res.status(404).json({ error: 'Transaction not found' })
        return
      }
      res.json(toTransaction(rows[0]))
    } catch (error) {
      console.error('finance updateTransaction', error)
      res.status(500).json({ error: 'Failed to update transaction' })
    }
  },

  deleteTransaction: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      await pool.query('DELETE FROM finance_transactions WHERE id = $1 AND user_id = $2', [
        Number(req.params.id),
        req.userId
      ])
      res.json({ success: true })
    } catch (error) {
      console.error('finance deleteTransaction', error)
      res.status(500).json({ error: 'Failed to delete transaction' })
    }
  },

  listSections: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<SectionRow>(
        'SELECT id, name, color_index, position, group_id FROM finance_sections WHERE user_id = $1 ORDER BY position, id',
        [req.userId]
      )
      res.json(rows.map(toSection))
    } catch (error) {
      console.error('finance listSections', error)
      res.status(500).json({ error: 'Failed to fetch sections' })
    }
  },

  // color_index = rang de création : chaque section garde sa couleur pour toujours (la couleur
  // suit l'entité, jamais son rang dans un tri ou un filtre).
  createSection: async (req: AuthRequest, res: Response): Promise<void> => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 100) : ''
    if (!name) {
      res.status(400).json({ error: 'Invalid name' })
      return
    }
    try {
      const { rows } = await pool.query<SectionRow>(
        `INSERT INTO finance_sections (user_id, name, color_index, position)
         VALUES ($1, $2,
           (SELECT COALESCE(MAX(color_index) + 1, 0) FROM finance_sections WHERE user_id = $1),
           (SELECT COALESCE(MAX(position) + 1, 0) FROM finance_sections WHERE user_id = $1))
         RETURNING id, name, color_index, position, group_id`,
        [req.userId, name]
      )
      res.status(201).json(toSection(rows[0]!))
    } catch (error) {
      console.error('finance createSection', error)
      res.status(500).json({ error: 'Failed to create section' })
    }
  },

  updateSection: async (req: AuthRequest, res: Response): Promise<void> => {
    const update = readNameAndColorUpdate(req.body)
    if ('error' in update) {
      res.status(400).json({ error: update.error })
      return
    }
    try {
      const { rows } = await pool.query<SectionRow>(
        `UPDATE finance_sections SET ${update.sets.join(', ')}
         WHERE id = $${update.values.length + 1} AND user_id = $${update.values.length + 2}
         RETURNING id, name, color_index, position, group_id`,
        [...update.values, Number(req.params.id), req.userId]
      )
      if (!rows[0]) {
        res.status(404).json({ error: 'Section not found' })
        return
      }
      res.json(toSection(rows[0]))
    } catch (error) {
      console.error('finance updateSection', error)
      res.status(500).json({ error: 'Failed to update section' })
    }
  },

  // Les lignes de la section supprimée redeviennent "non classées" (ON DELETE SET NULL), elles ne
  // disparaissent pas du tableau principal.
  deleteSection: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      await pool.query('DELETE FROM finance_sections WHERE id = $1 AND user_id = $2', [
        Number(req.params.id),
        req.userId
      ])
      res.json({ success: true })
    } catch (error) {
      console.error('finance deleteSection', error)
      res.status(500).json({ error: 'Failed to delete section' })
    }
  },

  listGroups: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<GroupRow>(
        'SELECT id, name, color_index, position FROM finance_groups WHERE user_id = $1 ORDER BY position, id',
        [req.userId]
      )
      res.json(rows.map(toGroup))
    } catch (error) {
      console.error('finance listGroups', error)
      res.status(500).json({ error: 'Failed to fetch groups' })
    }
  },

  createGroup: async (req: AuthRequest, res: Response): Promise<void> => {
    const name = readName(req.body)
    if (!name) {
      res.status(400).json({ error: 'Invalid name' })
      return
    }
    try {
      const { rows } = await pool.query<GroupRow>(
        `INSERT INTO finance_groups (user_id, name, color_index, position)
         VALUES ($1, $2,
           (SELECT COALESCE(MAX(color_index) + 1, 0) FROM finance_groups WHERE user_id = $1),
           (SELECT COALESCE(MAX(position) + 1, 0) FROM finance_groups WHERE user_id = $1))
         RETURNING id, name, color_index, position`,
        [req.userId, name]
      )
      res.status(201).json(toGroup(rows[0]!))
    } catch (error) {
      console.error('finance createGroup', error)
      res.status(500).json({ error: 'Failed to create group' })
    }
  },

  updateGroup: async (req: AuthRequest, res: Response): Promise<void> => {
    const update = readNameAndColorUpdate(req.body)
    if ('error' in update) {
      res.status(400).json({ error: update.error })
      return
    }
    try {
      const { rows } = await pool.query<GroupRow>(
        `UPDATE finance_groups SET ${update.sets.join(', ')}
         WHERE id = $${update.values.length + 1} AND user_id = $${update.values.length + 2}
         RETURNING id, name, color_index, position`,
        [...update.values, Number(req.params.id), req.userId]
      )
      if (!rows[0]) {
        res.status(404).json({ error: 'Group not found' })
        return
      }
      res.json(toGroup(rows[0]))
    } catch (error) {
      console.error('finance updateGroup', error)
      res.status(500).json({ error: 'Failed to update group' })
    }
  },

  // Les sections du groupe supprimé redeviennent "sans groupe" (ON DELETE SET NULL)
  deleteGroup: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      await pool.query('DELETE FROM finance_groups WHERE id = $1 AND user_id = $2', [Number(req.params.id), req.userId])
      res.json({ success: true })
    } catch (error) {
      console.error('finance deleteGroup', error)
      res.status(500).json({ error: 'Failed to delete group' })
    }
  },

  // Enregistre l'agencement complet après un glisser-déposer (ordre des groupes, ordre des sections
  // et groupe de chaque section) en une transaction. Les WHERE user_id empêchent de toucher aux
  // sections/groupes d'un autre compte ; un groupId inconnu est refusé.
  saveLayout: async (req: AuthRequest, res: Response): Promise<void> => {
    const groups = req.body?.groups
    const sections = req.body?.sections
    const isList = (list: unknown): list is unknown[] => Array.isArray(list) && list.length <= 500
    if (!isList(groups) || !isList(sections)) {
      res.status(400).json({ error: 'Invalid layout' })
      return
    }
    const client = await pool.connect()
    try {
      const { rows: ownedGroups } = await client.query<{ id: number }>(
        'SELECT id FROM finance_groups WHERE user_id = $1',
        [req.userId]
      )
      const ownedGroupIds = new Set(ownedGroups.map((g) => g.id))
      const sectionItems = (sections as { id?: unknown; groupId?: unknown }[]).map((s) => ({
        id: Number(s.id),
        groupId: s.groupId === null || s.groupId === undefined ? null : Number(s.groupId)
      }))
      if (sectionItems.some((s) => s.groupId !== null && !ownedGroupIds.has(s.groupId))) {
        res.status(400).json({ error: 'Unknown group' })
        return
      }
      await client.query('BEGIN')
      for (const [position, id] of groups.map(Number).entries()) {
        await client.query('UPDATE finance_groups SET position = $1 WHERE id = $2 AND user_id = $3', [
          position,
          id,
          req.userId
        ])
      }
      for (const [position, s] of sectionItems.entries()) {
        await client.query(
          'UPDATE finance_sections SET position = $1, group_id = $2 WHERE id = $3 AND user_id = $4',
          [position, s.groupId, s.id, req.userId]
        )
      }
      await client.query('COMMIT')
      res.json({ success: true })
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined)
      console.error('finance saveLayout', error)
      res.status(500).json({ error: 'Failed to save layout' })
    } finally {
      client.release()
    }
  }
}
