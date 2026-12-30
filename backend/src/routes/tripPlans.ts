import type { Request, Response } from 'express'
import { randomBytes, randomUUID } from 'crypto'
import { deleteR2Object, getR2Object, putR2Object } from '../lib/storage.js'
import pool from '../db.js'
import type { PoolClient } from 'pg'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId, resolveUserIdByUsername } from '../lib/ownership.js'
import { notify } from '../lib/sharedAlbums.js'

interface TripPlanRow {
  id: number
  user_id: number
  title: string
  destination: string
  start_date: string | null
  end_date: string | null
  created_at: string
  // Lien public de l'aperçu (null : pas partagé).
  share_token?: string | null
  // Identifiant aléatoire des adresses des pages (/plans/<slug>), à la place du numéro.
  slug?: string | null
  // Plan d'exemple donné à chaque compte (ensureExamplePlan).
  is_example?: boolean
}

// Identifiant aléatoire d'un voyage dans les adresses des pages.
export const newPlanSlug = () => randomBytes(12).toString('base64url')

interface TripParticipantRow {
  id: number
  trip_plan_id: number
  user_id: number | null
  display_name: string
  role: string
  // Compte invité qui n'a pas encore accepté ('pending') ; null : membre (ou sans compte).
  invite_status?: string | null
  // Voyage archivé par ce participant (onglet « Archivés » de sa liste) ; null : actif.
  archived_at?: string | null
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
  latitude: number | null
  longitude: number | null
  address_text?: string | null
  photo_url: string | null
  note_text: string | null
  amount: string | null
  currency: string
  payer_participant_ids: string | null
  typeOfAdress: string
  day_date: string | null
  time_of_day: string | null
  price_mode?: string | null
  start_time?: string | null
  end_time?: string | null
}

