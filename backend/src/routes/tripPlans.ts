import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId, resolveUserIdByUsername } from '../lib/ownership.js'

interface TripPlanRow {
  id: number
  user_id: number
  title: string
  destination: string
  start_date: string | null
  end_date: string | null
  created_at: string
}

interface TripParticipantRow {
  id: number
  trip_plan_id: number
  user_id: number | null
  display_name: string
  role: string
  username: string | null
  avatar_url: string | null
}

interface TripItemRow {
  id: number
  trip_plan_id: number
  type: string
  position: number
  title: string | null
  start_date: string | null
  end_date: string | null
  note_text: string | null
  transport_type: string | null
  latitude: number | null
  longitude: number | null
  amount: string | null
  currency: string
  payer_participant_ids: string | null
}

interface TripPlaceRow {
  id: number
  trip_item_id: number
  position: number
  address_id: number | null
  title: string
  latitude: number
  longitude: number
  photo_url: string | null
  note_text: string | null
  amount: string | null
  currency: string
  payer_participant_ids: string | null
  typeOfAdress: string
  day_date: string | null
  time_of_day: string | null
}

interface TripTicketRow {
  id: number
  trip_item_id: number
  day_date: string
  position: number
  transport_type: string
  departure_place: string | null
  arrival_place: string | null
  departure_time: string | null
  arrival_time: string | null
  note_text: string | null
  amount: string | null
  currency: string
  payer_participant_ids: string | null
}

// `trip_items.start_date`/`end_date` restent des chaînes libres "DD/MM/YYYY" (cf. commentaire
// existant plus bas) — converties en ISO seulement le temps de comparer avec `day_date` (colonne
// DATE native de trip_places/trip_tickets) lors d'un rétrécissement de plage (cf. updateItem).
function ddmmyyyyToISO(value: string): string | null {
  const parts = value.split('/')
  if (parts.length !== 3) return null
  const [day, month, year] = parts.map(Number)
  if (!day || !month || !year) return null
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

const TIME_OF_DAY_VALUES = new Set(['morning', 'noon', 'afternoon', 'evening', 'night'])
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function normalizeDayDate(value: unknown): string | null {
  return typeof value === 'string' && ISO_DATE_RE.test(value) ? value : null
}

function normalizeTimeOfDay(value: unknown): string | null {
  return typeof value === 'string' && TIME_OF_DAY_VALUES.has(value) ? value : null
}

// Un item/lieu qui porte un montant EST une dépense (pas de table dédiée, cf. server.ts) —
// `payerParticipantIds` vide/absent = répartie entre TOUS les participants du plan.
function parsePayerIds(raw: string | null): number[] | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((v): v is number => typeof v === 'number') : null
  } catch {
    return null
  }
}

function rowToParticipant(r: TripParticipantRow) {
  return {
    id: r.id,
    userId: r.user_id ?? undefined,
    username: r.username ?? undefined,
    avatarUrl: r.avatar_url ?? undefined,
    displayName: r.display_name,
    role: r.role,
    hasAccount: r.user_id !== null
  }
}

function rowToItem(r: TripItemRow) {
  return {
    id: r.id,
    type: r.type as 'block' | 'note',
    position: r.position,
    title: r.title ?? undefined,
    startDate: r.start_date ?? undefined,
    endDate: r.end_date ?? undefined,
    noteText: r.note_text ?? undefined,
    transportType: r.transport_type ?? undefined,
    latitude: r.latitude ?? undefined,
    longitude: r.longitude ?? undefined,
    amount: r.amount !== null ? Number(r.amount) : undefined,
    currency: r.currency,
    payerParticipantIds: parsePayerIds(r.payer_participant_ids) ?? undefined,
    places: [] as ReturnType<typeof rowToPlace>[],
    tickets: [] as ReturnType<typeof rowToTicket>[]
  }
}

