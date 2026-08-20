import type { Response } from 'express'
import sharp from 'sharp'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { canMutate, canView, currentUserId, normalizeVisibility, resolveUserIdByUsername, visibilityScope } from '../lib/ownership.js'

async function uploadFileToGitHub(buffer: Buffer, folder: string): Promise<string> {
  const owner = process.env.GITHUB_OWNER || ''
  const repo = process.env.GITHUB_ASSETS_REPO || ''
  const token = process.env.GITHUB_TOKEN || ''

  const compressed = await sharp(buffer).rotate().jpeg({ quality: 80 }).toBuffer()
  const filePath = `${folder}/${Date.now()}.jpg`

  const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`, {
    method: 'PUT',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: `Add lieu photo ${filePath}`, content: compressed.toString('base64') })
  })

  if (!response.ok) throw new Error(`GitHub upload failed: ${response.statusText}`)
  return `https://cdn.jsdelivr.net/gh/${owner}/${repo}@main/${filePath}`
}

async function deleteFileFromGitHub(url: string): Promise<void> {
  const owner = process.env.GITHUB_OWNER || ''
  const repo = process.env.GITHUB_ASSETS_REPO || ''
  const token = process.env.GITHUB_TOKEN || ''

  const match = url.match(/cdn\.jsdelivr\.net\/gh\/[^/]+\/[^@]+@main\/(.+)/)
  if (!match) return
  const filePath = match[1]

  const getResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  if (!getResponse.ok) return
  const { sha } = await getResponse.json() as { sha: string }

  await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: `Delete lieu photo ${filePath}`, sha })
  })
}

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
    const { rows: linkedPhotos } = await pool.query<{ linked_lieu_id: number; url: string }>(
      `SELECT linked_lieu_id, url FROM photos WHERE linked_lieu_id IS NOT NULL AND url != ''`
    )
    const photosByLieu = linkedPhotos.reduce<Record<number, string[]>>((acc, p) => {
      acc[p.linked_lieu_id] = [...(acc[p.linked_lieu_id] ?? []), p.url]
      return acc
    }, {})
    res.json(rows.map(row => ({
      ...rowToLieu(row),
      linkedVoyagePhotos: photosByLieu[row.id] ?? [],
    })))
  },

  getByNom: async (req: AuthRequest, res: Response): Promise<void> => {
    const { nom } = req.params
    const { rows } = await pool.query<LieuRow>('SELECT * FROM lieux WHERE "nomNormalise" = $1', [normalizeNom(nom)])
    if (!rows[0] || !(await canView(rows[0], req))) {
      res.status(404).json({ error: 'Lieu not found' })
      return
    }
    const { rows: linked } = await pool.query<{ url: string }>(
      `SELECT url FROM photos WHERE linked_lieu_id = $1 AND url != ''`, [rows[0].id]
    )
    res.json({ ...rowToLieu(rows[0]), linkedVoyagePhotos: linked.map(p => p.url) })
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
      const githubFolder = `lieux/${newId}`

      if (files?.mainPic?.[0]) {
        newLieu.photo = await uploadFileToGitHub(files.mainPic[0].buffer, githubFolder)
      }
      for (const file of files?.additionalPics ?? []) {
        newLieu.additionalPics!.push(await uploadFileToGitHub(file.buffer, githubFolder))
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
        await deleteFileFromGitHub(existing.photo).catch(() => {})
      }
      for (const url of existing.additionalPics ?? []) {
        if (!keepAdditionalPics.includes(url)) {
          await deleteFileFromGitHub(url).catch(() => {})
        }
      }

      const files = req.files as { newMainPic?: Express.Multer.File[]; newAdditionalPics?: Express.Multer.File[] } | undefined
      const githubFolder = `lieux/${id}`

      let finalPhoto = keepPhoto
      if (files?.newMainPic?.[0]) {
        finalPhoto = await uploadFileToGitHub(files.newMainPic[0].buffer, githubFolder)
      }

      const finalAdditionalPics = [...keepAdditionalPics]
      for (const file of files?.newAdditionalPics ?? []) {
        finalAdditionalPics.push(await uploadFileToGitHub(file.buffer, githubFolder))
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
    await pool.query('DELETE FROM lieux WHERE id = $1', [parseInt(id)])
    console.log(`[Lieux] Deleted lieu id: ${id}`)
    res.json({ success: true })
  }
}
