import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { canMutate, canView, currentUserId, normalizeVisibility, resolveUserIdByUsername, visibilityScope } from '../lib/ownership.js'
import { deleteR2Folder, deleteR2ObjectByUrl, uploadEntityPhotoToR2 } from '../lib/storage.js'

interface ILieuStats {
  population?: string
  superficie?: string
  ageMedian?: string
  plusHautSommet?: string
  climat?: string
  temperatureEteMax?: number
  temperatureEteMin?: number
  temperatureHiverMax?: number
  temperatureHiverMin?: number
  langue?: string
  religions?: { nom: string; pourcentage: number }[]
  systemePolitique?: string
}

interface ILieu {
  id: number
  nom: string
  nomNormalise: string
  latitude: number
  longitude: number
  pays?: string
  stats: ILieuStats
  titreAffiche?: string
  photo?: string
  additionalPics?: string[]
  histoire?: string
  culture?: string
  interetsAVisiter?: string
  visibility?: string
}

interface LieuRow {
  id: number
  nom: string
  nomNormalise: string
  latitude: number
  longitude: number
  pays: string | null
  stats: string
  titreAffiche: string | null
  photo: string | null
  additionalPics: string
  histoire: string | null
  culture: string | null
  interetsAVisiter: string | null
  user_id: number | null
  visibility: string
}

function rowToLieu(row: LieuRow): ILieu {
  return {
    id: row.id,
    nom: row.nom,
    nomNormalise: row.nomNormalise,
    latitude: row.latitude,
    longitude: row.longitude,
    pays: row.pays ?? undefined,
    stats: JSON.parse(row.stats),
    titreAffiche: row.titreAffiche ?? undefined,
    photo: row.photo ?? undefined,
    additionalPics: JSON.parse(row.additionalPics ?? '[]'),
    histoire: row.histoire ?? undefined,
    culture: row.culture ?? undefined,
    interetsAVisiter: row.interetsAVisiter ?? undefined,
    visibility: row.visibility
  }
}