interface TripTicketRow {
  id: number
  trip_item_id: number
  day_date: string | null
  time_of_day?: string | null
  attachment_key?: string | null
  attachment_name?: string | null
  attachment_type?: string | null
  price_mode?: string | null
  fuel_amount?: string | null
  toll_amount?: string | null
  rental_amount?: string | null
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

// Heure « HH:MM » (00:00 à 23:59), sinon null.
const CLOCK_RE = /^([01]\d|2[0-3]):[0-5]\d$/
function normalizeClock(value: unknown): string | null {
  return typeof value === 'string' && CLOCK_RE.test(value) ? value : null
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
    hasAccount: r.user_id !== null,
    invitePending: r.invite_status === 'pending' || undefined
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
    tickets: [] as ReturnType<typeof rowToTicket>[],
    // Notes des journées (moment, ou « À caler »).
    dayNotes: [] as ReturnType<typeof rowToDayNote>[],
    // Hébergements (nuits de checkInDate à checkOutDate exclue).
    stays: [] as ReturnType<typeof rowToStay>[]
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

interface TripDayNoteRow {
  id: number
  trip_item_id: number
  day_date: string
  time_of_day: string | null
  text: string
  position: number
  start_time: string | null
  end_time: string | null
  amount: string | null
  currency: string
  price_mode: string | null
}

const DAY_NOTE_COLUMNS = 'n.id, n.trip_item_id, n.time_of_day, n.text, n.position, n.start_time, n.end_time, n.amount, n.currency, n.price_mode'

function rowToDayNote(r: TripDayNoteRow) {
  return {
    id: r.id,
    dayDate: r.day_date,
    timeOfDay: r.time_of_day ?? undefined,
    text: r.text,
    position: r.position,
    startTime: r.start_time ?? undefined,
    endTime: r.end_time ?? undefined,
    amount: r.amount !== null ? Number(r.amount) : undefined,
    currency: r.currency,
    priceMode: priceModeOf(r.price_mode)
  }
}

function rowToPlace(r: TripPlaceRow) {
  return {
    id: r.id,
    tripItemId: r.trip_item_id,
    position: r.position,
    addressId: r.address_id ?? undefined,
    title: r.title,
    // Adresse ajoutée à la main sans adresse trouvée : pas de position (absente de la carte).
    latitude: r.latitude ?? undefined,
    longitude: r.longitude ?? undefined,
    addressText: r.address_text ?? undefined,
    photoUrl: r.photo_url ?? undefined,
    noteText: r.note_text ?? undefined,
    amount: r.amount !== null ? Number(r.amount) : undefined,
    currency: r.currency,
    payerParticipantIds: parsePayerIds(r.payer_participant_ids) ?? undefined,
    priceMode: priceModeOf(r.price_mode),
    // Billets joints (entrée d'un musée…) : ajoutés par getById.
    files: [] as ReturnType<typeof rowToFile>[],
    typeOfAdress: parseTypeOfAdress(r.typeOfAdress),
    dayDate: r.day_date ?? undefined,
    timeOfDay: r.time_of_day ?? undefined,
    startTime: r.start_time ?? undefined,
    endTime: r.end_time ?? undefined
  }
}

// Prix d'une adresse / d'un billet : « par personne » (chaque inscrit le paie, défaut des nouveaux)
// ou « total » (partagé entre les inscrits, ou tout le monde s'il n'y en a pas) ; ancien prix = total.
type PriceMode = 'per_person' | 'total'
const priceModeOf = (value: string | null | undefined): PriceMode => (value === 'per_person' ? 'per_person' : 'total')
const normalizePriceMode = (value: unknown): PriceMode | undefined =>
  value === 'per_person' || value === 'total' ? value : undefined

// Participant du voyage lié au compte connecté (inscrit d'office à ce qu'il ajoute).
const myParticipantId = (participants: { id: number; user_id: number | null }[], userId: number | null) =>
  userId === null ? null : (participants.find((p) => p.user_id === userId)?.id ?? null)

// Liste d'inscrits d'une nouvelle adresse / d'un nouveau billet : son auteur (JSON), ou personne.
const joinedByAuthor = (participants: { id: number; user_id: number | null }[], userId: number | null) => {
  const me = myParticipantId(participants, userId)
  return me ? JSON.stringify([me]) : null
}

// Nouvelle adresse / nouveau billet : tous les participants du voyage inscrits (chacun peut s'en
// retirer), ou personne s'il n'y en a pas.
const joinedByEveryone = (participants: { id: number }[]) => (participants.length ? JSON.stringify(participants.map((p) => p.id)) : null)

// Inscrire / désinscrire un participant d'une adresse ou d'un billet (`table`) : soi-même, ou un
// autre participant (ex. sans compte) si l'on peut modifier le voyage.
async function toggleJoin(req: AuthRequest, res: Response, table: 'trip_places' | 'trip_tickets' | 'trip_stays', idParam: string): Promise<void> {
  const planId = parseInt(req.params.id!)
  const rowId = parseInt(req.params[idParam]!)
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
  const { join, participantId, everyone } = (req.body ?? {}) as { join?: unknown; participantId?: unknown; everyone?: unknown }
  const target = typeof participantId === 'number' ? participantId : myParticipantId(access.participants, userId)
  if (typeof everyone !== 'boolean' && (!target || !access.participants.some((p) => p.id === target))) {
    res.status(400).json({ error: 'Participant inconnu' })
    return
  }
  const alias = table === 'trip_places' ? 'pl' : table === 'trip_stays' ? 'st' : 'tk'
  const { rows } = await pool.query<{ payer_participant_ids: string | null }>(
    `SELECT ${alias}.payer_participant_ids FROM ${table} ${alias} JOIN trip_items it ON it.id = ${alias}.trip_item_id
     WHERE ${alias}.id = $1 AND it.trip_plan_id = $2`,
    [rowId, planId]
  )
  if (!rows[0]) {
    res.status(404).json({ error: 'Introuvable' })
    return
  }
  const current = parsePayerIds(rows[0].payer_participant_ids) ?? []
  // `everyone` : tous les participants du voyage (true) ou personne (false).
  const next =
    typeof everyone === 'boolean'
      ? everyone
        ? access.participants.map((p) => p.id)
        : []
      : join === false
        ? current.filter((id) => id !== target)
        : [...new Set([...current, target!])]
  await pool.query(`UPDATE ${table} SET payer_participant_ids = $1 WHERE id = $2`, [next.length ? JSON.stringify(next) : null, rowId])
  res.json({ participantIds: next })
}

// Fichier d'un billet : PDF ou image, 10 Mo maximum.
const TICKET_ATTACHMENT_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
}
const TICKET_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024
const TICKET_FILES_MAX = 10

// Fichiers R2 des billets visés (`where` porte sur tk = trip_tickets, it = trip_items), à supprimer
// avant le billet / l'étape / le voyage lui-même.
async function deleteTicketAttachments(where: string, params: unknown[]): Promise<void> {
  const { rows } = await pool.query<{ r2_key: string }>(
    `SELECT f.r2_key FROM trip_ticket_files f
     JOIN trip_tickets tk ON tk.id = f.ticket_id JOIN trip_items it ON it.id = tk.trip_item_id
     WHERE ${where}`,
    params
  )
  await Promise.all(rows.map((r) => deleteR2Object(r.r2_key).catch(() => undefined)))
}

// Fichiers joints (PDF / image) : à un billet de transport, à une adresse (entrée d'un musée…) ou à un
// hébergement (réservation).
type FileOwnerKind = 'ticket' | 'place' | 'stay'
const FILE_OWNERS: Record<FileOwnerKind, { filesTable: string; fk: string; ownerTable: string; param: string; notFound: string; r2Folder: string }> = {
  ticket: { filesTable: 'trip_ticket_files', fk: 'ticket_id', ownerTable: 'trip_tickets', param: 'ticketId', notFound: 'Billet introuvable', r2Folder: 'trip-tickets' },
  place: { filesTable: 'trip_place_files', fk: 'place_id', ownerTable: 'trip_places', param: 'placeId', notFound: 'Adresse introuvable', r2Folder: 'trip-places' },
  stay: { filesTable: 'trip_stay_files', fk: 'stay_id', ownerTable: 'trip_stays', param: 'stayId', notFound: 'Hébergement introuvable', r2Folder: 'trip-stays' }
}

// Fichiers R2 des hébergements visés (`where` porte sur st = trip_stays, it = trip_items).
async function deleteStayFiles(where: string, params: unknown[]): Promise<void> {
  const { rows } = await pool.query<{ r2_key: string }>(
    `SELECT f.r2_key FROM trip_stay_files f
     JOIN trip_stays st ON st.id = f.stay_id JOIN trip_items it ON it.id = st.trip_item_id
     WHERE ${where}`,
    params
  )
  await Promise.all(rows.map((r) => deleteR2Object(r.r2_key).catch(() => undefined)))
}

// Fichiers R2 des adresses visées (`where` porte sur pl = trip_places, it = trip_items).
async function deletePlaceFiles(where: string, params: unknown[]): Promise<void> {
  const { rows } = await pool.query<{ r2_key: string }>(
    `SELECT f.r2_key FROM trip_place_files f
     JOIN trip_places pl ON pl.id = f.place_id JOIN trip_items it ON it.id = pl.trip_item_id
     WHERE ${where}`,
    params
  )
  await Promise.all(rows.map((r) => deleteR2Object(r.r2_key).catch(() => undefined)))
}

// Billet ou adresse du voyage (`:id`, `:ticketId` / `:placeId`) si l'utilisateur peut le voir (ou le
// modifier) ; sinon réponse d'erreur envoyée et null.
async function findFileOwnerForAccess(
  req: AuthRequest,
  res: Response,
  needsEdit: boolean,
  kind: FileOwnerKind = 'ticket'
): Promise<{ id: number; participantIds: number[] } | null> {
  const owner = FILE_OWNERS[kind]
  const planId = parseInt(req.params.id!)
  const ownerId = parseInt(req.params[owner.param]!)
  const access = await loadPlanAccess(planId, currentUserId(req))
  if (!access || !access.canAccess) {
    res.status(404).json({ error: 'Plan introuvable' })
    return null
  }
  if (needsEdit && !access.canEdit) {
    res.status(403).json({ error: 'Non autorisé' })
    return null
  }
  const { rows } = await pool.query<{ id: number }>(
    `SELECT o.id FROM ${owner.ownerTable} o JOIN trip_items it ON it.id = o.trip_item_id WHERE o.id = $1 AND it.trip_plan_id = $2`,
    [ownerId, planId]
  )
  if (!rows[0]) {
    res.status(404).json({ error: owner.notFound })
    return null
  }
  return { id: rows[0].id, participantIds: access.participants.map((p) => p.id) }
}

interface FileRow {
  id: number
  owner_id: number
  participant_id: number | null
  r2_key: string
  name: string
  type: string
}

const rowToFile = (f: FileRow) => ({ id: f.id, name: f.name, type: f.type, participantId: f.participant_id ?? undefined })

// Fichier `:fileId` du billet / de l'adresse (déjà contrôlé), sinon 404 envoyée et null.
async function findOwnedFile(res: Response, kind: FileOwnerKind, ownerId: number, fileId: string): Promise<FileRow | null> {
  const owner = FILE_OWNERS[kind]
  const { rows } = await pool.query<FileRow>(
    `SELECT id, ${owner.fk} AS owner_id, participant_id, r2_key, name, type FROM ${owner.filesTable} WHERE id = $1 AND ${owner.fk} = $2`,
    [parseInt(fileId), ownerId]
  )
  if (!rows[0]) {
    res.status(404).json({ error: 'Fichier introuvable' })
    return null
  }
  return rows[0]
}

// Routes des fichiers d'un billet / d'une adresse : envoi (10 par élément, 10 Mo, PDF / image),
// contenu (privé), rattachement à un participant, suppression.
const fileRoutes = (kind: FileOwnerKind) => {
  const owner = FILE_OWNERS[kind]
  return {
    upload: async (req: AuthRequest, res: Response): Promise<void> => {
      const target = await findFileOwnerForAccess(req, res, true, kind)
      if (!target) return
      const file = (req as AuthRequest & { file?: Express.Multer.File }).file
      if (!file) {
        res.status(400).json({ error: 'Aucun fichier' })
        return
      }
      const extension = TICKET_ATTACHMENT_TYPES[file.mimetype]
      if (!extension) {
        res.status(400).json({ error: 'Formats acceptés : PDF, JPEG, PNG, WebP' })
        return
      }
      if (file.size > TICKET_ATTACHMENT_MAX_BYTES) {
        res.status(400).json({ error: 'Fichier trop lourd (10 Mo maximum)' })
        return
      }
      const { rows: countRows } = await pool.query<{ count: string }>(`SELECT COUNT(*) FROM ${owner.filesTable} WHERE ${owner.fk} = $1`, [target.id])
      if (Number(countRows[0]?.count ?? 0) >= TICKET_FILES_MAX) {
        res.status(400).json({ error: `${TICKET_FILES_MAX} fichiers maximum` })
        return
      }
      const rawParticipant = Number((req.body as { participantId?: unknown })?.participantId)
      const participantId = target.participantIds.includes(rawParticipant) ? rawParticipant : null
      const key = `${owner.r2Folder}/${req.params.id}/${target.id}-${randomUUID()}.${extension}`
      await putR2Object(key, file.buffer, file.mimetype)
      const { rows } = await pool.query<FileRow>(
        `INSERT INTO ${owner.filesTable} (${owner.fk}, participant_id, r2_key, name, type) VALUES ($1, $2, $3, $4, $5)
         RETURNING id, ${owner.fk} AS owner_id, participant_id, r2_key, name, type`,
        [target.id, participantId, key, file.originalname.slice(0, 200), file.mimetype]
      )
      res.status(201).json(rowToFile(rows[0]!))
    },

    get: async (req: AuthRequest, res: Response): Promise<void> => {
      const target = await findFileOwnerForAccess(req, res, false, kind)
      if (!target) return
      const file = await findOwnedFile(res, kind, target.id, req.params.fileId!)
      if (!file) return
      try {
        const body = await getR2Object(file.r2_key)
        res.setHeader('Content-Type', file.type || 'application/octet-stream')
        res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.name || 'billet')}`)
        res.setHeader('Cache-Control', 'private, max-age=300')
        res.send(body)
      } catch (error) {
        res.status(500).json({ error: 'Fichier indisponible', details: error instanceof Error ? error.message : 'Unknown error' })
      }
    },

    // Rattacher le fichier à un participant (`participantId`, null : à personne).
    update: async (req: AuthRequest, res: Response): Promise<void> => {
      const target = await findFileOwnerForAccess(req, res, true, kind)
      if (!target) return
      const file = await findOwnedFile(res, kind, target.id, req.params.fileId!)
      if (!file) return
      const raw = (req.body as { participantId?: unknown })?.participantId
      const participantId = typeof raw === 'number' && target.participantIds.includes(raw) ? raw : null
      await pool.query(`UPDATE ${owner.filesTable} SET participant_id = $1 WHERE id = $2`, [participantId, file.id])
      res.json({ ...rowToFile(file), participantId: participantId ?? undefined })
    },

    remove: async (req: AuthRequest, res: Response): Promise<void> => {
      const target = await findFileOwnerForAccess(req, res, true, kind)
      if (!target) return
      const file = await findOwnedFile(res, kind, target.id, req.params.fileId!)
      if (!file) return
      await pool.query(`DELETE FROM ${owner.filesTable} WHERE id = $1`, [file.id])
      await deleteR2Object(file.r2_key).catch(() => undefined)
      res.json({ success: true })
    }
  }
}
const ticketFileRoutes = fileRoutes('ticket')
const placeFileRoutes = fileRoutes('place')
const stayFileRoutes = fileRoutes('stay')

const DAY_NOTE_MAX_LENGTH = 500

// ─── Hébergements ─────
interface StayRow {
  id: number
  trip_item_id: number
  title: string
  latitude: number | null
  longitude: number | null
  check_in_date: string
  check_out_date: string
  check_in_time: string | null
  check_out_time: string | null
  link: string | null
  note_text: string | null
  amount: string | null
  currency: string
  price_mode: string | null
  payer_participant_ids: string | null
}

function rowToStay(r: StayRow) {
  return {
    id: r.id,
    // Réservation (PDF, photo) : ajoutée par getById.
    files: [] as ReturnType<typeof rowToFile>[],
    tripItemId: r.trip_item_id,
    title: r.title,
    latitude: r.latitude ?? undefined,
    longitude: r.longitude ?? undefined,
    checkInDate: r.check_in_date,
    checkOutDate: r.check_out_date,
    checkInTime: r.check_in_time ?? undefined,
    checkOutTime: r.check_out_time ?? undefined,
    link: r.link ?? undefined,
    noteText: r.note_text ?? undefined,
    amount: r.amount !== null ? Number(r.amount) : undefined,
    currency: r.currency,
    priceMode: priceModeOf(r.price_mode),
    payerParticipantIds: parsePayerIds(r.payer_participant_ids) ?? undefined
  }
}

// Champs d'un hébergement envoyés par le site (`partial` : seulement ceux présents).
function stayFieldsFromBody(body: Record<string, unknown>, partial: boolean) {
  const fields: Record<string, unknown> = {}
  const set = (key: string, column: string, value: unknown) => {
    if (partial && body[key] === undefined) return
    fields[column] = value
  }
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  set('title', 'title', text(body.title))
  set('latitude', 'latitude', num(body.latitude))
  set('longitude', 'longitude', num(body.longitude))
  set('checkInDate', 'check_in_date', normalizeDayDate(body.checkInDate))
  set('checkOutDate', 'check_out_date', normalizeDayDate(body.checkOutDate))
  set('checkInTime', 'check_in_time', text(body.checkInTime))
  set('checkOutTime', 'check_out_time', text(body.checkOutTime))
  set('link', 'link', text(body.link))
  set('noteText', 'note_text', text(body.noteText))
  set('amount', 'amount', num(body.amount) !== null ? Math.max(0, num(body.amount)!) : null)
  set('currency', 'currency', text(body.currency) ?? 'EUR')
  set('priceMode', 'price_mode', normalizePriceMode(body.priceMode) ?? 'total')
  return fields
}

// Hébergement `:stayId` du voyage `:id`, si l'utilisateur peut modifier le voyage.
async function findStayForEdit(req: AuthRequest, res: Response): Promise<{ id: number; check_in_date: string; check_out_date: string } | null> {
  const planId = parseInt(req.params.id!)
  const access = await loadPlanAccess(planId, currentUserId(req))
  if (!access || !access.canAccess) {
    res.status(404).json({ error: 'Plan introuvable' })
    return null
  }
  if (!access.canEdit) {
    res.status(403).json({ error: 'Non autorisé' })
    return null
  }
  const { rows } = await pool.query<{ id: number; check_in_date: string; check_out_date: string }>(
    `SELECT st.id, to_char(st.check_in_date, 'YYYY-MM-DD') AS check_in_date, to_char(st.check_out_date, 'YYYY-MM-DD') AS check_out_date
     FROM trip_stays st JOIN trip_items it ON it.id = st.trip_item_id WHERE st.id = $1 AND it.trip_plan_id = $2`,
    [parseInt(req.params.stayId!), planId]
  )
  if (!rows[0]) {
    res.status(404).json({ error: 'Hébergement introuvable' })
    return null
  }
  return rows[0]
}

// Note de journée `:noteId` du voyage `:id`, si l'utilisateur peut modifier le voyage.
async function findDayNoteForEdit(req: AuthRequest, res: Response): Promise<TripDayNoteRow | null> {
  const planId = parseInt(req.params.id!)
  const access = await loadPlanAccess(planId, currentUserId(req))
  if (!access || !access.canAccess) {
    res.status(404).json({ error: 'Plan introuvable' })
    return null
  }
  if (!access.canEdit) {
    res.status(403).json({ error: 'Non autorisé' })
    return null
  }
  const { rows } = await pool.query<TripDayNoteRow>(
    `SELECT ${DAY_NOTE_COLUMNS}, ${dayDateSelect('n.day_date')} FROM trip_day_notes n JOIN trip_items it ON it.id = n.trip_item_id
     WHERE n.id = $1 AND it.trip_plan_id = $2`,
    [parseInt(req.params.noteId!), planId]
  )
  if (!rows[0]) {
    res.status(404).json({ error: 'Note introuvable' })
    return null
  }
  return rows[0]
}

function rowToTicket(r: TripTicketRow) {
  return {
    id: r.id,
    tripItemId: r.trip_item_id,
    dayDate: r.day_date ?? undefined,
    timeOfDay: r.time_of_day ?? undefined,
    // Fichiers du billet (nom, type, participant) : ajoutés par getById ; contenu via GET …/files/:fileId.
    files: [] as ReturnType<typeof rowToFile>[],
    position: r.position,
    transportType: r.transport_type,
    departurePlace: r.departure_place ?? undefined,
    arrivalPlace: r.arrival_place ?? undefined,
    departureTime: r.departure_time ?? undefined,
    arrivalTime: r.arrival_time ?? undefined,
    noteText: r.note_text ?? undefined,
    amount: r.amount !== null ? Number(r.amount) : undefined,
    currency: r.currency,
    payerParticipantIds: parsePayerIds(r.payer_participant_ids) ?? undefined,
    priceMode: priceModeOf(r.price_mode),
    // Voiture : détail du prix (carburant estimé + péages).
    fuelAmount: r.fuel_amount != null ? Number(r.fuel_amount) : undefined,
    tollAmount: r.toll_amount != null ? Number(r.toll_amount) : undefined,
    rentalAmount: r.rental_amount != null ? Number(r.rental_amount) : undefined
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
  // Invité qui n'a pas encore accepté : voit le voyage (pour accepter ou refuser), sans le modifier.
  const me = userId !== null ? participants.find((p) => p.user_id === userId) : undefined
  const invitePending = !isOwner && me?.invite_status === 'pending'
  const canEdit = isOwner || (!!me && !invitePending)
  const canAccess = isOwner || !!me
  return { plan, participants, isOwner, canEdit, canAccess, invitePending }
}

// Détail complet d'un voyage (étapes, adresses, billets, notes, hébergements, budget) : page du
// voyage (getById) et aperçu public (getPublic).
async function buildPlanDetail(planId: number, access: NonNullable<Awaited<ReturnType<typeof loadPlanAccess>>>, userId: number | null) {
  const { plan, participants, isOwner, canEdit } = access

  const { rows: itemRows } = await pool.query<TripItemRow>(
    'SELECT * FROM trip_items WHERE trip_plan_id = $1 ORDER BY position ASC, id ASC',
    [planId]
  )
  const { rows: placeRows } = await pool.query<TripPlaceRow>(
    `SELECT pl.id, pl.trip_item_id, pl.position, pl.address_id, pl.title, pl.latitude, pl.longitude, pl.address_text,
            pl.photo_url, pl.note_text, pl.amount, pl.currency, pl.payer_participant_ids, pl."typeOfAdress",
            ${dayDateSelect('pl.day_date')}, pl.time_of_day, pl.price_mode, pl.start_time, pl.end_time
     FROM trip_places pl
     JOIN trip_items it ON it.id = pl.trip_item_id
     WHERE it.trip_plan_id = $1
     ORDER BY pl.position ASC, pl.id ASC`,
    [planId]
  )
  const { rows: ticketRows } = await pool.query<TripTicketRow>(
    `SELECT tk.id, tk.trip_item_id, ${dayDateSelect('tk.day_date')}, tk.position,
            tk.transport_type, tk.departure_place, tk.arrival_place, tk.departure_time, tk.arrival_time,
            tk.note_text, tk.amount, tk.currency, tk.payer_participant_ids,
            tk.time_of_day, tk.attachment_key, tk.attachment_name, tk.attachment_type, tk.price_mode,
            tk.fuel_amount, tk.toll_amount, tk.rental_amount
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
  const { rows: placeFileRows } = await pool.query<FileRow>(
    `SELECT f.id, f.place_id AS owner_id, f.participant_id, f.r2_key, f.name, f.type FROM trip_place_files f
     JOIN trip_places pl ON pl.id = f.place_id JOIN trip_items it ON it.id = pl.trip_item_id
     WHERE it.trip_plan_id = $1 ORDER BY f.created_at, f.id`,
    [planId]
  )
  for (const item of items) {
    for (const place of item.places) place.files = placeFileRows.filter((f) => f.owner_id === place.id).map(rowToFile)
  }
  const { rows: fileRows } = await pool.query<FileRow>(
    `SELECT f.id, f.ticket_id AS owner_id, f.participant_id, f.r2_key, f.name, f.type FROM trip_ticket_files f
     JOIN trip_tickets tk ON tk.id = f.ticket_id JOIN trip_items it ON it.id = tk.trip_item_id
     WHERE it.trip_plan_id = $1 ORDER BY f.created_at, f.id`,
    [planId]
  )
  const { rows: dayNoteRows } = await pool.query<TripDayNoteRow>(
    `SELECT ${DAY_NOTE_COLUMNS}, ${dayDateSelect('n.day_date')}
     FROM trip_day_notes n JOIN trip_items it ON it.id = n.trip_item_id
     WHERE it.trip_plan_id = $1 ORDER BY n.created_at, n.id`,
    [planId]
  )
  const { rows: stayRows } = await pool.query<StayRow>(
    `SELECT st.id, st.trip_item_id, st.title, st.latitude, st.longitude,
            to_char(st.check_in_date, 'YYYY-MM-DD') AS check_in_date, to_char(st.check_out_date, 'YYYY-MM-DD') AS check_out_date,
            st.check_in_time, st.check_out_time, st.link, st.note_text, st.amount, st.currency, st.price_mode, st.payer_participant_ids
     FROM trip_stays st JOIN trip_items it ON it.id = st.trip_item_id
     WHERE it.trip_plan_id = $1 ORDER BY st.check_in_date, st.id`,
    [planId]
  )
  const { rows: stayFileRows } = await pool.query<FileRow>(
    `SELECT f.id, f.stay_id AS owner_id, f.participant_id, f.r2_key, f.name, f.type FROM trip_stay_files f
     JOIN trip_stays st ON st.id = f.stay_id JOIN trip_items it ON it.id = st.trip_item_id
     WHERE it.trip_plan_id = $1 ORDER BY f.created_at, f.id`,
    [planId]
  )
  for (const stayRow of stayRows) {
    const stay = rowToStay(stayRow)
    stay.files = stayFileRows.filter((f) => f.owner_id === stay.id).map(rowToFile)
    itemById.get(stayRow.trip_item_id)?.stays.push(stay)
  }
  for (const note of dayNoteRows) {
    itemById.get(note.trip_item_id)?.dayNotes.push(rowToDayNote(note))
  }
  for (const ticketRow of ticketRows) {
    const ticket = rowToTicket(ticketRow)
    ticket.files = fileRows.filter((f) => f.owner_id === ticket.id).map(rowToFile)
    itemById.get(ticketRow.trip_item_id)?.tickets.push(ticket)
  }

  // Budget : chaque item/lieu portant un montant EST une dépense, répartie également entre ses
  // `payerParticipantIds` (ou tout le monde si non précisé). Groupé PAR DEVISE plutôt qu'un seul
  // total global : pas de taux de change disponible, mélanger des montants en EUR et en USD dans
  // une même somme donnerait un chiffre faux plutôt qu'une simplification honnête.
  const participantDtos = participants.map(rowToParticipant)
  const allParticipantIds = participantDtos.map((p) => p.id)
  const byCurrency = new Map<string, { total: number; byParticipant: Map<number, number> }>()
  // Prix par personne : chaque inscrit paie le prix (personne d'inscrit : rien) ; total : partagé
  // entre les inscrits (ou tout le monde s'il n'y en a pas).
  const applyExpense = (amount: number | undefined, currency: string, payerIds: number[] | undefined, mode: PriceMode = 'total') => {
    if (!amount) return
    const joined = (payerIds ?? []).filter((id) => allParticipantIds.includes(id))
    const targets = mode === 'per_person' ? joined : joined.length ? joined : allParticipantIds
    if (!targets.length) return
    if (!byCurrency.has(currency)) byCurrency.set(currency, { total: 0, byParticipant: new Map() })
    const bucket = byCurrency.get(currency)!
    const share = mode === 'per_person' ? amount : amount / targets.length
    bucket.total += mode === 'per_person' ? amount * targets.length : amount
    for (const pid of targets) bucket.byParticipant.set(pid, (bucket.byParticipant.get(pid) ?? 0) + share)
  }
  for (const item of items) {
    applyExpense(item.amount, item.currency, item.payerParticipantIds)
    for (const place of item.places) applyExpense(place.amount, place.currency, place.payerParticipantIds, place.priceMode)
    // Billets : comptés aussi (ils ne l'étaient pas).
    for (const ticket of item.tickets) applyExpense(ticket.amount, ticket.currency, ticket.payerParticipantIds, ticket.priceMode)
    for (const stay of item.stays) applyExpense(stay.amount, stay.currency, stay.payerParticipantIds, stay.priceMode)
    // Notes : pas d'inscrits, tout le monde (par personne : chacun paie le prix).
    for (const note of item.dayNotes) applyExpense(note.amount, note.currency, allParticipantIds, note.priceMode)
  }

  return {
    id: plan.id,
    slug: plan.slug ?? undefined,
    title: plan.title,
    destination: plan.destination,
    startDate: plan.start_date ?? undefined,
    endDate: plan.end_date ?? undefined,
    isOwner,
    canEdit,
    // Invitation à accepter ou refuser (bandeau en haut du voyage).
    myInvitePending: access.invitePending || undefined,
    // Archivé par soi (bandeau « Voyage archivé »).
    archived: (userId !== null && participants.some((p) => p.user_id === userId && p.archived_at)) || undefined,
    participants: participantDtos,
    // Participant du compte connecté (« J'y vais » sur les adresses et billets).
    meParticipantId: myParticipantId(participants, userId) ?? undefined,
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
  }
}

// Invitation d'un compte à un voyage : notification (clic → page du voyage, où il accepte ou refuse).
async function notifyTripInvite(recipientId: number, actorId: number | null, plan: TripPlanRow): Promise<void> {
  await notify({ recipientId, actorId, type: 'trip_invite', targetType: 'trip_plan', targetId: plan.id, meta: { title: plan.title, slug: plan.slug ?? undefined } })
}

// Invitation traitée (acceptée, refusée, retirée) : sa notification n'a plus lieu d'être.
async function clearTripInvite(userId: number, planId: number): Promise<void> {
  await pool.query(`DELETE FROM notifications WHERE recipient_id = $1 AND type = 'trip_invite' AND target_id = $2`, [userId, planId])
}

// Participant retiré d'un voyage (refus, départ, retrait par le créateur) : désinscrit de toutes les
// adresses, billets, hébergements ; ses fichiers joints supprimés (R2 compris) ; puis retiré.
async function removeParticipantEverywhere(planId: number, participantId: number): Promise<void> {
  const fileTables = [
    { files: 'trip_ticket_files', fk: 'ticket_id', owner: 'trip_tickets' },
    { files: 'trip_place_files', fk: 'place_id', owner: 'trip_places' },
    { files: 'trip_stay_files', fk: 'stay_id', owner: 'trip_stays' }
  ]
  for (const t of fileTables) {
    const { rows } = await pool.query<{ id: number; r2_key: string }>(
      `SELECT f.id, f.r2_key FROM ${t.files} f JOIN ${t.owner} o ON o.id = f.${t.fk} JOIN trip_items it ON it.id = o.trip_item_id
       WHERE it.trip_plan_id = $1 AND f.participant_id = $2`,
      [planId, participantId]
    )
    await Promise.all(rows.map((r) => deleteR2Object(r.r2_key).catch(() => undefined)))
    if (rows.length) await pool.query(`DELETE FROM ${t.files} WHERE id = ANY($1::int[])`, [rows.map((r) => r.id)])
  }
  const joinTables = [
    { table: 'trip_places', where: 'trip_item_id IN (SELECT id FROM trip_items WHERE trip_plan_id = $1)' },
    { table: 'trip_tickets', where: 'trip_item_id IN (SELECT id FROM trip_items WHERE trip_plan_id = $1)' },
    { table: 'trip_stays', where: 'trip_item_id IN (SELECT id FROM trip_items WHERE trip_plan_id = $1)' },
    { table: 'trip_items', where: 'trip_plan_id = $1' }
  ]
  for (const t of joinTables) {
    const { rows } = await pool.query<{ id: number; payer_participant_ids: string | null }>(
      `SELECT id, payer_participant_ids FROM ${t.table} WHERE ${t.where} AND payer_participant_ids IS NOT NULL`,
      [planId]
    )
    for (const row of rows) {
      const ids = parsePayerIds(row.payer_participant_ids) ?? []
      if (!ids.includes(participantId)) continue
      const next = ids.filter((id) => id !== participantId)
      await pool.query(`UPDATE ${t.table} SET payer_participant_ids = $1 WHERE id = $2`, [next.length ? JSON.stringify(next) : null, row.id])
    }
  }
  await pool.query('DELETE FROM trip_participants WHERE id = $1 AND trip_plan_id = $2', [participantId, planId])
}

// Copie d'une ligne : toutes ses colonnes sauf l'id (et celles remplacées par `overrides`).
async function copyRow(client: PoolClient, table: string, row: Record<string, unknown>, overrides: Record<string, unknown>, skip: string[] = []): Promise<number> {
  const values: Record<string, unknown> = { ...row, ...overrides }
  for (const column of ['id', 'created_at', 'updated_at', ...skip]) delete values[column]
  const columns = Object.keys(values)
  const { rows } = await client.query<{ id: number }>(
    `INSERT INTO ${table} (${columns.map((c) => `"${c}"`).join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
    columns.map((c) => values[c])
  )
  return rows[0]!.id
}

// Étapes, adresses, billets, notes et hébergements d'un voyage copiés dans un autre ; inscrits
// traduits par `participantMap` (ancien → nouveau participant ; absents : retirés). Fichiers joints
// non copiés.
async function clonePlanContent(client: PoolClient, sourcePlanId: number, newPlanId: number, participantMap: Map<number, number>): Promise<void> {
  const payers = (value: unknown) => {
    const mapped = (parsePayerIds(typeof value === 'string' ? value : null) ?? []).map((id) => participantMap.get(id)).filter((id): id is number => id !== undefined)
    const ids = [...new Set(mapped)]
    return ids.length ? JSON.stringify(ids) : null
  }
  const { rows: items } = await client.query<Record<string, unknown> & { id: number }>('SELECT * FROM trip_items WHERE trip_plan_id = $1 ORDER BY id', [sourcePlanId])
  for (const item of items) {
    const newItemId = await copyRow(client, 'trip_items', item, { trip_plan_id: newPlanId, payer_participant_ids: payers(item.payer_participant_ids) })
    const children = [
      { table: 'trip_places', skip: [] as string[] },
      { table: 'trip_tickets', skip: ['attachment_key', 'attachment_name', 'attachment_type'] },
      { table: 'trip_day_notes', skip: [] as string[] },
      { table: 'trip_stays', skip: [] as string[] }
    ]
    for (const child of children) {
      const { rows } = await client.query<Record<string, unknown>>(`SELECT * FROM ${child.table} WHERE trip_item_id = $1 ORDER BY id`, [item.id])
      for (const row of rows) {
        const overrides: Record<string, unknown> = { trip_item_id: newItemId }
        if ('payer_participant_ids' in row) overrides.payer_participant_ids = payers(row.payer_participant_ids)
        await copyRow(client, child.table, row, overrides, child.skip.filter((c) => c in row))
      }
    }
  }
}

// Plan d'exemple : copie du voyage modèle (TRIP_EXAMPLE_PLAN_SLUG) donnée une fois à chaque compte,
// à sa première visite de la liste des voyages. Le compte en est le créateur (modifiable, supprimable),
// avec « Jean Dupont » à la place des autres participants du modèle. Jamais redonné ensuite
// (users.trip_example_seeded), même s'il est supprimé.
const EXAMPLE_PLAN_SLUG = process.env.TRIP_EXAMPLE_PLAN_SLUG || 'WhLbqWbDKVaUAXB1'
const EXAMPLE_COMPANION = 'Jean Dupont'
const isExampleTemplate = (plan: { slug?: string | null }) => plan.slug === EXAMPLE_PLAN_SLUG

export async function ensureExamplePlan(userId: number): Promise<void> {
  try {
    const { rows: templates } = await pool.query<Record<string, unknown> & { id: number; user_id: number }>('SELECT * FROM trip_plans WHERE slug = $1', [EXAMPLE_PLAN_SLUG])
    const template = templates[0]
    // Pas de modèle (ex. en local) : on réessaiera plus tard. Son auteur n'en reçoit pas de copie.
    if (!template) return
    const { rows: claimed } = await pool.query<{ display_name: string | null; username: string }>(
      'UPDATE users SET trip_example_seeded = TRUE WHERE id = $1 AND trip_example_seeded = FALSE RETURNING display_name, username',
      [userId]
    )
    if (!claimed[0] || template.user_id === userId) return
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const newPlanId = await copyRow(client, 'trip_plans', template, { user_id: userId, share_token: null, slug: newPlanSlug(), is_example: true })
      const insertParticipant = async (uid: number | null, name: string, role: string) => {
        const { rows } = await client.query<{ id: number }>(
          'INSERT INTO trip_participants (trip_plan_id, user_id, display_name, role) VALUES ($1, $2, $3, $4) RETURNING id',
          [newPlanId, uid, name, role]
        )
        return rows[0]!.id
      }
      const ownerId = await insertParticipant(userId, claimed[0].display_name || claimed[0].username, 'owner')
      const companionId = await insertParticipant(null, EXAMPLE_COMPANION, 'participant')
      // Créateur du modèle → le compte ; tous les autres → Jean Dupont.
      const { rows: sourceParticipants } = await client.query<{ id: number; role: string }>('SELECT id, role FROM trip_participants WHERE trip_plan_id = $1', [template.id])
      const participantMap = new Map(sourceParticipants.map((p) => [p.id, p.role === 'owner' ? ownerId : companionId]))
      await clonePlanContent(client, template.id, newPlanId, participantMap)
      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      // Échec : redonné à la prochaine visite.
      await pool.query('UPDATE users SET trip_example_seeded = FALSE WHERE id = $1', [userId])
      throw err
    } finally {
      client.release()
    }
  } catch (err) {
    console.error('[TripPlans] ⚠️ Plan d\'exemple non créé :', err)
  }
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
    // Création par le nom du voyage (les lieux s'ajoutent ensuite) ; `destination` reste accepté
    // (ancienne création par lieu de départ : 1er bloc créé à ce nom).
    const destinationName = typeof destination === 'string' ? destination.trim() : ''
    const finalTitle = typeof title === 'string' && title.trim() ? title.trim() : destinationName
    if (!finalTitle) {
      res.status(400).json({ error: 'Le nom du voyage est requis' })
      return
    }
    const start = typeof startDate === 'string' && startDate ? startDate : null
    const end = typeof endDate === 'string' && endDate ? endDate : null

    const { rows } = await pool.query<{ id: number; slug: string }>(
      `INSERT INTO trip_plans (user_id, title, destination, start_date, end_date, slug)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, slug`,
      [userId, finalTitle, destinationName || finalTitle, start, end, newPlanSlug()]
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

    // Lieu de départ fourni (ancienne création) : premier bloc à ce nom, mêmes dates que le plan.
    if (destinationName) {
      const lat = typeof latitude === 'number' && Number.isFinite(latitude) ? latitude : null
      const lng = typeof longitude === 'number' && Number.isFinite(longitude) ? longitude : null
      await pool.query(
        `INSERT INTO trip_items (trip_plan_id, type, position, title, start_date, end_date, latitude, longitude)
         VALUES ($1, 'block', 0, $2, $3, $4, $5, $6)`,
        [planId, destinationName, start, end, lat, lng]
      )
    }

    res.status(201).json({ id: planId, slug: rows[0]!.slug })
  },

  browse: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)!
    await ensureExamplePlan(userId)
    const { rows } = await pool.query<TripPlanRow & { item_count: string; place_count: string; my_invite_status: string | null; my_archived_at: string | null }>(
      `SELECT DISTINCT tp.*, pt.invite_status AS my_invite_status, pt.archived_at AS my_archived_at,
              (SELECT COUNT(*) FROM trip_items WHERE trip_plan_id = tp.id) AS item_count,
              (SELECT COUNT(*) FROM trip_places pl JOIN trip_items it ON it.id = pl.trip_item_id WHERE it.trip_plan_id = tp.id) AS place_count
       FROM trip_plans tp
       LEFT JOIN trip_participants pt ON pt.trip_plan_id = tp.id AND pt.user_id = $1
       WHERE tp.user_id = $1 OR pt.user_id = $1
       ORDER BY tp.created_at DESC`,
      [userId]
    )
    // Cartes de la liste : étapes du voyage (blocs, dans l'ordre) et participants.
    const planIds = rows.map((r) => r.id)
    const { rows: stopRows } = planIds.length
      ? await pool.query<{ trip_plan_id: number; title: string | null; start_date: string | null; end_date: string | null }>(
          `SELECT trip_plan_id, title, start_date, end_date FROM trip_items
           WHERE trip_plan_id = ANY($1::int[]) AND type = 'block' ORDER BY trip_plan_id, position`,
          [planIds]
        )
      : { rows: [] }
    const { rows: participantRows } = planIds.length
      ? await pool.query<{ trip_plan_id: number; display_name: string; role: string; username: string | null; avatar_url: string | null }>(
          `SELECT pt.trip_plan_id, pt.display_name, pt.role, u.username, u.avatar_url
           FROM trip_participants pt LEFT JOIN users u ON u.id = pt.user_id
           WHERE pt.trip_plan_id = ANY($1::int[]) ORDER BY pt.trip_plan_id, (pt.role = 'owner') DESC, pt.id`,
          [planIds]
        )
      : { rows: [] }
    res.json(
      rows.map((r) => ({
        id: r.id,
        slug: r.slug ?? undefined,
        title: r.title,
        destination: r.destination,
        startDate: r.start_date ?? undefined,
        endDate: r.end_date ?? undefined,
        isOwner: r.user_id === userId,
        invitePending: (r.user_id !== userId && r.my_invite_status === 'pending') || undefined,
        // Plan d'exemple (copie du modèle) : signalé dans la liste.
        isExample: r.is_example || undefined,
        // Archivé par soi (onglet « Archivés »).
        archived: r.my_archived_at !== null || undefined,
        isTemplate: isExampleTemplate(r) || undefined,
        canDelete: (r.user_id === userId || !!req.isAdmin) && (!isExampleTemplate(r) || !!req.isAdmin),
        itemCount: Number(r.item_count),
        placeCount: Number(r.place_count),
        stops: stopRows
          .filter((s) => s.trip_plan_id === r.id && s.title?.trim())
          .map((s) => ({ title: s.title!.trim(), startDate: s.start_date ?? undefined, endDate: s.end_date ?? undefined })),
        participants: participantRows
          .filter((p) => p.trip_plan_id === r.id)
          .map((p) => ({ displayName: p.display_name, role: p.role, username: p.username ?? undefined, avatarUrl: p.avatar_url ?? undefined }))
      }))
    )
  },

  // Adresse d'une page (/plans/<slug>, ou un ancien /plans/<numéro>) → numéro du voyage, pour un
  // participant seulement (sinon 404, comme un voyage inexistant).
  resolve: async (req: AuthRequest, res: Response): Promise<void> => {
    const key = String(req.params.key ?? '')
    const { rows } = await pool.query<{ id: number; slug: string | null }>(
      /^\d+$/.test(key) ? 'SELECT id, slug FROM trip_plans WHERE id = $1' : 'SELECT id, slug FROM trip_plans WHERE slug = $1',
      [/^\d+$/.test(key) ? parseInt(key) : key]
    )
    const access = rows[0] ? await loadPlanAccess(rows[0].id, currentUserId(req)) : null
    if (!rows[0] || !access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    res.json({ id: rows[0].id, slug: rows[0].slug ?? undefined })
  },

  getById: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const userId = currentUserId(req)
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    const detail = await buildPlanDetail(planId, access, userId)
    res.json({
      ...detail,
      // Modèle du plan d'exemple : badge « Modèle », suppression réservée aux admins.
      isTemplate: isExampleTemplate(access.plan) || undefined,
      canDelete: (access.isOwner || !!req.isAdmin) && (!isExampleTemplate(access.plan) || !!req.isAdmin)
    })
  },

  // Lien public de l'aperçu (lecture seule, sans compte) : créé à la demande, gardé tant qu'il
  // n'est pas désactivé. Participants du voyage seulement.
  createPublicLink: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const access = await loadPlanAccess(planId, currentUserId(req))
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    const token = access.plan.share_token ?? randomBytes(18).toString('base64url')
    if (!access.plan.share_token) await pool.query('UPDATE trip_plans SET share_token = $1 WHERE id = $2', [token, planId])
    res.json({ token })
  },

  removePublicLink: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const access = await loadPlanAccess(planId, currentUserId(req))
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    await pool.query('UPDATE trip_plans SET share_token = NULL WHERE id = $1', [planId])
    res.json({ success: true })
  },

  // Aperçu public : sans comptes (ni identifiants, ni pseudos) ni noms de fichiers joints.
  getPublic: async (req: Request, res: Response): Promise<void> => {
    const token = String(req.params.token ?? '')
    const { rows } = token ? await pool.query<{ id: number }>('SELECT id FROM trip_plans WHERE share_token = $1', [token]) : { rows: [] }
    const planId = rows[0]?.id
    const access = planId ? await loadPlanAccess(planId, null) : null
    if (!planId || !access) {
      res.status(404).json({ error: 'Lien introuvable ou désactivé' })
      return
    }
    const detail = await buildPlanDetail(planId, access, null)
    const hideFiles = <T extends { files: { id: number; type: string }[] }>(owner: T) => ({ ...owner, files: owner.files.map((file) => ({ id: file.id, type: file.type, name: '' })) })
    res.json({
      ...detail,
      isOwner: false,
      canEdit: false,
      meParticipantId: undefined,
      participants: detail.participants.map((p) => ({ id: p.id, displayName: p.displayName, avatarUrl: p.avatarUrl, role: p.role, hasAccount: p.hasAccount })),
      items: detail.items.map((item) => ({
        ...item,
        places: item.places.map(hideFiles),
        tickets: item.tickets.map(hideFiles),
        stays: item.stays.map(hideFiles)
      }))
    })
  },

  // Dupliquer un voyage (liste des voyages) : étapes, adresses, billets, notes et hébergements copiés
  // dans un nouveau voyage « … (copie) » dont on est le créateur. Participants sans compte copiés
  // aussi (pas ceux avec un compte : pas d'accès donné sans leur accord) ; les inscrits (« qui vient »)
  // suivent. Fichiers joints et lien public ne sont pas copiés.
  duplicate: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const userId = currentUserId(req)!
    const access = await loadPlanAccess(planId, userId)
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    const myOldParticipant = myParticipantId(access.participants, userId)
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const { rows: planRows } = await client.query<Record<string, unknown>>('SELECT * FROM trip_plans WHERE id = $1', [planId])
      const newPlanId = await copyRow(client, 'trip_plans', planRows[0]!, { user_id: userId, title: `${access.plan.title} (copie)`, share_token: null, slug: newPlanSlug(), is_example: false })
      const me = access.participants.find((p) => p.id === myOldParticipant)
      const { rows: userRows } = await client.query<{ display_name: string | null; username: string }>('SELECT display_name, username FROM users WHERE id = $1', [userId])
      const { rows: meRows } = await client.query<{ id: number }>(
        `INSERT INTO trip_participants (trip_plan_id, user_id, display_name, role) VALUES ($1, $2, $3, 'owner') RETURNING id`,
        [newPlanId, userId, me?.display_name || userRows[0]?.display_name || userRows[0]?.username || 'Moi']
      )
      // Ancien participant → nouveau : soi, et chaque participant sans compte.
      const participantMap = new Map<number, number>()
      if (myOldParticipant) participantMap.set(myOldParticipant, meRows[0]!.id)
      for (const external of access.participants.filter((p) => p.user_id === null)) {
        const { rows: copied } = await client.query<{ id: number }>(
          `INSERT INTO trip_participants (trip_plan_id, user_id, display_name, role) VALUES ($1, NULL, $2, $3) RETURNING id`,
          [newPlanId, external.display_name, external.role]
        )
        participantMap.set(external.id, copied[0]!.id)
      }
      await clonePlanContent(client, planId, newPlanId, participantMap)
      await client.query('COMMIT')
      const { rows: slugRows } = await client.query<{ slug: string }>('SELECT slug FROM trip_plans WHERE id = $1', [newPlanId])
      res.status(201).json({ id: newPlanId, slug: slugRows[0]?.slug })
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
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
    // Modèle du plan d'exemple : supprimable par un admin seulement (sinon plus d'exemple à donner).
    if (isExampleTemplate(access.plan) && !req.isAdmin) {
      res.status(403).json({ error: "Ce voyage sert de modèle au plan d'exemple : seul un admin peut le supprimer" })
      return
    }
    await deleteTicketAttachments('it.trip_plan_id = $1', [planId])
    await deletePlaceFiles('it.trip_plan_id = $1', [planId])
    await deleteStayFiles('it.trip_plan_id = $1', [planId])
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
      // En tête de l'itinéraire (ex. trajet avant la 1re étape).
      atStart?: unknown
      departurePlace?: unknown
      arrivalPlace?: unknown
      dayDate?: unknown
    }
    // « transfer » : trajet entre deux étapes (un billet complet : date, horaires, prix, inscrits).
    const type = body.type === 'note' ? 'note' : body.type === 'transfer' ? 'transfer' : 'block'

    const { rows: maxRows } = await pool.query<{ max_position: number | null }>(
      'SELECT MAX(position) AS max_position FROM trip_items WHERE trip_plan_id = $1',
      [planId]
    )
    let position = (maxRows[0]?.max_position ?? -1) + 1

    // Insertion juste après un item précis (ex: "ajouter un bloc après Florence") : décale tous les
    // suivants d'un cran plutôt que d'ajouter systématiquement à la fin.
    if (body.atStart === true) {
      position = 0
      await pool.query('UPDATE trip_items SET position = position + 1 WHERE trip_plan_id = $1', [planId])
    } else if (typeof body.afterItemId === 'number') {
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
    if (type === 'transfer') {
      await pool.query(
        `INSERT INTO trip_tickets (trip_item_id, day_date, position, transport_type, departure_place, arrival_place, price_mode, payer_participant_ids)
         VALUES ($1, $2, 0, $3, $4, $5, 'per_person', $6)`,
        [
          rows[0]!.id,
          normalizeDayDate(body.dayDate),
          typeof body.transportType === 'string' && body.transportType ? body.transportType : 'train',
          typeof body.departurePlace === 'string' ? body.departurePlace.trim() : null,
          typeof body.arrivalPlace === 'string' ? body.arrivalPlace.trim() : null,
          joinedByEveryone(access.participants)
        ]
      )
    }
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
        await deletePlaceFiles('pl.trip_item_id = $1 AND pl.day_date IS NOT NULL AND pl.day_date NOT BETWEEN $2 AND $3', [itemId, newStartISO, newEndISO])
        await pool.query(
          `DELETE FROM trip_places WHERE trip_item_id = $1 AND day_date IS NOT NULL AND day_date NOT BETWEEN $2 AND $3`,
          [itemId, newStartISO, newEndISO]
        )
        await deleteTicketAttachments('tk.trip_item_id = $1 AND tk.day_date NOT BETWEEN $2 AND $3', [itemId, newStartISO, newEndISO])
        await pool.query(`DELETE FROM trip_day_notes WHERE trip_item_id = $1 AND day_date NOT BETWEEN $2 AND $3`, [itemId, newStartISO, newEndISO])
        await deleteStayFiles('st.trip_item_id = $1 AND st.check_in_date NOT BETWEEN $2 AND $3', [itemId, newStartISO, newEndISO])
        await pool.query(`DELETE FROM trip_stays WHERE trip_item_id = $1 AND check_in_date NOT BETWEEN $2 AND $3`, [itemId, newStartISO, newEndISO])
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
    await deleteTicketAttachments('tk.trip_item_id = $1 AND it.trip_plan_id = $2', [itemId, planId])
    await deletePlaceFiles('pl.trip_item_id = $1 AND it.trip_plan_id = $2', [itemId, planId])
    await deleteStayFiles('st.trip_item_id = $1 AND it.trip_plan_id = $2', [itemId, planId])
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
      addressText?: unknown
      photoUrl?: unknown
      typeOfAdress?: unknown
      dayDate?: unknown
      timeOfDay?: unknown
      startTime?: unknown
      endTime?: unknown
    }
    // Position facultative (adresse ajoutée à la main) ; si elle est donnée, latitude et longitude.
    const hasPosition = typeof body.latitude === 'number' && typeof body.longitude === 'number'
    if (typeof body.title !== 'string' || !body.title.trim() || (!hasPosition && (body.latitude != null || body.longitude != null))) {
      res.status(400).json({ error: 'title requis (latitude/longitude ensemble)' })
      return
    }
    const addressText = typeof body.addressText === 'string' && body.addressText.trim() ? body.addressText.trim().slice(0, 200) : null
    const { rows: maxRows } = await pool.query<{ max_position: number | null }>(
      'SELECT MAX(position) AS max_position FROM trip_places WHERE trip_item_id = $1',
      [itemId]
    )
    const position = (maxRows[0]?.max_position ?? -1) + 1
    const typeOfAdress = Array.isArray(body.typeOfAdress) ? body.typeOfAdress.filter((v): v is string => typeof v === 'string') : []
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO trip_places (trip_item_id, position, address_id, title, latitude, longitude, photo_url, "typeOfAdress", day_date, time_of_day,
                                price_mode, payer_participant_ids, address_text, start_time, end_time)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'per_person', $11, $12, $13, $14) RETURNING id`,
      [
        itemId,
        position,
        typeof body.addressId === 'number' ? body.addressId : null,
        body.title.trim(),
        hasPosition ? body.latitude : null,
        hasPosition ? body.longitude : null,
        typeof body.photoUrl === 'string' ? body.photoUrl : null,
        JSON.stringify(typeOfAdress),
        normalizeDayDate(body.dayDate),
        normalizeTimeOfDay(body.timeOfDay),
        // Tout le monde inscrit par défaut (chacun peut s'en retirer).
        joinedByEveryone(access.participants),
        addressText,
        normalizeClock(body.startTime),
        normalizeClock(body.endTime)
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
      `SELECT pl.id, pl.trip_item_id, pl.position, pl.address_id, pl.title, pl.latitude, pl.longitude, pl.address_text,
              pl.photo_url, pl.note_text, pl.amount, pl.currency, pl.payer_participant_ids, pl."typeOfAdress",
              ${dayDateSelect('pl.day_date')}, pl.time_of_day, pl.price_mode, pl.start_time, pl.end_time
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
      priceMode?: unknown
      typeOfAdress?: unknown
      startTime?: unknown
      endTime?: unknown
    }
    const next = {
      price_mode: normalizePriceMode(body.priceMode) ?? existing.price_mode ?? null,
      // Catégorie (changeable après un ajout depuis la recherche).
      type_of_adress: Array.isArray(body.typeOfAdress)
        ? JSON.stringify(body.typeOfAdress.filter((v): v is string => typeof v === 'string'))
        : existing.typeOfAdress,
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
      time_of_day: body.timeOfDay !== undefined ? normalizeTimeOfDay(body.timeOfDay) : existing.time_of_day,
      // Heures (null : effacée).
      start_time: body.startTime !== undefined ? normalizeClock(body.startTime) : existing.start_time ?? null,
      end_time: body.endTime !== undefined ? normalizeClock(body.endTime) : existing.end_time ?? null
    }
    await pool.query(
      `UPDATE trip_places SET note_text = $1, amount = $2, currency = $3, payer_participant_ids = $4, day_date = $5, time_of_day = $6,
              price_mode = $8, "typeOfAdress" = $9, start_time = $10, end_time = $11 WHERE id = $7`,
      [next.note_text, next.amount, next.currency, next.payer_participant_ids, next.day_date, next.time_of_day, placeId, next.price_mode, next.type_of_adress, next.start_time, next.end_time]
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
    await deletePlaceFiles('pl.id = $1 AND it.trip_plan_id = $2', [placeId, planId])
    await pool.query(
      `DELETE FROM trip_places WHERE id = $1 AND trip_item_id IN (SELECT id FROM trip_items WHERE trip_plan_id = $2)`,
      [placeId, planId]
    )
    res.json({ success: true })
  },

  // Ordre d'un moment de l'agenda (ou de « À visiter ») mêlant adresses et billets :
  // `{ entries: [{ kind: 'place' | 'ticket', id }] }`, position = rang dans la liste.
  reorderAgenda: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const itemId = parseInt(req.params.itemId!)
    const access = await loadPlanAccess(planId, currentUserId(req))
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    const { rows: itemRows } = await pool.query('SELECT 1 FROM trip_items WHERE id = $1 AND trip_plan_id = $2', [itemId, planId])
    if (!itemRows[0]) {
      res.status(404).json({ error: 'Étape introuvable' })
      return
    }
    const { entries } = (req.body ?? {}) as { entries?: unknown }
    if (!Array.isArray(entries)) {
      res.status(400).json({ error: 'entries invalide' })
      return
    }
    for (const [index, entry] of entries.entries()) {
      const { kind, id } = (entry ?? {}) as { kind?: unknown; id?: unknown }
      if (typeof id !== 'number') continue
      const table = kind === 'ticket' ? 'trip_tickets' : kind === 'place' ? 'trip_places' : kind === 'note' ? 'trip_day_notes' : null
      if (!table) continue
      await pool.query(`UPDATE ${table} SET position = $1 WHERE id = $2 AND trip_item_id = $3`, [index, id, itemId])
    }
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
      timeOfDay?: unknown
      transportType?: unknown
      departurePlace?: unknown
      arrivalPlace?: unknown
      departureTime?: unknown
      arrivalTime?: unknown
      noteText?: unknown
    }
    // Sans jour : billet ajouté dans « À visiter », placé ensuite dans l'agenda d'un jour.
    const dayDate = normalizeDayDate(body.dayDate)
    const timeOfDay = dayDate ? normalizeTimeOfDay(body.timeOfDay) : null
    const { rows: maxRows } = await pool.query<{ max_position: number | null }>(
      'SELECT MAX(position) AS max_position FROM trip_tickets WHERE trip_item_id = $1',
      [itemId]
    )
    const position = (maxRows[0]?.max_position ?? -1) + 1
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO trip_tickets (trip_item_id, day_date, position, transport_type, departure_place, arrival_place, departure_time, arrival_time, note_text, time_of_day,
                                 price_mode, payer_participant_ids)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'per_person', $11) RETURNING id`,
      [
        itemId,
        dayDate,
        position,
        typeof body.transportType === 'string' && body.transportType ? body.transportType : 'train',
        typeof body.departurePlace === 'string' ? body.departurePlace : null,
        typeof body.arrivalPlace === 'string' ? body.arrivalPlace : null,
        typeof body.departureTime === 'string' ? body.departureTime : null,
        typeof body.arrivalTime === 'string' ? body.arrivalTime : null,
        typeof body.noteText === 'string' ? body.noteText : null,
        timeOfDay,
        joinedByEveryone(access.participants)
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
              tk.note_text, tk.amount, tk.currency, tk.payer_participant_ids, tk.time_of_day, tk.price_mode,
              tk.fuel_amount, tk.toll_amount, tk.rental_amount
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
      timeOfDay?: unknown
      transportType?: unknown
      departurePlace?: unknown
      arrivalPlace?: unknown
      departureTime?: unknown
      arrivalTime?: unknown
      noteText?: unknown
      amount?: unknown
      currency?: unknown
      payerParticipantIds?: unknown
      priceMode?: unknown
      fuelAmount?: unknown
      tollAmount?: unknown
      rentalAmount?: unknown
    }
    // Voiture : carburant estimé et péages ; le prix devient leur somme.
    const money = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : null)
    // Hors voiture, le front les efface (null) et le prix saisi est gardé tel quel.
    const isCar = (typeof body.transportType === 'string' ? body.transportType : existing.transport_type) === 'car'
    const hasCarCosts = isCar && (body.fuelAmount !== undefined || body.tollAmount !== undefined || body.rentalAmount !== undefined)
    const fuel = body.fuelAmount !== undefined ? money(body.fuelAmount) : existing.fuel_amount != null ? Number(existing.fuel_amount) : null
    const toll = body.tollAmount !== undefined ? money(body.tollAmount) : existing.toll_amount != null ? Number(existing.toll_amount) : null
    const rental = body.rentalAmount !== undefined ? money(body.rentalAmount) : existing.rental_amount != null ? Number(existing.rental_amount) : null
    // Voiture : prix = location + carburant + péages.
    if (hasCarCosts) body.amount = fuel === null && toll === null && rental === null ? null : (fuel ?? 0) + (toll ?? 0) + (rental ?? 0)
    const next = {
      price_mode: normalizePriceMode(body.priceMode) ?? existing.price_mode ?? null,
      fuel_amount: fuel,
      toll_amount: toll,
      rental_amount: rental,
      // null : billet remis dans « À visiter » (sans jour ni moment).
      day_date: body.dayDate === null ? null : body.dayDate !== undefined ? normalizeDayDate(body.dayDate) ?? existing.day_date : existing.day_date,
      time_of_day: body.timeOfDay !== undefined ? normalizeTimeOfDay(body.timeOfDay) : existing.time_of_day ?? null,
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
              departure_time = $5, arrival_time = $6, note_text = $7, amount = $8, currency = $9, payer_participant_ids = $10,
              time_of_day = $12, price_mode = $13, fuel_amount = $14, toll_amount = $15, rental_amount = $16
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
        ticketId,
        next.day_date ? next.time_of_day : null,
        next.price_mode,
        next.fuel_amount,
        next.toll_amount,
        next.rental_amount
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
    await deleteTicketAttachments('tk.id = $1 AND it.trip_plan_id = $2', [ticketId, planId])
    await pool.query(
      `DELETE FROM trip_tickets WHERE id = $1 AND trip_item_id IN (SELECT id FROM trip_items WHERE trip_plan_id = $2)`,
      [ticketId, planId]
    )
    res.json({ success: true })
  },

  // « J'y vais » / « Je n'y vais plus » sur une adresse ou un billet (`{ join, participantId? }`), ou
  // tout le monde / personne (`{ everyone: true | false }`).
  joinPlace: (req: AuthRequest, res: Response) => toggleJoin(req, res, 'trip_places', 'placeId'),
  joinTicket: (req: AuthRequest, res: Response) => toggleJoin(req, res, 'trip_tickets', 'ticketId'),

  // ─── Hébergements : `{ title, checkInDate, checkOutDate, checkInTime?, checkOutTime?, link?,
  // noteText?, amount?, currency?, priceMode?, latitude?, longitude? }` ─────
  addStay: async (req: AuthRequest, res: Response): Promise<void> => {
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
    const fields = stayFieldsFromBody((req.body ?? {}) as Record<string, unknown>, false)
    if (!fields.title || !fields.check_in_date || !fields.check_out_date || String(fields.check_out_date) <= String(fields.check_in_date)) {
      res.status(400).json({ error: "Nom, date d'arrivée et date de départ (après l'arrivée) requis" })
      return
    }
    const { rows: itemRows } = await pool.query('SELECT 1 FROM trip_items WHERE id = $1 AND trip_plan_id = $2', [itemId, planId])
    if (!itemRows[0]) {
      res.status(404).json({ error: 'Étape introuvable' })
      return
    }
    // Celui qui ajoute l'hébergement y dort (il peut s'enlever).
    fields.payer_participant_ids = joinedByAuthor(access.participants, userId)
    const columns = ['trip_item_id', ...Object.keys(fields)]
    const values = [itemId, ...Object.values(fields)]
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO trip_stays (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
      values
    )
    res.status(201).json({ id: rows[0]!.id })
  },

  updateStay: async (req: AuthRequest, res: Response): Promise<void> => {
    const stay = await findStayForEdit(req, res)
    if (!stay) return
    const fields = stayFieldsFromBody((req.body ?? {}) as Record<string, unknown>, true)
    if ('title' in fields && !fields.title) {
      res.status(400).json({ error: 'Le nom est requis' })
      return
    }
    const checkIn = String(fields.check_in_date ?? stay.check_in_date)
    const checkOut = String(fields.check_out_date ?? stay.check_out_date)
    if (('check_in_date' in fields && !fields.check_in_date) || ('check_out_date' in fields && !fields.check_out_date) || checkOut <= checkIn) {
      res.status(400).json({ error: "La date de départ doit suivre la date d'arrivée" })
      return
    }
    const entries = Object.entries(fields)
    if (entries.length) {
      await pool.query(
        `UPDATE trip_stays SET ${entries.map(([column], i) => `${column} = $${i + 1}`).join(', ')} WHERE id = $${entries.length + 1}`,
        [...entries.map(([, value]) => value), stay.id]
      )
    }
    res.json({ success: true })
  },

  removeStay: async (req: AuthRequest, res: Response): Promise<void> => {
    const stay = await findStayForEdit(req, res)
    if (!stay) return
    await deleteStayFiles('st.id = $1', [stay.id])
    await pool.query('DELETE FROM trip_stays WHERE id = $1', [stay.id])
    res.json({ success: true })
  },

  // « Je dors là » / tout le monde / personne (comme les adresses et billets).
  joinStay: (req: AuthRequest, res: Response) => toggleJoin(req, res, 'trip_stays', 'stayId'),

  // ─── Notes d'une journée : `{ dayDate, timeOfDay?, text }` (sans moment : « À caler ») ─────
  addDayNote: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const itemId = parseInt(req.params.itemId!)
    const access = await loadPlanAccess(planId, currentUserId(req))
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.canEdit) {
      res.status(403).json({ error: 'Non autorisé' })
      return
    }
    const body = (req.body ?? {}) as {
      dayDate?: unknown
      timeOfDay?: unknown
      text?: unknown
      startTime?: unknown
      endTime?: unknown
      amount?: unknown
      currency?: unknown
      priceMode?: unknown
    }
    const dayDate = normalizeDayDate(body.dayDate)
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, DAY_NOTE_MAX_LENGTH) : ''
    if (!dayDate || !text) {
      res.status(400).json({ error: 'dayDate et text requis' })
      return
    }
    const { rows: itemRows } = await pool.query('SELECT 1 FROM trip_items WHERE id = $1 AND trip_plan_id = $2', [itemId, planId])
    if (!itemRows[0]) {
      res.status(404).json({ error: 'Étape introuvable' })
      return
    }
    // En fin de liste (position commune aux adresses, billets et notes de l'étape).
    const { rows: maxRows } = await pool.query<{ max_position: number | null }>(
      `SELECT MAX(position) AS max_position FROM (
         SELECT position FROM trip_places WHERE trip_item_id = $1
         UNION ALL SELECT position FROM trip_tickets WHERE trip_item_id = $1
         UNION ALL SELECT position FROM trip_day_notes WHERE trip_item_id = $1) p`,
      [itemId]
    )
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO trip_day_notes (trip_item_id, day_date, time_of_day, text, position, start_time, end_time, amount, currency, price_mode)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [
        itemId,
        dayDate,
        normalizeTimeOfDay(body.timeOfDay),
        text,
        (maxRows[0]?.max_position ?? -1) + 1,
        normalizeClock(body.startTime),
        normalizeClock(body.endTime),
        typeof body.amount === 'number' && Number.isFinite(body.amount) && body.amount > 0 ? body.amount : null,
        typeof body.currency === 'string' && body.currency ? body.currency : 'EUR',
        normalizePriceMode(body.priceMode) ?? null
      ]
    )
    res.status(201).json({ id: rows[0]!.id })
  },

  updateDayNote: async (req: AuthRequest, res: Response): Promise<void> => {
    const note = await findDayNoteForEdit(req, res)
    if (!note) return
    const body = (req.body ?? {}) as {
      text?: unknown
      timeOfDay?: unknown
      dayDate?: unknown
      startTime?: unknown
      endTime?: unknown
      amount?: unknown
      currency?: unknown
      priceMode?: unknown
    }
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, DAY_NOTE_MAX_LENGTH) : note.text
    if (!text) {
      res.status(400).json({ error: 'La note est vide' })
      return
    }
    const timeOfDay = body.timeOfDay !== undefined ? normalizeTimeOfDay(body.timeOfDay) : note.time_of_day
    // Déplacée vers un autre jour de l'étape (une note a toujours un jour).
    const dayDate = body.dayDate !== undefined ? (normalizeDayDate(body.dayDate) ?? note.day_date) : note.day_date
    const startTime = body.startTime !== undefined ? normalizeClock(body.startTime) : note.start_time
    const endTime = body.endTime !== undefined ? normalizeClock(body.endTime) : note.end_time
    const amount =
      body.amount !== undefined ? (typeof body.amount === 'number' && Number.isFinite(body.amount) ? Math.max(0, body.amount) : null) : note.amount
    const currency = typeof body.currency === 'string' && body.currency ? body.currency : note.currency
    const priceMode = normalizePriceMode(body.priceMode) ?? note.price_mode
    await pool.query(
      `UPDATE trip_day_notes SET text = $1, time_of_day = $2, day_date = $3, start_time = $4, end_time = $5, amount = $6, currency = $7, price_mode = $8
       WHERE id = $9`,
      [text, timeOfDay, dayDate, startTime, endTime, amount, currency, priceMode, note.id]
    )
    res.json({ success: true })
  },

  removeDayNote: async (req: AuthRequest, res: Response): Promise<void> => {
    const note = await findDayNoteForEdit(req, res)
    if (!note) return
    await pool.query('DELETE FROM trip_day_notes WHERE id = $1', [note.id])
    res.json({ success: true })
  },

  // ─── Fichiers d'un billet / d'une adresse (PDF ou image ; un par voyageur, rattaché à un
  // participant ou non) : privés, servis seulement aux membres du voyage ─────
  uploadTicketFile: ticketFileRoutes.upload,
  getTicketFile: ticketFileRoutes.get,
  updateTicketFile: ticketFileRoutes.update,
  removeTicketFile: ticketFileRoutes.remove,
  uploadPlaceFile: placeFileRoutes.upload,
  getPlaceFile: placeFileRoutes.get,
  updatePlaceFile: placeFileRoutes.update,
  removePlaceFile: placeFileRoutes.remove,
  uploadStayFile: stayFileRoutes.upload,
  getStayFile: stayFileRoutes.get,
  updateStayFile: stayFileRoutes.update,
  removeStayFile: stayFileRoutes.remove,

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
      pic_thumbs?: Record<string, string | null> | null
      typeOfAdress: string
      source: string
    }

    // Exclut le type "Ville/Village" (ADRESSE_TYPE.VILLE) : une recommandation "à visiter" n'a pas
    // de sens pour l'entrée qui représente la ville elle-même (souvent la ville de recherche du
    // bloc en question, retrouvée telle quelle par le ILIKE ci-dessus).
    const { rows: ownRows } = await pool.query<CandidateRow>(
      `SELECT id, title, "locationName", city, country, latitude, longitude, "mainPicSrc", pic_thumbs, "typeOfAdress", 'mine' AS source
       FROM addresses
       WHERE user_id = $1 AND (city ILIKE $2 OR "locationName" ILIKE $2 OR title ILIKE $2)
         AND id NOT IN (SELECT address_id FROM trip_places WHERE trip_item_id = $3 AND address_id IS NOT NULL)
         AND NOT ("typeOfAdress"::jsonb ? 'Ville/Village')
       ORDER BY id DESC
       LIMIT 10`,
      [userId, like, itemId]
    )
    const { rows: otherRows } = await pool.query<CandidateRow>(
      `SELECT a.id, a.title, a."locationName", a.city, a.country, a.latitude, a.longitude, a."mainPicSrc", a.pic_thumbs, a."typeOfAdress", 'other' AS source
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
        photoThumb: r.pic_thumbs?.[r.mainPicSrc] ?? undefined,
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

    // Compte invité : en attente jusqu'à ce qu'il accepte (notification « … vous invite »).
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO trip_participants (trip_plan_id, user_id, display_name, role, invite_status)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [planId, linkedUserId, finalDisplayName, linkedUserId ? 'collaborator' : 'participant', linkedUserId ? 'pending' : null]
    )
    if (linkedUserId) await notifyTripInvite(linkedUserId, userId, access.plan)
    res.status(201).json({ id: rows[0]!.id, hasAccount: linkedUserId !== null })
  },

  // Renommer un participant sans compte (un compte garde le nom de son profil).
  renameParticipant: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const participantId = parseInt(req.params.participantId!)
    const access = await loadPlanAccess(planId, currentUserId(req))
    if (!access || !access.canAccess) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (!access.isOwner) {
      res.status(403).json({ error: 'Seul le créateur du plan peut gérer les participants' })
      return
    }
    const target = access.participants.find((p) => p.id === participantId)
    if (!target) {
      res.status(404).json({ error: 'Participant introuvable' })
      return
    }
    if (target.user_id !== null) {
      res.status(400).json({ error: 'Un participant avec un compte garde le nom de son profil' })
      return
    }
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim().slice(0, 50) : ''
    if (!displayName) {
      res.status(400).json({ error: 'Nom requis' })
      return
    }
    await pool.query('UPDATE trip_participants SET display_name = $1 WHERE id = $2 AND trip_plan_id = $3', [displayName, participantId, planId])
    res.json({ success: true })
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
    await removeParticipantEverywhere(planId, participantId)
    if (target.user_id !== null) await clearTripInvite(target.user_id, planId)
    res.json({ success: true })
  },

  // Réponse à une invitation (bandeau du voyage) : accepter (on peut alors modifier le voyage) ou
  // refuser (retiré des participants, de ce où il était inscrit, ses fichiers joints supprimés).
  respondInvitation: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const userId = currentUserId(req)!
    const access = await loadPlanAccess(planId, userId)
    const me = access?.participants.find((p) => p.user_id === userId)
    if (!access || !me || access.isOwner) {
      res.status(404).json({ error: 'Invitation introuvable' })
      return
    }
    const accept = (req.body as { accept?: unknown }).accept === true
    if (accept) await pool.query('UPDATE trip_participants SET invite_status = NULL WHERE id = $1', [me.id])
    else await removeParticipantEverywhere(planId, me.id)
    await clearTripInvite(userId, planId)
    await notify({
      recipientId: access.plan.user_id,
      actorId: userId,
      type: accept ? 'trip_invite_accepted' : 'trip_invite_declined',
      targetType: 'trip_plan',
      targetId: planId,
      meta: { title: access.plan.title, slug: access.plan.slug ?? undefined }
    })
    res.json({ success: true })
  },

  // Quitter un voyage (pas son créateur) : même nettoyage qu'un refus.
  // Archiver / désarchiver un voyage, pour soi seulement (les autres participants ne voient pas de
  // changement) : il passe dans l'onglet « Archivés » de la liste.
  archive: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const userId = currentUserId(req)!
    const access = await loadPlanAccess(planId, userId)
    const me = access?.participants.find((p) => p.user_id === userId)
    if (!access || !me) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    const archived = (req.body as { archived?: unknown }).archived !== false
    await pool.query(`UPDATE trip_participants SET archived_at = ${archived ? 'NOW()' : 'NULL'} WHERE id = $1`, [me.id])
    res.json({ archived })
  },

  leave: async (req: AuthRequest, res: Response): Promise<void> => {
    const planId = parseInt(req.params.id!)
    const userId = currentUserId(req)!
    const access = await loadPlanAccess(planId, userId)
    const me = access?.participants.find((p) => p.user_id === userId)
    if (!access || !me) {
      res.status(404).json({ error: 'Plan introuvable' })
      return
    }
    if (access.isOwner) {
      res.status(400).json({ error: 'Le créateur ne peut pas quitter son voyage (il peut le supprimer)' })
      return
    }
    await removeParticipantEverywhere(planId, me.id)
    await clearTripInvite(userId, planId)
    await notify({
      recipientId: access.plan.user_id,
      actorId: userId,
      type: 'trip_member_left',
      targetType: 'trip_plan',
      targetId: planId,
      meta: { title: access.plan.title, slug: access.plan.slug ?? undefined }
    })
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
    await pool.query(`UPDATE trip_participants SET user_id = $1, role = 'collaborator', invite_status = 'pending' WHERE id = $2`, [linkedUserId, participantId])
    await notifyTripInvite(linkedUserId, userId, access.plan)
    res.json({ success: true })
  }
}
