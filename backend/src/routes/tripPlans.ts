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
    places: [] as ReturnType<typeof rowToPlace>[]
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
    typeOfAdress: parseTypeOfAdress(r.typeOfAdress)
  }
}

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
      `SELECT pl.* FROM trip_places pl
       JOIN trip_items it ON it.id = pl.trip_item_id
       WHERE it.trip_plan_id = $1
       ORDER BY pl.position ASC, pl.id ASC`,
      [planId]
    )

    const items = itemRows.map(rowToItem)
    const itemById = new Map(items.map((it) => [it.id, it]))
    for (const placeRow of placeRows) {
      itemById.get(placeRow.trip_item_id)?.places.push(rowToPlace(placeRow))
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
      `INSERT INTO trip_places (trip_item_id, position, address_id, title, latitude, longitude, photo_url, "typeOfAdress")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [
        itemId,
        position,
        typeof body.addressId === 'number' ? body.addressId : null,
        body.title.trim(),
        body.latitude,
        body.longitude,
        typeof body.photoUrl === 'string' ? body.photoUrl : null,
        JSON.stringify(typeOfAdress)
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
      `SELECT pl.* FROM trip_places pl JOIN trip_items it ON it.id = pl.trip_item_id WHERE pl.id = $1 AND it.trip_plan_id = $2`,
      [placeId, planId]
    )
    const existing = existingRows[0]
    if (!existing) {
      res.status(404).json({ error: 'Lieu introuvable' })
      return
    }
    const body = req.body as { noteText?: unknown; amount?: unknown; currency?: unknown; payerParticipantIds?: unknown }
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
          : existing.payer_participant_ids
    }
    await pool.query('UPDATE trip_places SET note_text = $1, amount = $2, currency = $3, payer_participant_ids = $4 WHERE id = $5', [
      next.note_text,
      next.amount,
      next.currency,
      next.payer_participant_ids,
      placeId
    ])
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

  // Suggestions pour un bloc : d'abord mes propres adresses correspondant à son nom de
  // ville/lieu, puis celles des listes communautaires — jamais d'appel à une API externe payante,
  // on valorise le contenu déjà présent dans l'app (cf. discussion produit).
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
    const { rows: communityRows } = await pool.query<CandidateRow>(
      `SELECT DISTINCT a.id, a.title, a."locationName", a.city, a.country, a.latitude, a.longitude, a."mainPicSrc", a."typeOfAdress", 'community' AS source
       FROM address_list_items ali
       JOIN addresses a ON a.id = ali.address_id
       WHERE (a.city ILIKE $1 OR a."locationName" ILIKE $1 OR a.title ILIKE $1)
         AND a.id NOT IN (SELECT address_id FROM trip_places WHERE trip_item_id = $2 AND address_id IS NOT NULL)
         AND NOT (a."typeOfAdress"::jsonb ? 'Ville/Village')
       ORDER BY a.id DESC
       LIMIT 10`,
      [like, itemId]
    )

    const seen = new Set<number>()
    const merged = [...ownRows, ...communityRows].filter((r) => {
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
        source: r.source as 'mine' | 'community'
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