const normalizeNom = (nom: string): string =>
  nom.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export const lieuxRoutes = {
  getAll: async (req: AuthRequest, res: Response): Promise<void> => {
    const targetUsername = typeof req.query.username === 'string' ? req.query.username : undefined
    const targetUserId = targetUsername ? await resolveUserIdByUsername(targetUsername) : null
    if (targetUsername && targetUserId === null) {
      res.json([])
      return
    }
    const { where, params } = await visibilityScope(req, targetUserId)
    const { rows } = await pool.query<LieuRow>(`SELECT * FROM lieux WHERE ${where}`, params)
    res.json(rows.map(row => rowToLieu(row)))
  },

  getByNom: async (req: AuthRequest, res: Response): Promise<void> => {
    const { nom } = req.params
    const { rows } = await pool.query<LieuRow>('SELECT * FROM lieux WHERE "nomNormalise" = $1', [normalizeNom(nom)])
    if (!rows[0] || !(await canView(rows[0], req))) {
      res.status(404).json({ error: 'Lieu not found' })
      return
    }
    res.json(rowToLieu(rows[0]))
  },

  create: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const body = req.body
      if (typeof body.stats === 'string') body.stats = JSON.parse(body.stats)
      if (typeof body.additionalPics === 'string') body.additionalPics = JSON.parse(body.additionalPics)

      const nomNormalise = normalizeNom(body.nom)
      const { rows: existing } = await pool.query('SELECT id FROM lieux WHERE "nomNormalise" = $1', [nomNormalise])
      if (existing[0]) {
        res.status(409).json({ error: `Un lieu "${body.nom}" existe déjà` })
        return
      }

      const ownerId = currentUserId(req)
      const visibility = normalizeVisibility(body.visibility)

      const { rows } = await pool.query<{ id: number }>(
        `INSERT INTO lieux (nom, "nomNormalise", latitude, longitude, pays, stats, "titreAffiche", photo, "additionalPics", histoire, culture, "interetsAVisiter", user_id, visibility)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
        [body.nom, nomNormalise, body.latitude, body.longitude, body.pays ?? null,
         JSON.stringify(body.stats ?? {}), body.titreAffiche ?? null,
         null, '[]', body.histoire ?? null, body.culture ?? null, body.interetsAVisiter ?? null,
         ownerId, visibility]
      )

      const newId = rows[0].id
      const newLieu: ILieu = { id: newId, ...body, nomNormalise, photo: '', additionalPics: [], visibility }

      const files = req.files as { mainPic?: Express.Multer.File[]; additionalPics?: Express.Multer.File[] } | undefined
      const r2Folder = `lieux/${newId}`

      if (files?.mainPic?.[0]) {
        newLieu.photo = await uploadEntityPhotoToR2(files.mainPic[0].buffer, r2Folder)
      }
      for (const file of files?.additionalPics ?? []) {
        newLieu.additionalPics!.push(await uploadEntityPhotoToR2(file.buffer, r2Folder))
      }

      await pool.query('UPDATE lieux SET photo = $1, "additionalPics" = $2 WHERE id = $3',
        [newLieu.photo ?? null, JSON.stringify(newLieu.additionalPics), newId])

      console.log(`[Lieux] Created lieu: ${newLieu.nom} (id: ${newId})`)
      res.status(201).json(newLieu)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.error(`[Lieux] ❌ Error creating lieu: ${msg}`)
      res.status(500).json({ error: `Failed to create lieu: ${msg}` })
    }
  },

  update: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params
      const { rows } = await pool.query<LieuRow>('SELECT * FROM lieux WHERE id = $1', [parseInt(id)])
      if (!rows[0]) {
        res.status(404).json({ error: 'Lieu not found' })
        return
      }
      if (!canMutate(rows[0], req)) {
        res.status(403).json({ error: 'Not allowed to modify this lieu' })
        return
      }

      const body = req.body
      if (typeof body.stats === 'string') body.stats = JSON.parse(body.stats)
      if (typeof body.keepAdditionalPics === 'string') body.keepAdditionalPics = JSON.parse(body.keepAdditionalPics)

      const existing = rowToLieu(rows[0])
      const keepPhoto: string = body.keepPhoto ?? existing.photo ?? ''
      const keepAdditionalPics: string[] = body.keepAdditionalPics ?? existing.additionalPics ?? []

      if (existing.photo && existing.photo !== keepPhoto) {
        await deleteR2ObjectByUrl(existing.photo).catch(() => {})
      }
      for (const url of existing.additionalPics ?? []) {
        if (!keepAdditionalPics.includes(url)) {
          await deleteR2ObjectByUrl(url).catch(() => {})
        }
      }

      const files = req.files as { newMainPic?: Express.Multer.File[]; newAdditionalPics?: Express.Multer.File[] } | undefined
      const r2Folder = `lieux/${id}`

      let finalPhoto = keepPhoto
      if (files?.newMainPic?.[0]) {
        finalPhoto = await uploadEntityPhotoToR2(files.newMainPic[0].buffer, r2Folder)
      }

      const finalAdditionalPics = [...keepAdditionalPics]
      for (const file of files?.newAdditionalPics ?? []) {
        finalAdditionalPics.push(await uploadEntityPhotoToR2(file.buffer, r2Folder))
      }

      const updated: ILieu = {
        ...existing,
        ...body,
        id: rows[0].id,
        nomNormalise: normalizeNom(body.nom || rows[0].nom),
        photo: finalPhoto,
        additionalPics: finalAdditionalPics,
        visibility: normalizeVisibility(body.visibility)
      }

      await pool.query(
        `UPDATE lieux SET nom = $1, "nomNormalise" = $2, latitude = $3, longitude = $4,
         pays = $5, stats = $6, "titreAffiche" = $7, photo = $8, "additionalPics" = $9,
         histoire = $10, culture = $11, "interetsAVisiter" = $12, visibility = $13 WHERE id = $14`,
        [updated.nom, updated.nomNormalise, updated.latitude, updated.longitude,
         updated.pays ?? null, JSON.stringify(updated.stats ?? {}), updated.titreAffiche ?? null,
         updated.photo ?? null, JSON.stringify(updated.additionalPics ?? []),
         updated.histoire ?? null, updated.culture ?? null, updated.interetsAVisiter ?? null,
         updated.visibility,
         updated.id]
      )

      console.log(`[Lieux] Updated lieu id: ${id}`)
      res.json(updated)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.error(`[Lieux] ❌ Error updating lieu: ${msg}`)
      res.status(500).json({ error: `Failed to update lieu: ${msg}` })
    }
  },

  delete: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query<LieuRow>('SELECT * FROM lieux WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Lieu not found' })
      return
    }
    if (!canMutate(rows[0], req)) {
      res.status(403).json({ error: 'Not allowed to delete this lieu' })
      return
    }
    try {
      await deleteR2Folder(`lieux/${id}`)
    } catch (err) {
      console.warn(`[Lieux] ⚠️ Could not delete R2 folder for lieu ${id}:`, err)
    }
    await pool.query('DELETE FROM lieux WHERE id = $1', [parseInt(id)])
    console.log(`[Lieux] Deleted lieu id: ${id}`)
    res.json({ success: true })
  }
}
