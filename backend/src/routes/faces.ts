import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId } from '../lib/ownership.js'
import {
  boxOverlap,
  decodeDescriptor,
  encodeDescriptor,
  faceThumbDataUrl,
  matchFace,
  MAX_FACES_PER_PHOTO,
  MAX_REFERENCES_PER_PERSON,
  normalizePersonName,
  parseBox,
  parseDescriptor,
  parseFaceThumb,
  rematchAgainst,
  similarity,
  type FaceStatus,
  type IFaceBox,
  type IPersonReferences
} from '../lib/faces.js'

// Reconnaissance des personnes sur ses photos (lib/faces.ts). Tout est privé : chaque requête est
// limitée au compte connecté, sur ses propres photos (photos.user_id), et rien de tout ça n'est
// renvoyé par une autre route (albums, fil, profil public…).

const SCAN_BATCH_MAX = 20
const PENDING_MAX = 50
const REVIEW_MAX = 120
const BULK_MAX = 500

interface IFaceRow {
  id: number
  photo_id: number
  box_x: number
  box_y: number
  box_w: number
  box_h: number
  thumb: Buffer | null
  status: FaceStatus
  person_id: number | null
  person_name?: string | null
  similarity: number | null
}

const FACE_COLUMNS = 'f.id, f.photo_id, f.box_x, f.box_y, f.box_w, f.box_h, f.thumb, f.status, f.person_id, f.similarity'

const toFace = (r: IFaceRow) => ({
  id: r.id,
  photoId: r.photo_id,
  box: { x: r.box_x, y: r.box_y, w: r.box_w, h: r.box_h },
  thumb: faceThumbDataUrl(r.thumb),
  status: r.status,
  personId: r.person_id,
  personName: r.person_name ?? null,
  similarity: r.similarity === null ? null : Math.round(r.similarity * 100) / 100
})

