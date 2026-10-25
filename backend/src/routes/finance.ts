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
  month: string
}

// Groupe = "super section" (ex. "Frais fixes" contenant "Maison" et "Perso") : simple contenant
// ordonné de sections, sans opérations rattachées directement.
interface GroupRow {
  id: number
  name: string
  color_index: number
  position: number
  month: string
}

// Correspondance "si le libellé contient pattern, afficher alias" (vrai nom du commerce)
interface AliasRow {
  id: number
  pattern: string
  alias: string
}

const toAlias = (row: AliasRow) => ({ id: row.id, pattern: row.pattern, alias: row.alias })

// Motif : au moins 2 caractères (sinon il correspondrait à presque tout) ; nom affiché : 150 max.
const readAlias = (body: unknown): { pattern: string; alias: string } | null => {
  const { pattern, alias } = (body ?? {}) as { pattern?: unknown; alias?: unknown }
  if (typeof pattern !== 'string' || typeof alias !== 'string') return null
  const cleanPattern = pattern.trim().replace(/\s+/g, ' ').slice(0, 100)
  const cleanAlias = alias.trim().slice(0, 150)
  return cleanPattern.length >= 2 && cleanAlias ? { pattern: cleanPattern, alias: cleanAlias } : null
}

// Violation de l'index unique (user_id, lower(pattern)) : ce motif existe déjà
const isUniqueViolation = (error: unknown) => (error as { code?: string } | null)?.code === '23505'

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
  groupId: row.group_id,
  month: row.month
})