function parseTypeOfAdress(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

function rowToPlace(r: TripPlaceRow) {
  return {
    id: r.id,
    tripItemId: r.trip_item_id,
    position: r.position,
    addressId: r.address_id ?? undefined,
    title: r.title,
    latitude: r.latitude,
    longitude: r.longitude,
    photoUrl: r.photo_url ?? undefined,
    noteText: r.note_text ?? undefined,
    amount: r.amount !== null ? Number(r.amount) : undefined,
    currency: r.currency,
    payerParticipantIds: parsePayerIds(r.payer_participant_ids) ?? undefined,
    typeOfAdress: parseTypeOfAdress(r.typeOfAdress),
    dayDate: r.day_date ?? undefined,
    timeOfDay: r.time_of_day ?? undefined
  }
}

function rowToTicket(r: TripTicketRow) {
  return {
    id: r.id,
    tripItemId: r.trip_item_id,
    dayDate: r.day_date,
    position: r.position,
    transportType: r.transport_type,
    departurePlace: r.departure_place ?? undefined,
    arrivalPlace: r.arrival_place ?? undefined,
    departureTime: r.departure_time ?? undefined,
    arrivalTime: r.arrival_time ?? undefined,
    noteText: r.note_text ?? undefined,
    amount: r.amount !== null ? Number(r.amount) : undefined,
    currency: r.currency,
    payerParticipantIds: parsePayerIds(r.payer_participant_ids) ?? undefined
  }
}

// `pg` parse par défaut une colonne DATE en objet Date JS (à minuit heure LOCALE du serveur), ce qui
// peut décaler le jour d'un cran selon le fuseau — `to_char(<col>, 'YYYY-MM-DD')` dans chaque SELECT
// ci-dessous contourne ça en renvoyant directement une chaîne ISO, jamais reparsée côté driver.
const dayDateSelect = (column: string) => `to_char(${column}, 'YYYY-MM-DD') AS day_date`

// Chargée une seule fois par requête, réutilisée par tous les handlers pour trancher
// propriétaire/collaborateur/aucun accès — un plan de voyage n'a pas de notion de visibilité
// publique (contrairement aux albums/adresses) : soit on est dedans, soit le plan n'existe pas
// pour nous (404, pas 403, pour ne pas révéler son existence à un tiers).
async function loadPlanAccess(planId: number, userId: number | null) {
  const { rows } = await pool.query<TripPlanRow>('SELECT * FROM trip_plans WHERE id = $1', [planId])
  const plan = rows[0]
  if (!plan) return null
  const { rows: participants } = await pool.query<TripParticipantRow>(
    `SELECT tp.*, u.username, u.avatar_url
     FROM trip_participants tp
     LEFT JOIN users u ON u.id = tp.user_id
     WHERE tp.trip_plan_id = $1
     ORDER BY tp.id ASC`,
    [planId]
  )
  const isOwner = userId !== null && plan.user_id === userId
  // Un participant lié à un compte peut éditer le plan (collaborateur) — un participant sans
  // compte (user_id NULL) n'a par construction aucun moyen de s'authentifier pour y accéder.
  const canEdit = isOwner || (userId !== null && participants.some((p) => p.user_id === userId))
  const canAccess = canEdit
  return { plan, participants, isOwner, canEdit, canAccess }
}

export const tripPlansRoutes = {
  create: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const { title, destination, startDate, endDate, latitude, longitude } = req.body as {
      title?: unknown
      destination?: unknown
      startDate?: unknown
      endDate?: unknown
      latitude?: unknown
      longitude?: unknown
    }
    if (typeof destination !== 'string' || !destination.trim()) {
      res.status(400).json({ error: 'La destination est requise' })
      return
    }
    const finalTitle = typeof title === 'string' && title.trim() ? title.trim() : destination.trim()

    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO trip_plans (user_id, title, destination, start_date, end_date)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [
        userId,
        finalTitle,
        destination.trim(),
        typeof startDate === 'string' && startDate ? startDate : null,
        typeof endDate === 'string' && endDate ? endDate : null
      ]
    )
    const planId = rows[0]!.id

    const { rows: userRows } = await pool.query<{ display_name: string | null; username: string }>(
      'SELECT display_name, username FROM users WHERE id = $1',
      [userId]
    )
    await pool.query(
      `INSERT INTO trip_participants (trip_plan_id, user_id, display_name, role) VALUES ($1, $2, $3, 'owner')`,
      [planId, userId, userRows[0]?.display_name || userRows[0]?.username || 'Moi']
    )

    // Premier bloc auto-créé au nom de la destination saisie, mêmes dates que le plan — c'est le
    // point de départ décrit par l'utilisateur ("Turin, 5 au 15 octobre" -> bloc "Turin" affiché
    // immédiatement, prêt à recevoir des adresses).
    const lat = typeof latitude === 'number' && Number.isFinite(latitude) ? latitude : null
    const lng = typeof longitude === 'number' && Number.isFinite(longitude) ? longitude : null
    await pool.query(
      `INSERT INTO trip_items (trip_plan_id, type, position, title, start_date, end_date, latitude, longitude)
       VALUES ($1, 'block', 0, $2, $3, $4, $5, $6)`,
      [planId, destination.trim(), typeof startDate === 'string' ? startDate : null, typeof endDate === 'string' ? endDate : null, lat, lng]
    )

    res.status(201).json({ id: planId })
  },

  browse: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    const { rows } = await pool.query<TripPlanRow & { item_count: string; place_count: string }>(
      `SELECT DISTINCT tp.*,
              (SELECT COUNT(*) FROM trip_items WHERE trip_plan_id = tp.id) AS item_count,
              (SELECT COUNT(*) FROM trip_places pl JOIN trip_items it ON it.id = pl.trip_item_id WHERE it.trip_plan_id = tp.id) AS place_count
       FROM trip_plans tp
       LEFT JOIN trip_participants pt ON pt.trip_plan_id = tp.id AND pt.user_id = $1
       WHERE tp.user_id = $1 OR pt.user_id = $1
       ORDER BY tp.created_at DESC`,
      [userId]
    )
    res.json(
      rows.map((r) => ({
        id: r.id,
        title: r.title,
        destination: r.destination,
        startDate: r.start_date ?? undefined,
        endDate: r.end_date ?? undefined,
        isOwner: r.user_id === userId,
        itemCount: Number(r.item_count),
        placeCount: Number(r.place_count)
      }))
    )
  },

  getById: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    const { plan, participants, isOwner, canEdit } = access

    const { rows: itemRows } = await pool.query<TripItemRow>(
      'SELECT * FROM trip_items WHERE trip_plan_id = $1 ORDER BY position ASC, id ASC',
      [planId]
    )
    const { rows: placeRows } = await pool.query<TripPlaceRow>(
      `SELECT pl.id, pl.trip_item_id, pl.position, pl.address_id, pl.title, pl.latitude, pl.longitude,
              pl.photo_url, pl.note_text, pl.amount, pl.currency, pl.payer_participant_ids, pl."typeOfAdress",
              ${dayDateSelect('pl.day_date')}, pl.time_of_day
       FROM trip_places pl
       JOIN trip_items it ON it.id = pl.trip_item_id
       WHERE it.trip_plan_id = $1
       ORDER BY pl.position ASC, pl.id ASC`,
      [planId]
    )
    const { rows: ticketRows } = await pool.query<TripTicketRow>(
      `SELECT tk.id, tk.trip_item_id, ${dayDateSelect('tk.day_date')}, tk.position,
              tk.transport_type, tk.departure_place, tk.arrival_place, tk.departure_time, tk.arrival_time,
              tk.note_text, tk.amount, tk.currency, tk.payer_participant_ids
       FROM trip_tickets tk
       JOIN trip_items it ON it.id = tk.trip_item_id
       WHERE it.trip_plan_id = $1
       ORDER BY tk.position ASC, tk.id ASC`,
      [planId]
    )

    const items = itemRows.map(rowToItem)
    const itemById = new Map(items.map((it) => [it.id, it]))
    for (const placeRow of placeRows) {
      itemById.get(placeRow.trip_item_id)?.places.push(rowToPlace(placeRow))
    }
    for (const ticketRow of ticketRows) {
      itemById.get(ticketRow.trip_item_id)?.tickets.push(rowToTicket(ticketRow))
    }

    // Budget : chaque item/lieu portant un montant EST une dépense, répartie également entre ses
    // `payerParticipantIds` (ou tout le monde si non précisé). Groupé PAR DEVISE plutôt qu'un seul
    // total global : pas de taux de change disponible, mélanger des montants en EUR et en USD dans
    // une même somme donnerait un chiffre faux plutôt qu'une simplification honnête.
    const participantDtos = participants.map(rowToParticipant)
    const allParticipantIds = participantDtos.map((p) => p.id)
    const byCurrency = new Map<string, { total: number; byParticipant: Map<number, number> }>()
    const applyExpense = (amount: number | undefined, currency: string, payerIds: number[] | undefined) => {
      if (!amount) return
      const targets = payerIds && payerIds.length ? payerIds.filter((id) => allParticipantIds.includes(id)) : allParticipantIds
      if (!targets.length) return
      if (!byCurrency.has(currency)) byCurrency.set(currency, { total: 0, byParticipant: new Map() })
      const bucket = byCurrency.get(currency)!
      bucket.total += amount
      const share = amount / targets.length
      for (const pid of targets) bucket.byParticipant.set(pid, (bucket.byParticipant.get(pid) ?? 0) + share)
    }
    for (const item of items) {
      applyExpense(item.amount, item.currency, item.payerParticipantIds)
      for (const place of item.places) applyExpense(place.amount, place.currency, place.payerParticipantIds)
    }

    res.json({
      id: plan.id,
      title: plan.title,
      destination: plan.destination,
      startDate: plan.start_date ?? undefined,
      endDate: plan.end_date ?? undefined,
      isOwner,
      canEdit,
      participants: participantDtos,
      items,
      budget: {
        byCurrency: [...byCurrency.entries()].map(([currency, bucket]) => ({
          currency,
          total: Math.round(bucket.total * 100) / 100,
          byParticipant: participantDtos
            .filter((p) => (bucket.byParticipant.get(p.id) ?? 0) > 0)
            .map((p) => ({
              participantId: p.id,
              displayName: p.displayName,
              amount: Math.round((bucket.byParticipant.get(p.id) ?? 0) * 100) / 100
            }))
        }))
      }
    })
  },

  update: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé à modifier ce plan' })
      return
    }
    const { title, startDate, endDate } = req.body as { title?: unknown; startDate?: unknown; endDate?: unknown }
    const nextTitle = typeof title === 'string' && title.trim() ? title.trim() : access.plan.title
    const nextStart = startDate === null ? null : typeof startDate === 'string' && startDate ? startDate : access.plan.start_date
    const nextEnd = endDate === null ? null : typeof endDate === 'string' && endDate ? endDate : access.plan.end_date
    await pool.query('UPDATE trip_plans SET title = $1, start_date = $2, end_date = $3, updated_at = NOW() WHERE id = $4', [
      nextTitle,
      nextStart,
      nextEnd,
      planId
    ])
    res.json({ success: true })
  },

  remove: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.isOwner && !req.isAdmin) {
      res.status(403).json({ error: 'Non autorisé à supprimer ce plan' })
      return
    }
    await pool.query('DELETE FROM trip_plans WHERE id = $1', [planId])
    res.json({ success: true })
  },

  // ─── Items (blocs / notes) ─────────────────────────────────────────────────
  addItem: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    const body = req.body as {
      type?: unknown
      title?: unknown
      startDate?: unknown
      endDate?: unknown
      noteText?: unknown
      transportType?: unknown
      latitude?: unknown
      longitude?: unknown
      afterItemId?: unknown
    }
    const type = body.type === 'note' ? 'note' : 'block'

    const { rows: maxRows } = await pool.query<{ max_position: number | null }>(
      'SELECT MAX(position) AS max_position FROM trip_items WHERE trip_plan_id = $1',
      [planId]
    )
    let position = (maxRows[0]?.max_position ?? -1) + 1

    // Insertion juste après un item précis (ex: "ajouter un bloc après Florence") : décale tous les
    // suivants d'un cran plutôt que d'ajouter systématiquement à la fin.
    if (typeof body.afterItemId === 'number') {
      const { rows: afterRows } = await pool.query<{ position: number }>(
        'SELECT position FROM trip_items WHERE id = $1 AND trip_plan_id = $2',
        [body.afterItemId, planId]
      )
      if (afterRows[0]) {
        position = afterRows[0].position + 1
        await pool.query('UPDATE trip_items SET position = position + 1 WHERE trip_plan_id = $1 AND position >= $2', [planId, position])
      }
    }

    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO trip_items (trip_plan_id, type, position, title, start_date, end_date, note_text, transport_type, latitude, longitude)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [
        planId,
        type,
        position,
        typeof body.title === 'string' ? body.title.trim() : null,
        typeof body.startDate === 'string' && body.startDate ? body.startDate : null,
        typeof body.endDate === 'string' && body.endDate ? body.endDate : null,
        typeof body.noteText === 'string' ? body.noteText : null,
        typeof body.transportType === 'string' ? body.transportType : null,
        typeof body.latitude === 'number' ? body.latitude : null,
        typeof body.longitude === 'number' ? body.longitude : null
      ]
    )
    res.status(201).json({ id: rows[0]!.id })
  },

  updateItem: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const itemId = parseInt(req.params.itemId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    const { rows: existingRows } = await pool.query<TripItemRow>('SELECT * FROM trip_items WHERE id = $1 AND trip_plan_id = $2', [
      itemId,
      planId
    ])
    const existing = existingRows[0]
    if (!existing) {
      res.status(404).json({ error: 'Élément introuvable' })
      return
    }
    const body = req.body as {
      title?: unknown
      startDate?: unknown
      endDate?: unknown
      noteText?: unknown
      transportType?: unknown
      amount?: unknown
      currency?: unknown
      payerParticipantIds?: unknown
    }
    const next = {
      title: body.title !== undefined ? (typeof body.title === 'string' ? body.title.trim() || null : null) : existing.title,
      start_date: body.startDate !== undefined ? (typeof body.startDate === 'string' && body.startDate ? body.startDate : null) : existing.start_date,
      end_date: body.endDate !== undefined ? (typeof body.endDate === 'string' && body.endDate ? body.endDate : null) : existing.end_date,
      note_text: body.noteText !== undefined ? (typeof body.noteText === 'string' ? body.noteText : null) : existing.note_text,
      transport_type:
        body.transportType !== undefined ? (typeof body.transportType === 'string' ? body.transportType || null : null) : existing.transport_type,
      // Math.max(0, ...) : filet de sécurité serveur en plus du `min="0"` frontend (une dépense
      // négative n'a pas de sens ici, pas de notion de remboursement/crédit dans ce budget).
      amount: body.amount !== undefined ? (typeof body.amount === 'number' && Number.isFinite(body.amount) ? Math.max(0, body.amount) : null) : existing.amount,
      currency: body.currency !== undefined && typeof body.currency === 'string' ? body.currency : existing.currency,
      payer_participant_ids:
        body.payerParticipantIds !== undefined
          ? Array.isArray(body.payerParticipantIds) && body.payerParticipantIds.length
            ? JSON.stringify(body.payerParticipantIds)
            : null
          : existing.payer_participant_ids
    }
    await pool.query(
      `UPDATE trip_items SET title = $1, start_date = $2, end_date = $3, note_text = $4, transport_type = $5,
              amount = $6, currency = $7, payer_participant_ids = $8
       WHERE id = $9`,
      [next.title, next.start_date, next.end_date, next.note_text, next.transport_type, next.amount, next.currency, next.payer_participant_ids, itemId]
    )

    // Rétrécissement des dates d'un bloc (demande explicite, confirmé côté frontend avant l'appel) :
    // tout lieu/billet dont le jour tombe désormais hors de la nouvelle plage est supprimé — le
    // backend reste la source de vérité (protège aussi contre un état client périmé), le frontend
    // ne fait qu'avertir avant d'envoyer la requête.
    if ((body.startDate !== undefined || body.endDate !== undefined) && next.start_date && next.end_date) {
      const newStartISO = ddmmyyyyToISO(next.start_date)
      const newEndISO = ddmmyyyyToISO(next.end_date)
      if (newStartISO && newEndISO) {
        await pool.query(
          `DELETE FROM trip_places WHERE trip_item_id = $1 AND day_date IS NOT NULL AND day_date NOT BETWEEN $2 AND $3`,
          [itemId, newStartISO, newEndISO]
        )
        await pool.query(`DELETE FROM trip_tickets WHERE trip_item_id = $1 AND day_date NOT BETWEEN $2 AND $3`, [
          itemId,
          newStartISO,
          newEndISO
        ])
      }
    }

    res.json({ success: true })
  },

  removeItem: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const itemId = parseInt(req.params.itemId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    await pool.query('DELETE FROM trip_items WHERE id = $1 AND trip_plan_id = $2', [itemId, planId])
    res.json({ success: true })
  },

  reorderItems: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    const { orderedIds } = req.body as { orderedIds?: unknown }
    if (!Array.isArray(orderedIds)) {
      res.status(400).json({ error: 'orderedIds invalide' })
      return
    }
    for (let i = 0; i < orderedIds.length; i++) {
      await pool.query('UPDATE trip_items SET position = $1 WHERE id = $2 AND trip_plan_id = $3', [i, orderedIds[i], planId])
    }
    res.json({ success: true })
  },

  // ─── Lieux d'un bloc ─────────────────────────────────────────────────────
  addPlace: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const itemId = parseInt(req.params.itemId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    const body = req.body as {
      addressId?: unknown
      title?: unknown
      latitude?: unknown
      longitude?: unknown
      photoUrl?: unknown
      typeOfAdress?: unknown
      dayDate?: unknown
      timeOfDay?: unknown
    }
    if (typeof body.title !== 'string' || !body.title.trim() || typeof body.latitude !== 'number' || typeof body.longitude !== 'number') {
      res.status(400).json({ error: 'title/latitude/longitude requis' })
      return
    }
    const { rows: maxRows } = await pool.query<{ max_position: number | null }>(
      'SELECT MAX(position) AS max_position FROM trip_places WHERE trip_item_id = $1',
      [itemId]
    )
    const position = (maxRows[0]?.max_position ?? -1) + 1
    const typeOfAdress = Array.isArray(body.typeOfAdress) ? body.typeOfAdress.filter((v): v is string => typeof v === 'string') : []
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO trip_places (trip_item_id, position, address_id, title, latitude, longitude, photo_url, "typeOfAdress", day_date, time_of_day)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [
        itemId,
        position,
        typeof body.addressId === 'number' ? body.addressId : null,
        body.title.trim(),
        body.latitude,
        body.longitude,
        typeof body.photoUrl === 'string' ? body.photoUrl : null,
        JSON.stringify(typeOfAdress),
        normalizeDayDate(body.dayDate),
        normalizeTimeOfDay(body.timeOfDay)
      ]
    )
    res.status(201).json({ id: rows[0]!.id })
  },

  updatePlace: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const placeId = parseInt(req.params.placeId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    const { rows: existingRows } = await pool.query<TripPlaceRow>(
      `SELECT pl.id, pl.trip_item_id, pl.position, pl.address_id, pl.title, pl.latitude, pl.longitude,
              pl.photo_url, pl.note_text, pl.amount, pl.currency, pl.payer_participant_ids, pl."typeOfAdress",
              ${dayDateSelect('pl.day_date')}, pl.time_of_day
       FROM trip_places pl JOIN trip_items it ON it.id = pl.trip_item_id WHERE pl.id = $1 AND it.trip_plan_id = $2`,
      [placeId, planId]
    )
    const existing = existingRows[0]
    if (!existing) {
      res.status(404).json({ error: 'Lieu introuvable' })
      return
    }
    const body = req.body as {
      noteText?: unknown
      amount?: unknown
      currency?: unknown
      payerParticipantIds?: unknown
      dayDate?: unknown
      timeOfDay?: unknown
    }
    const next = {
      note_text: body.noteText !== undefined ? (typeof body.noteText === 'string' ? body.noteText : null) : existing.note_text,
      // Math.max(0, ...) : filet de sécurité serveur en plus du `min="0"` frontend (une dépense
      // négative n'a pas de sens ici, pas de notion de remboursement/crédit dans ce budget).
      amount: body.amount !== undefined ? (typeof body.amount === 'number' && Number.isFinite(body.amount) ? Math.max(0, body.amount) : null) : existing.amount,
      currency: body.currency !== undefined && typeof body.currency === 'string' ? body.currency : existing.currency,
      payer_participant_ids:
        body.payerParticipantIds !== undefined
          ? Array.isArray(body.payerParticipantIds) && body.payerParticipantIds.length
            ? JSON.stringify(body.payerParticipantIds)
            : null
          : existing.payer_participant_ids,
      day_date: body.dayDate !== undefined ? normalizeDayDate(body.dayDate) : existing.day_date,
      time_of_day: body.timeOfDay !== undefined ? normalizeTimeOfDay(body.timeOfDay) : existing.time_of_day
    }
    await pool.query(
      `UPDATE trip_places SET note_text = $1, amount = $2, currency = $3, payer_participant_ids = $4, day_date = $5, time_of_day = $6 WHERE id = $7`,
      [next.note_text, next.amount, next.currency, next.payer_participant_ids, next.day_date, next.time_of_day, placeId]
    )
    res.json({ success: true })
  },

  removePlace: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const placeId = parseInt(req.params.placeId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    await pool.query(
      `DELETE FROM trip_places WHERE id = $1 AND trip_item_id IN (SELECT id FROM trip_items WHERE trip_plan_id = $2)`,
      [placeId, planId]
    )
    res.json({ success: true })
  },

  reorderPlaces: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const itemId = parseInt(req.params.itemId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    const { orderedIds } = req.body as { orderedIds?: unknown }
    if (!Array.isArray(orderedIds)) {
      res.status(400).json({ error: 'orderedIds invalide' })
      return
    }
    for (let i = 0; i < orderedIds.length; i++) {
      await pool.query('UPDATE trip_places SET position = $1 WHERE id = $2 AND trip_item_id = $3', [i, orderedIds[i], itemId])
    }
    res.json({ success: true })
  },

  // ─── Billets de transport d'un bloc (mêmes contrôles d'accès que les lieux ci-dessus) ──────
  addTicket: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const itemId = parseInt(req.params.itemId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    const body = req.body as {
      dayDate?: unknown
      transportType?: unknown
      departurePlace?: unknown
      arrivalPlace?: unknown
      departureTime?: unknown
      arrivalTime?: unknown
      noteText?: unknown
    }
    const dayDate = normalizeDayDate(body.dayDate)
    if (!dayDate) {
      res.status(400).json({ error: 'dayDate requis (YYYY-MM-DD)' })
      return
    }
    const { rows: maxRows } = await pool.query<{ max_position: number | null }>(
      'SELECT MAX(position) AS max_position FROM trip_tickets WHERE trip_item_id = $1',
      [itemId]
    )
    const position = (maxRows[0]?.max_position ?? -1) + 1
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO trip_tickets (trip_item_id, day_date, position, transport_type, departure_place, arrival_place, departure_time, arrival_time, note_text)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [
        itemId,
        dayDate,
        position,
        typeof body.transportType === 'string' && body.transportType ? body.transportType : 'train',
        typeof body.departurePlace === 'string' ? body.departurePlace : null,
        typeof body.arrivalPlace === 'string' ? body.arrivalPlace : null,
        typeof body.departureTime === 'string' ? body.departureTime : null,
        typeof body.arrivalTime === 'string' ? body.arrivalTime : null,
        typeof body.noteText === 'string' ? body.noteText : null
      ]
    )
    res.status(201).json({ id: rows[0]!.id })
  },

  updateTicket: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const ticketId = parseInt(req.params.ticketId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    const { rows: existingRows } = await pool.query<TripTicketRow>(
      `SELECT tk.id, tk.trip_item_id, ${dayDateSelect('tk.day_date')}, tk.position,
              tk.transport_type, tk.departure_place, tk.arrival_place, tk.departure_time, tk.arrival_time,
              tk.note_text, tk.amount, tk.currency, tk.payer_participant_ids
       FROM trip_tickets tk JOIN trip_items it ON it.id = tk.trip_item_id WHERE tk.id = $1 AND it.trip_plan_id = $2`,
      [ticketId, planId]
    )
    const existing = existingRows[0]
    if (!existing) {
      res.status(404).json({ error: 'Billet introuvable' })
      return
    }
    const body = req.body as {
      dayDate?: unknown
      transportType?: unknown
      departurePlace?: unknown
      arrivalPlace?: unknown
      departureTime?: unknown
      arrivalTime?: unknown
      noteText?: unknown
      amount?: unknown
      currency?: unknown
      payerParticipantIds?: unknown
    }
    const next = {
      day_date: body.dayDate !== undefined ? normalizeDayDate(body.dayDate) ?? existing.day_date : existing.day_date,
      transport_type: body.transportType !== undefined && typeof body.transportType === 'string' && body.transportType ? body.transportType : existing.transport_type,
      departure_place: body.departurePlace !== undefined ? (typeof body.departurePlace === 'string' ? body.departurePlace : null) : existing.departure_place,
      arrival_place: body.arrivalPlace !== undefined ? (typeof body.arrivalPlace === 'string' ? body.arrivalPlace : null) : existing.arrival_place,
      departure_time: body.departureTime !== undefined ? (typeof body.departureTime === 'string' ? body.departureTime : null) : existing.departure_time,
      arrival_time: body.arrivalTime !== undefined ? (typeof body.arrivalTime === 'string' ? body.arrivalTime : null) : existing.arrival_time,
      note_text: body.noteText !== undefined ? (typeof body.noteText === 'string' ? body.noteText : null) : existing.note_text,
      amount: body.amount !== undefined ? (typeof body.amount === 'number' && Number.isFinite(body.amount) ? Math.max(0, body.amount) : null) : existing.amount,
      currency: body.currency !== undefined && typeof body.currency === 'string' ? body.currency : existing.currency,
      payer_participant_ids:
        body.payerParticipantIds !== undefined
          ? Array.isArray(body.payerParticipantIds) && body.payerParticipantIds.length
            ? JSON.stringify(body.payerParticipantIds)
            : null
          : existing.payer_participant_ids
    }
    await pool.query(
      `UPDATE trip_tickets SET day_date = $1, transport_type = $2, departure_place = $3, arrival_place = $4,
              departure_time = $5, arrival_time = $6, note_text = $7, amount = $8, currency = $9, payer_participant_ids = $10
       WHERE id = $11`,
      [
        next.day_date,
        next.transport_type,
        next.departure_place,
        next.arrival_place,
        next.departure_time,
        next.arrival_time,
        next.note_text,
        next.amount,
        next.currency,
        next.payer_participant_ids,
        ticketId
      ]
    )
    res.json({ success: true })
  },

  removeTicket: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const ticketId = parseInt(req.params.ticketId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    await pool.query(
      `DELETE FROM trip_tickets WHERE id = $1 AND trip_item_id IN (SELECT id FROM trip_items WHERE trip_plan_id = $2)`,
      [ticketId, planId]
    )
    res.json({ success: true })
  },

  reorderTickets: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const itemId = parseInt(req.params.itemId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    const { orderedIds } = req.body as { orderedIds?: unknown }
    if (!Array.isArray(orderedIds)) {
      res.status(400).json({ error: 'orderedIds invalide' })
      return
    }
    for (let i = 0; i < orderedIds.length; i++) {
      await pool.query('UPDATE trip_tickets SET position = $1 WHERE id = $2 AND trip_item_id = $3', [i, orderedIds[i], itemId])
    }
    res.json({ success: true })
  },

  // Suggestions pour un bloc : d'abord mes propres adresses correspondant à son nom de
  // ville/lieu, puis TOUTES les adresses des autres utilisateurs (demande explicite : plus
  // seulement celles présentes dans une liste communautaire) — en respectant la confidentialité de
  // leur compte (comptes privés exclus sauf si on les suit, même règle que partout ailleurs dans
  // l'app, cf. ownership.ts). Jamais d'appel à une API externe payante, on valorise le contenu déjà
  // présent dans l'app (cf. discussion produit).
  recommendedPlaces: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const itemId = parseInt(req.params.itemId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    const { rows: itemRows } = await pool.query<{ title: string | null }>(
      'SELECT title FROM trip_items WHERE id = $1 AND trip_plan_id = $2',
      [itemId, planId]
    )
    const cityQuery = itemRows[0]?.title?.trim()
    if (!cityQuery) {
      res.json([])
      return
    }
    const like = `%${cityQuery}%`

    interface CandidateRow {
      id: number
      title: string
      locationName: string
      city: string | null
      country: string
      latitude: number
      longitude: number
      mainPicSrc: string
      typeOfAdress: string
      source: string
    }

    // Exclut le type "Ville/Village" (ADRESSE_TYPE.VILLE) : une recommandation "à visiter" n'a pas
    // de sens pour l'entrée qui représente la ville elle-même (souvent la ville de recherche du
    // bloc en question, retrouvée telle quelle par le ILIKE ci-dessus).
    const { rows: ownRows } = await pool.query<CandidateRow>(
      `SELECT id, title, "locationName", city, country, latitude, longitude, "mainPicSrc", "typeOfAdress", 'mine' AS source
       FROM addresses
       WHERE user_id = $1 AND (city ILIKE $2 OR "locationName" ILIKE $2 OR title ILIKE $2)
         AND id NOT IN (SELECT address_id FROM trip_places WHERE trip_item_id = $3 AND address_id IS NOT NULL)
         AND NOT ("typeOfAdress"::jsonb ? 'Ville/Village')
       ORDER BY id DESC
       LIMIT 10`,
      [userId, like, itemId]
    )
    const { rows: otherRows } = await pool.query<CandidateRow>(
      `SELECT a.id, a.title, a."locationName", a.city, a.country, a.latitude, a.longitude, a."mainPicSrc", a."typeOfAdress", 'other' AS source
       FROM addresses a
       JOIN users u ON u.id = a.user_id
       WHERE a.user_id != $1
         AND (a.city ILIKE $2 OR a."locationName" ILIKE $2 OR a.title ILIKE $2)
         AND a.id NOT IN (SELECT address_id FROM trip_places WHERE trip_item_id = $3 AND address_id IS NOT NULL)
         AND NOT (a."typeOfAdress"::jsonb ? 'Ville/Village')
         AND (NOT u.is_private OR u.id IN (SELECT followed_id FROM follows WHERE follower_id = $1))
       ORDER BY a.id DESC
       LIMIT 10`,
      [userId, like, itemId]
    )

    const seen = new Set<number>()
    const merged = [...ownRows, ...otherRows].filter((r) => {
      if (seen.has(r.id)) return false
      seen.add(r.id)
      return true
    })

    res.json(
      merged.slice(0, 12).map((r) => ({
        addressId: r.id,
        title: r.title,
        locationName: r.locationName,
        city: r.city ?? undefined,
        country: r.country,
        latitude: r.latitude,
        longitude: r.longitude,
        photoUrl: r.mainPicSrc || undefined,
        typeOfAdress: parseTypeOfAdress(r.typeOfAdress),
        source: r.source as 'mine' | 'other'
      }))
    )
  },

  // ─── Participants ────────────────────────────────────────────────────────
  // Réservé au propriétaire (simplicité : un seul point de contrôle sur qui peut être invité/
  // retiré, plutôt qu'une cascade de permissions entre collaborateurs).
  addParticipant: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.isOwner) {
      res.status(403).json({ error: "Seul le créateur du plan peut gérer les participants" })
      return
    }
    const { displayName, username } = req.body as { displayName?: unknown; username?: unknown }
    let linkedUserId: number | null = null
    let finalDisplayName = typeof displayName === 'string' ? displayName.trim() : ''

    if (typeof username === 'string' && username.trim()) {
      linkedUserId = await resolveUserIdByUsername(username.trim())
      if (!linkedUserId) {
        res.status(404).json({ error: 'Utilisateur introuvable' })
        return
      }
      if (access.participants.some((p) => p.user_id === linkedUserId)) {
        res.status(409).json({ error: 'Cet utilisateur participe déjà à ce plan' })
        return
      }
      if (!finalDisplayName) {
        const { rows: userRows } = await pool.query<{ display_name: string | null; username: string }>(
          'SELECT display_name, username FROM users WHERE id = $1',
          [linkedUserId]
        )
        finalDisplayName = userRows[0]?.display_name || userRows[0]?.username || username.trim()
      }
    }

    if (!finalDisplayName) {
      res.status(400).json({ error: 'Un nom est requis' })
      return
    }

    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO trip_participants (trip_plan_id, user_id, display_name, role)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [planId, linkedUserId, finalDisplayName, linkedUserId ? 'collaborator' : 'participant']
    )
    res.status(201).json({ id: rows[0]!.id, hasAccount: linkedUserId !== null })
  },

  removeParticipant: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const participantId = parseInt(req.params.participantId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.isOwner) {
      res.status(403).json({ error: "Seul le créateur du plan peut gérer les participants" })
      return
    }
    const target = access.participants.find((p) => p.id === participantId)
    if (!target) {
      res.status(404).json({ error: 'Participant introuvable' })
      return
    }
    if (target.role === 'owner') {
      res.status(400).json({ error: 'Impossible de retirer le créateur du plan' })
      return
    }
    await pool.query('DELETE FROM trip_participants WHERE id = $1 AND trip_plan_id = $2', [participantId, planId])
    res.json({ success: true })
  },

  // Associe rétroactivement un compte à un participant jusque-là "sans compte" (étiquette de
  // répartition budgétaire uniquement) — cas d'usage explicite : la personne s'est finalement créé
  // un compte après avoir été ajoutée. Passe alors en `role = 'collaborator'`, avec les mêmes droits
  // d'édition que n'importe quel autre participant lié à un compte. Refusé si le participant a déjà
  // un compte (on ne change pas d'identité un participant existant).
  linkParticipant: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const participantId = parseInt(req.params.participantId!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.isOwner) {
      res.status(403).json({ error: "Seul le créateur du plan peut gérer les participants" })
      return
    }
    const target = access.participants.find((p) => p.id === participantId)
    if (!target) {
      res.status(404).json({ error: 'Participant introuvable' })
      return
    }
    if (target.user_id !== null) {
      res.status(400).json({ error: 'Ce participant a déjà un compte associé' })
      return
    }
    const { username } = req.body as { username?: unknown }
    if (typeof username !== 'string' || !username.trim()) {
      res.status(400).json({ error: "Nom d'utilisateur requis" })
      return
    }
    const linkedUserId = await resolveUserIdByUsername(username.trim())
    if (!linkedUserId) {
      res.status(404).json({ error: 'Utilisateur introuvable' })
      return
    }
    if (access.participants.some((p) => p.user_id === linkedUserId)) {
      res.status(409).json({ error: 'Cet utilisateur participe déjà à ce plan' })
      return
    }
    await pool.query(`UPDATE trip_participants SET user_id = $1, role = 'collaborator' WHERE id = $2`, [linkedUserId, participantId])
    res.json({ success: true })
  }
}