const parseIds = (value: unknown, max: number): number[] => {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []
  return [...new Set(list.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, max)
}

const requireUser = (req: AuthRequest, res: Response): number | null => {
  const userId = currentUserId(req)
  if (userId === null) res.status(401).json({ error: 'Unauthorized' })
  return userId
}

const fail = (res: Response, message: string, error: unknown) =>
  res.status(500).json({ error: message, details: error instanceof Error ? error.message : 'Unknown error' })

// Personnes qui n'ont plus aucun visage (photo supprimée, album supprimé, seul visage corrigé…) :
// supprimées, comme dans la galerie du téléphone. Fait à la lecture (liste, statut) plutôt qu'à
// chaque façon de supprimer une photo : rien à oublier quand une nouvelle façon apparaît.
async function deleteOrphanPeople(userId: number): Promise<void> {
  await pool.query(
    `DELETE FROM face_people fp WHERE fp.user_id = $1
        AND NOT EXISTS (SELECT 1 FROM photo_faces f WHERE f.person_id = fp.id)`,
    [userId]
  )
}

async function isEnabled(userId: number): Promise<boolean> {
  const { rows } = await pool.query<{ faces_enabled: boolean }>('SELECT faces_enabled FROM users WHERE id = $1', [userId])
  return rows[0]?.faces_enabled === true
}

// Références de ses personnes : les visages confirmés les plus récents de chacune.
async function loadReferences(userId: number, personIds?: number[]): Promise<IPersonReferences[]> {
  const params: unknown[] = [userId, MAX_REFERENCES_PER_PERSON]
  if (personIds) params.push(personIds)
  const { rows } = await pool.query<{ person_id: number; descriptor: Buffer }>(
    `SELECT person_id, descriptor FROM (
       SELECT f.person_id, f.descriptor,
              ROW_NUMBER() OVER (PARTITION BY f.person_id ORDER BY f.updated_at DESC, f.id DESC) AS rn
         FROM photo_faces f
        WHERE f.user_id = $1 AND f.status = 'confirmed' AND f.person_id IS NOT NULL
              ${personIds ? 'AND f.person_id = ANY($3::int[])' : ''}
     ) t WHERE rn <= $2`,
    params
  )
  const byPerson = new Map<number, Float32Array[]>()
  for (const r of rows) {
    const list = byPerson.get(r.person_id) ?? []
    list.push(decodeDescriptor(r.descriptor))
    byPerson.set(r.person_id, list)
  }
  return [...byPerson].map(([personId, descriptors]) => ({ personId, descriptors }))
}

// Des personnes ont de nouvelles références : leurs visages ressemblants, pas encore confirmés, leur
// sont proposés ou attribués. Renvoie le nombre de visages modifiés.
async function rematchForPeople(userId: number, personIds: number[]): Promise<number> {
  if (!personIds.length) return 0
  const people = await loadReferences(userId, personIds)
  if (!people.length) return 0
  const { rows } = await pool.query<{
    id: number
    descriptor: Buffer
    person_id: number | null
    status: FaceStatus
    similarity: number | null
    rejected_person_ids: number[]
  }>(
    `SELECT id, descriptor, person_id, status, similarity, rejected_person_ids FROM photo_faces
      WHERE user_id = $1 AND status IN ('unknown', 'suggested', 'auto')`,
    [userId]
  )
  const updates: { id: number; personId: number; status: string; similarity: number }[] = []
  for (const row of rows) {
    const descriptor = decodeDescriptor(row.descriptor)
    let current = { personId: row.person_id, status: row.status, similarity: row.similarity }
    let changed = false
    for (const person of people) {
      if (row.rejected_person_ids?.includes(person.personId)) continue
      let score = 0
      for (const ref of person.descriptors) score = Math.max(score, similarity(descriptor, ref))
      const next = rematchAgainst(current, { personId: person.personId, score })
      if (next?.personId) {
        current = { personId: next.personId, status: next.status, similarity: next.similarity }
        changed = true
      }
    }
    if (changed && current.personId !== null) {
      updates.push({ id: row.id, personId: current.personId, status: current.status, similarity: current.similarity ?? 0 })
    }
  }
  if (updates.length) {
    await pool.query(
      `UPDATE photo_faces AS f SET person_id = v.person_id, status = v.status, similarity = v.similarity, updated_at = NOW()
         FROM (SELECT unnest($1::int[]) AS id, unnest($2::int[]) AS person_id, unnest($3::text[]) AS status,
                      unnest($4::real[]) AS similarity) AS v
        WHERE f.id = v.id AND f.user_id = $5`,
      [updates.map((u) => u.id), updates.map((u) => u.personId), updates.map((u) => u.status), updates.map((u) => u.similarity), userId]
    )
  }
  return updates.length
}

// Personne de ce nom (sans tenir compte des majuscules), créée si besoin.
async function findOrCreatePerson(userId: number, name: string): Promise<number> {
  const existing = await pool.query<{ id: number }>('SELECT id FROM face_people WHERE user_id = $1 AND lower(name) = lower($2)', [userId, name])
  if (existing.rows[0]) return existing.rows[0].id
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO face_people (user_id, name) VALUES ($1, $2)
     ON CONFLICT (user_id, lower(name)) DO UPDATE SET name = face_people.name RETURNING id`,
    [userId, name]
  )
  return rows[0]!.id
}

async function loadFacesOf(userId: number, photoIds: number[]) {
  const { rows } = await pool.query<IFaceRow>(
    `SELECT ${FACE_COLUMNS}, fp.name AS person_name
       FROM photo_faces f LEFT JOIN face_people fp ON fp.id = f.person_id
      WHERE f.user_id = $1 AND f.photo_id = ANY($2::int[]) AND f.status <> 'ignored'
      ORDER BY f.box_x ASC`,
    [userId, photoIds]
  )
  return rows.map(toFace)
}

interface IScanFace {
  box: IFaceBox
  descriptor: number[]
  score: number
  thumb: Buffer | null
}

const parseScanFaces = (value: unknown): IScanFace[] | null => {
  if (!Array.isArray(value) || value.length > MAX_FACES_PER_PHOTO) return null
  const faces: IScanFace[] = []
  for (const item of value as Record<string, unknown>[]) {
    const box = parseBox(item?.box)
    const descriptor = parseDescriptor(item?.descriptor)
    if (!box || !descriptor) return null
    const score = typeof item.score === 'number' && Number.isFinite(item.score) ? Math.max(0, Math.min(1, item.score)) : 0
    faces.push({ box, descriptor, score, thumb: parseFaceThumb(item.thumb) })
  }
  return faces
}

export const facesRoutes = {
  // État de la fonction pour le compte connecté : activée ou non, et avancement de l'analyse.
  status: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    try {
      const enabled = await isEnabled(userId)
      if (!enabled) {
        res.json({ enabled: false, total: 0, scanned: 0, faces: 0, people: 0, toReview: 0 })
        return
      }
      await deleteOrphanPeople(userId)
      const { rows } = await pool.query<{ total: string; scanned: string; faces: string; people: string; to_review: string }>(
        `SELECT
           (SELECT COUNT(*) FROM photos p WHERE p.user_id = $1 AND p.type = 'image') AS total,
           (SELECT COUNT(*) FROM photos p WHERE p.user_id = $1 AND p.type = 'image' AND p.faces_scan_src = p.url) AS scanned,
           (SELECT COUNT(*) FROM photo_faces f WHERE f.user_id = $1 AND f.status <> 'ignored') AS faces,
           (SELECT COUNT(*) FROM face_people fp WHERE fp.user_id = $1) AS people,
           (SELECT COUNT(*) FROM photo_faces f WHERE f.user_id = $1 AND f.status IN ('unknown', 'suggested')) AS to_review`,
        [userId]
      )
      const r = rows[0]!
      res.json({
        enabled: true,
        total: Number(r.total),
        scanned: Number(r.scanned),
        faces: Number(r.faces),
        people: Number(r.people),
        toReview: Number(r.to_review)
      })
    } catch (error) {
      fail(res, 'Failed to load faces status', error)
    }
  },

  // Activer / désactiver. Désactiver efface tout : visages, personnes et analyses.
  settings: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const enabled = (req.body as { enabled?: unknown } | undefined)?.enabled
    if (typeof enabled !== 'boolean') {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query('UPDATE users SET faces_enabled = $2 WHERE id = $1', [userId, enabled])
      if (!enabled) {
        await client.query('DELETE FROM photo_faces WHERE user_id = $1', [userId])
        await client.query('DELETE FROM face_people WHERE user_id = $1', [userId])
        await client.query('UPDATE photos SET faces_scan_src = NULL WHERE user_id = $1 AND faces_scan_src IS NOT NULL', [userId])
      }
      await client.query('COMMIT')
      res.json({ enabled })
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})
      fail(res, 'Failed to update faces settings', error)
    } finally {
      client.release()
    }
  },

  // Photos à analyser (jamais analysées, ou image changée depuis : retouche), plus récentes d'abord.
  // `?ids=` : seulement parmi ces photos (celle ouverte dans le visualiseur, celles qu'on vient d'envoyer).
  pending: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const limit = Math.min(PENDING_MAX, Math.max(1, Number(req.query.limit) || 20))
    const ids = parseIds(req.query.ids, 300)
    try {
      if (!(await isEnabled(userId))) {
        res.json([])
        return
      }
      const params: unknown[] = [userId, limit]
      if (ids.length) params.push(ids)
      const { rows } = await pool.query<{ id: number; url: string }>(
        `SELECT p.id, p.url FROM photos p
          WHERE p.user_id = $1 AND p.type = 'image' AND p.url <> '' AND p.faces_scan_src IS DISTINCT FROM p.url
                ${ids.length ? 'AND p.id = ANY($3::int[])' : ''}
          ORDER BY p.id DESC LIMIT $2`,
        params
      )
      res.json(rows)
    } catch (error) {
      fail(res, 'Failed to load photos to scan', error)
    }
  },

  // Image d'une de ses photos, relayée par le serveur : repli quand le navigateur ne peut pas la lire
  // directement sur R2 (règle CORS du bucket absente ou incomplète).
  image: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const photoId = Number(req.params.photoId)
    if (!Number.isInteger(photoId) || photoId <= 0) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    try {
      const { rows } = await pool.query<{ url: string }>(
        `SELECT p.url FROM photos p JOIN users u ON u.id = p.user_id
          WHERE p.id = $1 AND p.user_id = $2 AND u.faces_enabled = TRUE AND p.type = 'image'`,
        [photoId, userId]
      )
      const url = rows[0]?.url
      if (!url || !url.startsWith('https://')) {
        res.status(404).json({ error: 'Photo introuvable' })
        return
      }
      const upstream = await fetch(url)
      if (!upstream.ok) {
        res.status(502).json({ error: 'Image indisponible' })
        return
      }
      res.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'image/webp')
      res.setHeader('Cache-Control', 'private, max-age=3600')
      res.send(Buffer.from(await upstream.arrayBuffer()))
    } catch (error) {
      fail(res, 'Failed to load image', error)
    }
  },

  // Résultats d'analyse de quelques photos (`results: [{ photoId, src, faces }]`). Les anciens visages
  // de la photo sont remplacés ; celui qui était déjà identifié au même endroit garde sa personne.
  // Les nouveaux visages sont comparés à ses personnes (reconnus, proposés ou inconnus).
  scan: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const results = (req.body as { results?: unknown } | undefined)?.results
    if (!Array.isArray(results) || !results.length || results.length > SCAN_BATCH_MAX) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    const parsed: { photoId: number; src: string; faces: IScanFace[] }[] = []
    for (const item of results as Record<string, unknown>[]) {
      const photoId = Number(item?.photoId)
      const faces = parseScanFaces(item?.faces)
      if (!Number.isInteger(photoId) || photoId <= 0 || typeof item.src !== 'string' || !faces) {
        res.status(400).json({ error: 'Paramètres invalides' })
        return
      }
      parsed.push({ photoId, src: item.src, faces })
    }
    try {
      if (!(await isEnabled(userId))) {
        res.status(409).json({ error: 'Reconnaissance des personnes désactivée' })
        return
      }
      // Seulement ses photos, et seulement si l'image analysée est toujours la sienne (pas retouchée
      // entre-temps : elle sera réanalysée).
      const { rows: owned } = await pool.query<{ id: number; url: string }>(
        'SELECT id, url FROM photos WHERE user_id = $1 AND id = ANY($2::int[])',
        [userId, parsed.map((p) => p.photoId)]
      )
      const currentUrl = new Map(owned.map((r) => [r.id, r.url]))
      const accepted = parsed.filter((p) => currentUrl.get(p.photoId) === p.src)
      const people = accepted.some((p) => p.faces.length) ? await loadReferences(userId) : []
      const touchedPeople = new Set<number>()

      for (const item of accepted) {
        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          const { rows: previous } = await client.query<IFaceRow & { rejected_person_ids: number[] }>(
            `SELECT ${FACE_COLUMNS}, f.rejected_person_ids FROM photo_faces f WHERE f.user_id = $1 AND f.photo_id = $2`,
            [userId, item.photoId]
          )
          await client.query('DELETE FROM photo_faces WHERE user_id = $1 AND photo_id = $2', [userId, item.photoId])
          for (const face of item.faces) {
            // Même visage qu'avant (retouche, nouvelle analyse) : on garde ce que l'utilisateur avait décidé.
            const kept = previous.find(
              (old) =>
                (old.status === 'confirmed' || old.status === 'ignored') &&
                boxOverlap({ x: old.box_x, y: old.box_y, w: old.box_w, h: old.box_h }, face.box) > 0.5
            )
            const rejected = kept?.rejected_person_ids ?? []
            const match = kept
              ? { personId: kept.person_id, status: kept.status, similarity: null }
              : matchFace(Float32Array.from(face.descriptor), people, rejected)
            if (kept?.status === 'confirmed' && kept.person_id) touchedPeople.add(kept.person_id)
            await client.query(
              `INSERT INTO photo_faces (photo_id, user_id, box_x, box_y, box_w, box_h, score, descriptor, thumb, person_id, status, similarity, rejected_person_ids)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
              [
                item.photoId,
                userId,
                face.box.x,
                face.box.y,
                face.box.w,
                face.box.h,
                face.score,
                encodeDescriptor(face.descriptor),
                face.thumb,
                match.personId,
                match.status,
                match.similarity,
                rejected
              ]
            )
          }
          await client.query('UPDATE photos SET faces_scan_src = $3 WHERE id = $1 AND user_id = $2', [item.photoId, userId, item.src])
          await client.query('COMMIT')
        } catch (error) {
          await client.query('ROLLBACK').catch(() => {})
          throw error
        } finally {
          client.release()
        }
      }
      const faces = accepted.length ? await loadFacesOf(userId, accepted.map((p) => p.photoId)) : []
      res.json({
        scanned: accepted.map((p) => p.photoId),
        skipped: parsed.length - accepted.length,
        faces
      })
    } catch (error) {
      fail(res, 'Failed to save faces', error)
    }
  },

  // Visages d'une de ses photos (sous la photo, dans le visualiseur).
  photoFaces: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const photoId = Number(req.params.photoId)
    if (!Number.isInteger(photoId) || photoId <= 0) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    try {
      const { rows } = await pool.query<{ url: string; type: string; faces_scan_src: string | null; faces_enabled: boolean }>(
        `SELECT p.url, p.type, p.faces_scan_src, u.faces_enabled
           FROM photos p JOIN users u ON u.id = p.user_id WHERE p.id = $1 AND p.user_id = $2`,
        [photoId, userId]
      )
      const photo = rows[0]
      if (!photo || !photo.faces_enabled) {
        res.json({ enabled: !!photo?.faces_enabled, scanned: false, faces: [] })
        return
      }
      res.json({
        enabled: true,
        scanned: photo.type !== 'image' || photo.faces_scan_src === photo.url,
        faces: await loadFacesOf(userId, [photoId])
      })
    } catch (error) {
      fail(res, 'Failed to load photo faces', error)
    }
  },

  // Identifier des visages (`faceIds`) :
  // - assign : c'est `personId`, ou `name` (personne existante du même nom, sinon créée) ;
  // - reject : ce n'est pas la personne proposée (on ne la reproposera plus pour ce visage) ;
  // - ignore : pas un visage / personne à ne pas suivre ;
  // - clear : retirer le nom (redevient « Qui est-ce ? »).
  // Après une identification, ses autres visages ressemblants sont reconnus ou proposés.
  update: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const body = (req.body ?? {}) as { faceIds?: unknown; action?: unknown; personId?: unknown; name?: unknown }
    const faceIds = parseIds(body.faceIds, BULK_MAX)
    const action = body.action
    if (!faceIds.length || !['assign', 'reject', 'ignore', 'clear'].includes(action as string)) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    try {
      const { rows: faces } = await pool.query<{ id: number; photo_id: number; person_id: number | null; descriptor: Buffer; rejected_person_ids: number[] }>(
        'SELECT id, photo_id, person_id, descriptor, rejected_person_ids FROM photo_faces WHERE user_id = $1 AND id = ANY($2::int[])',
        [userId, faceIds]
      )
      if (!faces.length) {
        res.status(404).json({ error: 'Visage introuvable' })
        return
      }
      const ids = faces.map((f) => f.id)
      let recognized = 0
      let personId: number | null = null

      if (action === 'assign') {
        if (body.personId !== undefined && body.personId !== null) {
          const { rows } = await pool.query<{ id: number }>('SELECT id FROM face_people WHERE id = $1 AND user_id = $2', [Number(body.personId), userId])
          personId = rows[0]?.id ?? null
          if (personId === null) {
            res.status(404).json({ error: 'Personne introuvable' })
            return
          }
        } else {
          const name = normalizePersonName(body.name)
          if (!name) {
            res.status(400).json({ error: 'Nom invalide' })
            return
          }
          personId = await findOrCreatePerson(userId, name)
        }
        await pool.query(
          `UPDATE photo_faces SET person_id = $3, status = 'confirmed', similarity = NULL,
                  rejected_person_ids = array_remove(rejected_person_ids, $3), updated_at = NOW()
            WHERE user_id = $1 AND id = ANY($2::int[])`,
          [userId, ids, personId]
        )
        recognized = await rematchForPeople(userId, [personId])
      } else if (action === 'reject') {
        // Chaque visage : la personne proposée est écartée, puis on cherche quelqu'un d'autre.
        const people = await loadReferences(userId)
        for (const face of faces) {
          const rejected = [...new Set([...(face.rejected_person_ids ?? []), ...(face.person_id ? [face.person_id] : [])])]
          const match = matchFace(decodeDescriptor(face.descriptor), people, rejected)
          await pool.query(
            `UPDATE photo_faces SET person_id = $3, status = $4, similarity = $5, rejected_person_ids = $6, updated_at = NOW()
              WHERE user_id = $1 AND id = $2`,
            [userId, face.id, match.personId, match.status, match.similarity, rejected]
          )
        }
      } else {
        await pool.query(
          `UPDATE photo_faces SET person_id = NULL, status = $3, similarity = NULL, updated_at = NOW()
            WHERE user_id = $1 AND id = ANY($2::int[])`,
          [userId, ids, action === 'ignore' ? 'ignored' : 'unknown']
        )
      }
      await deleteOrphanPeople(userId)
      const updated = await loadFacesOf(userId, [...new Set(faces.map((f) => f.photo_id))])
      res.json({ personId, recognized, faces: updated.filter((f) => ids.includes(f.id)) })
    } catch (error) {
      fail(res, 'Failed to update faces', error)
    }
  },

  // Ses personnes, avec leur nombre de photos, leurs visages à confirmer et un visage pour l'avatar.
  people: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    try {
      await deleteOrphanPeople(userId)
      const { rows } = await pool.query<{ id: number; name: string; photo_count: string; to_confirm: string; thumb: Buffer | null }>(
        `SELECT fp.id, fp.name,
                (SELECT COUNT(DISTINCT f.photo_id) FROM photo_faces f
                  WHERE f.person_id = fp.id AND f.status IN ('auto', 'confirmed')) AS photo_count,
                (SELECT COUNT(*) FROM photo_faces f WHERE f.person_id = fp.id AND f.status = 'suggested') AS to_confirm,
                (SELECT f.thumb FROM photo_faces f
                  WHERE f.person_id = fp.id AND f.status = 'confirmed' AND f.thumb IS NOT NULL
                  ORDER BY f.score * f.box_w DESC, f.id DESC LIMIT 1) AS thumb
           FROM face_people fp
          WHERE fp.user_id = $1
          ORDER BY photo_count DESC, fp.name ASC`,
        [userId]
      )
      res.json(
        rows.map((r) => ({
          id: r.id,
          name: r.name,
          photoCount: Number(r.photo_count),
          toConfirm: Number(r.to_confirm),
          thumb: faceThumbDataUrl(r.thumb)
        }))
      )
    } catch (error) {
      fail(res, 'Failed to load people', error)
    }
  },

  // Renommer une personne ; si le nouveau nom est déjà pris par une autre, les deux sont fusionnées.
  renamePerson: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const personId = Number(req.params.id)
    const name = normalizePersonName((req.body as { name?: unknown } | undefined)?.name)
    if (!Number.isInteger(personId) || !name) {
      res.status(400).json({ error: 'Nom invalide' })
      return
    }
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const { rows: mine } = await client.query<{ id: number }>('SELECT id FROM face_people WHERE id = $1 AND user_id = $2', [personId, userId])
      if (!mine[0]) {
        await client.query('ROLLBACK')
        res.status(404).json({ error: 'Personne introuvable' })
        return
      }
      const { rows: other } = await client.query<{ id: number }>(
        'SELECT id FROM face_people WHERE user_id = $1 AND lower(name) = lower($2) AND id <> $3',
        [userId, name, personId]
      )
      let targetId = personId
      if (other[0]) {
        targetId = other[0].id
        await client.query('UPDATE photo_faces SET person_id = $2, updated_at = NOW() WHERE user_id = $3 AND person_id = $1', [personId, targetId, userId])
        await client.query(
          'UPDATE photo_faces SET rejected_person_ids = array_remove(rejected_person_ids, $1) WHERE user_id = $2 AND $1 = ANY(rejected_person_ids)',
          [personId, userId]
        )
        await client.query('DELETE FROM face_people WHERE id = $1 AND user_id = $2', [personId, userId])
      }
      await client.query('UPDATE face_people SET name = $2 WHERE id = $1 AND user_id = $3', [targetId, name, userId])
      await client.query('COMMIT')
      res.json({ id: targetId, name, merged: targetId !== personId })
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})
      fail(res, 'Failed to rename person', error)
    } finally {
      client.release()
    }
  },

  // Supprimer une personne : ses visages redeviennent « Qui est-ce ? ».
  deletePerson: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const personId = Number(req.params.id)
    if (!Number.isInteger(personId)) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    try {
      await pool.query(
        `UPDATE photo_faces SET person_id = NULL, status = 'unknown', similarity = NULL, updated_at = NOW()
          WHERE user_id = $1 AND person_id = $2`,
        [userId, personId]
      )
      await pool.query(
        'UPDATE photo_faces SET rejected_person_ids = array_remove(rejected_person_ids, $2) WHERE user_id = $1 AND $2 = ANY(rejected_person_ids)',
        [userId, personId]
      )
      const { rowCount } = await pool.query('DELETE FROM face_people WHERE id = $1 AND user_id = $2', [personId, userId])
      res.json({ deleted: rowCount ?? 0 })
    } catch (error) {
      fail(res, 'Failed to delete person', error)
    }
  },

  // Visages à passer en revue (page « Personnes ») : `?status=todo` (inconnus + propositions),
  // `unknown` (à identifier), `suggested` (à confirmer), ou ceux d'une personne (`?personId=`,
  // reconnus et confirmés).
  review: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = requireUser(req, res)
    if (userId === null) return
    const status = req.query.status
    const personId = Number(req.query.personId)
    const limit = Math.min(REVIEW_MAX, Math.max(1, Number(req.query.limit) || 60))
    const offset = Math.max(0, Number(req.query.offset) || 0)
    const params: unknown[] = [userId, limit, offset]
    let where: string
    // « À identifier » (page Personnes) : inconnus et propositions ensemble, dans un ordre qui ne bouge
    // pas (photos les plus récentes d'abord, visages de gauche à droite).
    let order = `(f.status = 'suggested') DESC, f.similarity DESC NULLS LAST, f.score * f.box_w DESC, f.id DESC`
    if (status === 'todo') {
      where = `f.status IN ('unknown', 'suggested')`
      order = 'f.photo_id DESC, f.box_x ASC, f.id ASC'
    } else if (Number.isInteger(personId) && personId > 0) {
      params.push(personId)
      where = `f.person_id = $4 AND f.status IN ('suggested', 'auto', 'confirmed')`
    } else if (status === 'unknown' || status === 'suggested') {
      params.push(status)
      where = 'f.status = $4'
    } else {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    try {
      const { rows } = await pool.query<IFaceRow & { total: string }>(
        `SELECT ${FACE_COLUMNS}, fp.name AS person_name, COUNT(*) OVER () AS total
           FROM photo_faces f
           JOIN photos p ON p.id = f.photo_id AND p.user_id = f.user_id
           LEFT JOIN face_people fp ON fp.id = f.person_id
          WHERE f.user_id = $1 AND ${where}
          ORDER BY ${order}
          LIMIT $2 OFFSET $3`,
        params
      )
      res.json({ total: Number(rows[0]?.total ?? 0), faces: rows.map(toFace) })
    } catch (error) {
      fail(res, 'Failed to load faces', error)
    }
  }
}