const toGroup = (row: GroupRow) => ({
  id: row.id,
  name: row.name,
  colorIndex: row.color_index,
  position: row.position,
  month: row.month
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

// Mois 'YYYY-MM' : les sections et les groupes appartiennent à un mois donné.
const isValidMonth = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)

const SECTION_COLUMNS = 'id, name, color_index, position, group_id, month'
const GROUP_COLUMNS = 'id, name, color_index, position, month'

// Mois d'une section de l'utilisateur, null si elle n'existe pas ou appartient à quelqu'un d'autre
// (on ne doit pas pouvoir rattacher une ligne à la section d'un autre compte). Une ligne ne peut être
// classée que dans une section de son propre mois.
const sectionMonth = async (sectionId: number, userId: string) => {
  const { rows } = await pool.query<{ month: string }>(
    'SELECT month FROM finance_sections WHERE id = $1 AND user_id = $2',
    [sectionId, userId]
  )
  return rows[0]?.month ?? null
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
      if (sectionId != null && (await sectionMonth(Number(sectionId), req.userId!)) !== date.slice(0, 7)) {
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
      const insertedIds: number[] = []
      for (const t of valid) {
        const result = await client.query<{ id: number }>(
          `INSERT INTO finance_transactions (user_id, date, label, amount, source, import_hash)
           VALUES ($1, $2, $3, $4, 'import', $5)
           ON CONFLICT (user_id, import_hash) DO NOTHING
           RETURNING id`,
          [req.userId, t.date, t.label.trim().slice(0, 500), t.amount, t.hash]
        )
        if (result.rows[0]) insertedIds.push(result.rows[0].id)
      }
      await client.query('COMMIT')
      const inserted = insertedIds.length
      res.json({ inserted, insertedIds, skipped: valid.length - inserted, invalid: items.length - valid.length })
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
      if (sectionId != null || date !== undefined) {
        const { rows: current } = await pool.query<{ date: string; section_id: number | null }>(
          `SELECT to_char(date, 'YYYY-MM-DD') AS date, section_id FROM finance_transactions WHERE id = $1 AND user_id = $2`,
          [id, req.userId]
        )
        if (!current[0]) {
          res.status(404).json({ error: 'Transaction not found' })
          return
        }
        const month = (date ?? current[0].date).slice(0, 7)
        if (sectionId != null) {
          if ((await sectionMonth(Number(sectionId), req.userId!)) !== month) {
            res.status(400).json({ error: 'Unknown section' })
            return
          }
        } else if (sectionId === undefined && current[0].section_id !== null) {
          // Date déplacée dans un autre mois : la section (propre à l'ancien mois) ne suit pas.
          if ((await sectionMonth(current[0].section_id, req.userId!)) !== month) sets.push('section_id = NULL')
        }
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

  // Renvoie la ligne supprimée, avec son import_hash, pour que "Annuler" la restaure à l'identique
  // (une ligne importée restaurée reste dédoublonnée au prochain import du même relevé).
  deleteTransaction: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<TransactionRow & { import_hash: string | null }>(
        `DELETE FROM finance_transactions WHERE id = $1 AND user_id = $2
         RETURNING id, to_char(date, 'YYYY-MM-DD') AS date, label, amount, section_id, source, comment, import_hash`,
        [Number(req.params.id), req.userId]
      )
      res.json({
        success: true,
        deleted: rows[0] ? { ...toTransaction(rows[0]), importHash: rows[0].import_hash } : null
      })
    } catch (error) {
      console.error('finance deleteTransaction', error)
      res.status(500).json({ error: 'Failed to delete transaction' })
    }
  },

  // Suppression groupée (annulation d'un import)
  deleteTransactions: async (req: AuthRequest, res: Response): Promise<void> => {
    const ids = req.body?.ids
    if (!Array.isArray(ids) || ids.length > 5000 || !ids.every((id) => Number.isInteger(id))) {
      res.status(400).json({ error: 'Invalid ids' })
      return
    }
    try {
      const { rowCount } = await pool.query(
        'DELETE FROM finance_transactions WHERE user_id = $1 AND id = ANY($2::int[])',
        [req.userId, ids]
      )
      res.json({ deleted: rowCount ?? 0 })
    } catch (error) {
      console.error('finance deleteTransactions', error)
      res.status(500).json({ error: 'Failed to delete transactions' })
    }
  },

  // Restauration d'une ligne supprimée (Annuler). Sa section a pu disparaître entre-temps : elle
  // revient alors non classée.
  restoreTransaction: async (req: AuthRequest, res: Response): Promise<void> => {
    const { date, label, amount, sectionId, source, comment, importHash } = req.body ?? {}
    if (
      !isValidDate(date) ||
      typeof label !== 'string' ||
      !label.trim() ||
      !isValidAmount(amount) ||
      (importHash != null && (typeof importHash !== 'string' || importHash.length > 512))
    ) {
      res.status(400).json({ error: 'Invalid transaction' })
      return
    }
    try {
      const keepSection =
        sectionId != null && (await sectionMonth(Number(sectionId), req.userId!)) === date.slice(0, 7)
      const { rows } = await pool.query<TransactionRow>(
        `INSERT INTO finance_transactions (user_id, date, label, amount, section_id, source, comment, import_hash)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (user_id, import_hash) DO NOTHING
         RETURNING id, to_char(date, 'YYYY-MM-DD') AS date, label, amount, section_id, source, comment`,
        [
          req.userId,
          date,
          label.trim().slice(0, 500),
          amount,
          keepSection ? Number(sectionId) : null,
          source === 'import' ? 'import' : 'manual',
          normalizeComment(comment),
          importHash ?? null
        ]
      )
      if (!rows[0]) {
        // Déjà revenue (même relevé réimporté entre-temps)
        res.status(409).json({ error: 'Transaction already exists' })
        return
      }
      res.status(201).json(toTransaction(rows[0]))
    } catch (error) {
      console.error('finance restoreTransaction', error)
      res.status(500).json({ error: 'Failed to restore transaction' })
    }
  },

  listSections: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<SectionRow>(
        `SELECT ${SECTION_COLUMNS} FROM finance_sections WHERE user_id = $1 ORDER BY month, position, id`,
        [req.userId]
      )
      res.json(rows.map(toSection))
    } catch (error) {
      console.error('finance listSections', error)
      res.status(500).json({ error: 'Failed to fetch sections' })
    }
  },

  // color_index = rang de création dans le mois : chaque section garde sa couleur pour toujours (la
  // couleur suit l'entité, jamais son rang dans un tri ou un filtre).
  createSection: async (req: AuthRequest, res: Response): Promise<void> => {
    const name = readName(req.body)
    const month = req.body?.month
    if (!name || !isValidMonth(month)) {
      res.status(400).json({ error: 'Invalid section' })
      return
    }
    try {
      const { rows } = await pool.query<SectionRow>(
        `INSERT INTO finance_sections (user_id, name, month, color_index, position)
         VALUES ($1, $2, $3,
           (SELECT COALESCE(MAX(color_index) + 1, 0) FROM finance_sections WHERE user_id = $1 AND month = $3),
           (SELECT COALESCE(MAX(position) + 1, 0) FROM finance_sections WHERE user_id = $1 AND month = $3))
         RETURNING ${SECTION_COLUMNS}`,
        [req.userId, name, month]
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
         RETURNING ${SECTION_COLUMNS}`,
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
  // Renvoie la section supprimée et ses lignes, pour que "Annuler" la recrée et les y remette.
  deleteSection: async (req: AuthRequest, res: Response): Promise<void> => {
    const id = Number(req.params.id)
    try {
      const { rows: lines } = await pool.query<{ id: number }>(
        'SELECT id FROM finance_transactions WHERE section_id = $1 AND user_id = $2',
        [id, req.userId]
      )
      const { rows } = await pool.query<SectionRow>(
        `DELETE FROM finance_sections WHERE id = $1 AND user_id = $2 RETURNING ${SECTION_COLUMNS}`,
        [id, req.userId]
      )
      res.json({
        success: true,
        deleted: rows[0] ? { ...toSection(rows[0]), transactionIds: lines.map((l) => l.id) } : null
      })
    } catch (error) {
      console.error('finance deleteSection', error)
      res.status(500).json({ error: 'Failed to delete section' })
    }
  },

  listGroups: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<GroupRow>(
        `SELECT ${GROUP_COLUMNS} FROM finance_groups WHERE user_id = $1 ORDER BY month, position, id`,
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
    const month = req.body?.month
    if (!name || !isValidMonth(month)) {
      res.status(400).json({ error: 'Invalid group' })
      return
    }
    try {
      const { rows } = await pool.query<GroupRow>(
        `INSERT INTO finance_groups (user_id, name, month, color_index, position)
         VALUES ($1, $2, $3,
           (SELECT COALESCE(MAX(color_index) + 1, 0) FROM finance_groups WHERE user_id = $1 AND month = $3),
           (SELECT COALESCE(MAX(position) + 1, 0) FROM finance_groups WHERE user_id = $1 AND month = $3))
         RETURNING ${GROUP_COLUMNS}`,
        [req.userId, name, month]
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
         RETURNING ${GROUP_COLUMNS}`,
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
    const id = Number(req.params.id)
    try {
      const { rows: members } = await pool.query<{ id: number }>(
        'SELECT id FROM finance_sections WHERE group_id = $1 AND user_id = $2 ORDER BY position, id',
        [id, req.userId]
      )
      const { rows } = await pool.query<GroupRow>(
        `DELETE FROM finance_groups WHERE id = $1 AND user_id = $2 RETURNING ${GROUP_COLUMNS}`,
        [id, req.userId]
      )
      res.json({
        success: true,
        deleted: rows[0] ? { ...toGroup(rows[0]), sectionIds: members.map((m) => m.id) } : null
      })
    } catch (error) {
      console.error('finance deleteGroup', error)
      res.status(500).json({ error: 'Failed to delete group' })
    }
  },

  // Restauration d'une section supprimée (Annuler) : mêmes nom, mois, couleur, ordre et groupe, et
  // ses anciennes lignes y reviennent si elles sont toujours non classées.
  restoreSection: async (req: AuthRequest, res: Response): Promise<void> => {
    const { month, colorIndex, position, groupId, transactionIds } = req.body ?? {}
    const name = readName(req.body)
    if (
      !name ||
      !isValidMonth(month) ||
      !Number.isInteger(colorIndex) ||
      !Number.isInteger(position) ||
      !Array.isArray(transactionIds) ||
      !transactionIds.every((id) => Number.isInteger(id))
    ) {
      res.status(400).json({ error: 'Invalid section' })
      return
    }
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      // Le groupe a pu être supprimé entre-temps : la section revient alors sans groupe
      const { rowCount: groupOk } =
        groupId == null
          ? { rowCount: 0 }
          : await client.query('SELECT 1 FROM finance_groups WHERE id = $1 AND user_id = $2', [groupId, req.userId])
      const { rows } = await client.query<SectionRow>(
        `INSERT INTO finance_sections (user_id, name, month, color_index, position, group_id)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${SECTION_COLUMNS}`,
        [req.userId, name, month, colorIndex, position, groupOk ? groupId : null]
      )
      const section = rows[0]!
      const { rows: moved } = await client.query<{ id: number }>(
        `UPDATE finance_transactions SET section_id = $1
         WHERE user_id = $2 AND id = ANY($3::int[]) AND section_id IS NULL AND to_char(date, 'YYYY-MM') = $4
         RETURNING id`,
        [section.id, req.userId, transactionIds, month]
      )
      await client.query('COMMIT')
      res.status(201).json({ section: toSection(section), transactionIds: moved.map((m) => m.id) })
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined)
      console.error('finance restoreSection', error)
      res.status(500).json({ error: 'Failed to restore section' })
    } finally {
      client.release()
    }
  },

  // Restauration d'un groupe supprimé (Annuler) : ses anciennes sections y reviennent si elles
  // sont toujours sans groupe.
  restoreGroup: async (req: AuthRequest, res: Response): Promise<void> => {
    const { month, colorIndex, position, sectionIds } = req.body ?? {}
    const name = readName(req.body)
    if (
      !name ||
      !isValidMonth(month) ||
      !Number.isInteger(colorIndex) ||
      !Number.isInteger(position) ||
      !Array.isArray(sectionIds) ||
      !sectionIds.every((id) => Number.isInteger(id))
    ) {
      res.status(400).json({ error: 'Invalid group' })
      return
    }
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const { rows } = await client.query<GroupRow>(
        `INSERT INTO finance_groups (user_id, name, month, color_index, position)
         VALUES ($1, $2, $3, $4, $5) RETURNING ${GROUP_COLUMNS}`,
        [req.userId, name, month, colorIndex, position]
      )
      const group = rows[0]!
      const { rows: moved } = await client.query<{ id: number }>(
        `UPDATE finance_sections SET group_id = $1
         WHERE user_id = $2 AND id = ANY($3::int[]) AND group_id IS NULL AND month = $4
         RETURNING id`,
        [group.id, req.userId, sectionIds, month]
      )
      await client.query('COMMIT')
      res.status(201).json({ group: toGroup(group), sectionIds: moved.map((m) => m.id) })
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined)
      console.error('finance restoreGroup', error)
      res.status(500).json({ error: 'Failed to restore group' })
    } finally {
      client.release()
    }
  },

  // Reprend les groupes et sections d'un mois dans un autre, vides (aucune opération n'est copiée),
  // avec leurs noms, couleurs, ordre et rattachement aux groupes. Ce qui existe déjà dans le mois
  // cible sous le même nom est réutilisé (pas de doublon) ; le reste s'ajoute après l'existant.
  copyMonth: async (req: AuthRequest, res: Response): Promise<void> => {
    const { from, to } = req.body ?? {}
    if (!isValidMonth(from) || !isValidMonth(to) || from === to) {
      res.status(400).json({ error: 'Invalid months' })
      return
    }
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const groupsOf = async (month: string) =>
        (
          await client.query<GroupRow>(
            `SELECT ${GROUP_COLUMNS} FROM finance_groups WHERE user_id = $1 AND month = $2 ORDER BY position, id`,
            [req.userId, month]
          )
        ).rows
      const sectionsOf = async (month: string) =>
        (
          await client.query<SectionRow>(
            `SELECT ${SECTION_COLUMNS} FROM finance_sections WHERE user_id = $1 AND month = $2 ORDER BY position, id`,
            [req.userId, month]
          )
        ).rows
      const [sourceGroups, sourceSections, targetGroups, targetSections] = [
        await groupsOf(from),
        await sectionsOf(from),
        await groupsOf(to),
        await sectionsOf(to)
      ]
      const groupIdByName = new Map(targetGroups.map((g) => [g.name, g.id]))
      const sectionNames = new Set(targetSections.map((s) => s.name))
      let groupPosition = Math.max(-1, ...targetGroups.map((g) => g.position)) + 1
      let sectionPosition = Math.max(-1, ...targetSections.map((s) => s.position)) + 1

      const newGroupId = new Map<number, number>()
      const createdGroupIds: number[] = []
      const createdSectionIds: number[] = []
      for (const group of sourceGroups) {
        let id = groupIdByName.get(group.name)
        if (id === undefined) {
          const { rows } = await client.query<{ id: number }>(
            `INSERT INTO finance_groups (user_id, name, month, color_index, position) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
            [req.userId, group.name, to, group.color_index, groupPosition++]
          )
          id = rows[0]!.id
          groupIdByName.set(group.name, id)
          createdGroupIds.push(id)
        }
        newGroupId.set(group.id, id)
      }
      for (const section of sourceSections) {
        if (sectionNames.has(section.name)) continue
        const { rows: created } = await client.query<{ id: number }>(
          `INSERT INTO finance_sections (user_id, name, month, color_index, position, group_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [
            req.userId,
            section.name,
            to,
            section.color_index,
            sectionPosition++,
            section.group_id === null ? null : (newGroupId.get(section.group_id) ?? null)
          ]
        )
        sectionNames.add(section.name)
        createdSectionIds.push(created[0]!.id)
      }
      await client.query('COMMIT')
      res.json({
        groups: createdGroupIds.length,
        sections: createdSectionIds.length,
        groupIds: createdGroupIds,
        sectionIds: createdSectionIds
      })
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined)
      console.error('finance copyMonth', error)
      res.status(500).json({ error: 'Failed to copy month' })
    } finally {
      client.release()
    }
  },

  // Notes du compte, une par mois (seulement les mois qui en ont une)
  listNotes: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<{ month: string; content: string; updated_at: Date }>(
        `SELECT month, content, updated_at FROM finance_month_notes WHERE user_id = $1 AND content <> '' ORDER BY month`,
        [req.userId]
      )
      res.json(rows.map((r) => ({ month: r.month, content: r.content, updatedAt: r.updated_at })))
    } catch (error) {
      console.error('finance listNotes', error)
      res.status(500).json({ error: 'Failed to fetch notes' })
    }
  },

  // Note libre d'un mois (remarques perso), 20 000 caractères max ; vide = note effacée
  saveNote: async (req: AuthRequest, res: Response): Promise<void> => {
    const month = req.params.month
    const content = req.body?.content
    if (!isValidMonth(month) || typeof content !== 'string' || content.length > 20000) {
      res.status(400).json({ error: 'Invalid note' })
      return
    }
    try {
      const { rows } = await pool.query<{ updated_at: Date }>(
        `INSERT INTO finance_month_notes (user_id, month, content, updated_at) VALUES ($1, $2, $3, NOW())
         ON CONFLICT (user_id, month) DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()
         RETURNING updated_at`,
        [req.userId, month, content]
      )
      res.json({ month, content, updatedAt: rows[0]!.updated_at })
    } catch (error) {
      console.error('finance saveNote', error)
      res.status(500).json({ error: 'Failed to save note' })
    }
  },

  listAliases: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<AliasRow>(
        'SELECT id, pattern, alias FROM finance_aliases WHERE user_id = $1 ORDER BY lower(pattern)',
        [req.userId]
      )
      res.json(rows.map(toAlias))
    } catch (error) {
      console.error('finance listAliases', error)
      res.status(500).json({ error: 'Failed to fetch aliases' })
    }
  },

  createAlias: async (req: AuthRequest, res: Response): Promise<void> => {
    const input = readAlias(req.body)
    if (!input) {
      res.status(400).json({ error: 'Invalid alias' })
      return
    }
    try {
      const { rows } = await pool.query<AliasRow>(
        'INSERT INTO finance_aliases (user_id, pattern, alias) VALUES ($1, $2, $3) RETURNING id, pattern, alias',
        [req.userId, input.pattern, input.alias]
      )
      res.status(201).json(toAlias(rows[0]!))
    } catch (error) {
      if (isUniqueViolation(error)) {
        res.status(409).json({ error: 'Pattern already exists' })
        return
      }
      console.error('finance createAlias', error)
      res.status(500).json({ error: 'Failed to create alias' })
    }
  },

  updateAlias: async (req: AuthRequest, res: Response): Promise<void> => {
    const input = readAlias(req.body)
    if (!input) {
      res.status(400).json({ error: 'Invalid alias' })
      return
    }
    try {
      const { rows } = await pool.query<AliasRow>(
        `UPDATE finance_aliases SET pattern = $1, alias = $2 WHERE id = $3 AND user_id = $4
         RETURNING id, pattern, alias`,
        [input.pattern, input.alias, Number(req.params.id), req.userId]
      )
      if (!rows[0]) {
        res.status(404).json({ error: 'Alias not found' })
        return
      }
      res.json(toAlias(rows[0]))
    } catch (error) {
      if (isUniqueViolation(error)) {
        res.status(409).json({ error: 'Pattern already exists' })
        return
      }
      console.error('finance updateAlias', error)
      res.status(500).json({ error: 'Failed to update alias' })
    }
  },

  deleteAlias: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      await pool.query('DELETE FROM finance_aliases WHERE id = $1 AND user_id = $2', [
        Number(req.params.id),
        req.userId
      ])
      res.json({ success: true })
    } catch (error) {
      console.error('finance deleteAlias', error)
      res.status(500).json({ error: 'Failed to delete alias' })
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
