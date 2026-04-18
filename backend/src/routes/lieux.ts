import type { Request, Response } from 'express'
import sharp from 'sharp'
import db from '../db.js'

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
    interetsAVisiter: row.interetsAVisiter ?? undefined
  }
}

const normalizeNom = (nom: string): string => {
  return nom
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export const lieuxRoutes = {
  getAll: (_req: Request, res: Response): void => {
    const rows = db.prepare('SELECT * FROM lieux').all() as LieuRow[]
    const linkedPhotos = db.prepare('SELECT linked_lieu_id, url FROM photos WHERE linked_lieu_id IS NOT NULL AND url != ""').all() as { linked_lieu_id: number; url: string }[]
    const photosByLieu = linkedPhotos.reduce<Record<number, string[]>>((acc, p) => {
      acc[p.linked_lieu_id] = [...(acc[p.linked_lieu_id] ?? []), p.url]
      return acc
    }, {})
    res.json(rows.map(row => {
      const lieu = rowToLieu(row)
      lieu.additionalPics = [...lieu.additionalPics, ...(photosByLieu[row.id] ?? [])]
      return lieu
    }))
  },

  getByNom: (req: Request, res: Response): void => {
    const { nom } = req.params
    const row = db.prepare('SELECT * FROM lieux WHERE nomNormalise = ?').get(normalizeNom(nom)) as LieuRow | undefined
    if (!row) {
      res.status(404).json({ error: 'Lieu not found' })
      return
    }
    const lieu = rowToLieu(row)
    const linked = db.prepare('SELECT url FROM photos WHERE linked_lieu_id = ? AND url != ""').all(row.id) as { url: string }[]
    lieu.additionalPics = [...lieu.additionalPics, ...linked.map(p => p.url)]
    res.json(lieu)
  },

  create: async (req: Request, res: Response): Promise<void> => {
    try {
      let body = req.body
      if (typeof body.stats === 'string') body.stats = JSON.parse(body.stats)
      if (typeof body.additionalPics === 'string') body.additionalPics = JSON.parse(body.additionalPics)

      const nomNormalise = normalizeNom(body.nom)
      const existing = db.prepare('SELECT id FROM lieux WHERE nomNormalise = ?').get(nomNormalise)
      if (existing) {
        res.status(409).json({ error: `Un lieu "${body.nom}" existe déjà` })
        return
      }

      const maxIdRow = db.prepare('SELECT MAX(id) as maxId FROM lieux').get() as { maxId: number | null }
      const newId = (maxIdRow.maxId ?? 0) + 1
      const newLieu: ILieu = { id: newId, ...body, nomNormalise, photo: '', additionalPics: [] }

      db.prepare(`
        INSERT INTO lieux
          (id, nom, nomNormalise, latitude, longitude, pays, stats,
           titreAffiche, photo, additionalPics, histoire, culture, interetsAVisiter)
        VALUES
          (@id, @nom, @nomNormalise, @latitude, @longitude, @pays, @stats,
           @titreAffiche, @photo, @additionalPics, @histoire, @culture, @interetsAVisiter)
      `).run({
        id: newLieu.id, nom: newLieu.nom, nomNormalise: newLieu.nomNormalise,
        latitude: newLieu.latitude, longitude: newLieu.longitude, pays: newLieu.pays ?? null,
        stats: JSON.stringify(newLieu.stats ?? {}), titreAffiche: newLieu.titreAffiche ?? null,
        photo: null, additionalPics: '[]',
        histoire: newLieu.histoire ?? null, culture: newLieu.culture ?? null, interetsAVisiter: newLieu.interetsAVisiter ?? null
      })

      const files = req.files as { mainPic?: Express.Multer.File[]; additionalPics?: Express.Multer.File[] } | undefined
      const githubFolder = `lieux/${newId}`

      if (files?.mainPic?.[0]) {
        newLieu.photo = await uploadFileToGitHub(files.mainPic[0].buffer, githubFolder)
      }
      for (const file of files?.additionalPics ?? []) {
        newLieu.additionalPics.push(await uploadFileToGitHub(file.buffer, githubFolder))
      }

      db.prepare('UPDATE lieux SET photo = @photo, additionalPics = @additionalPics WHERE id = @id').run({
        id: newId, photo: newLieu.photo ?? null, additionalPics: JSON.stringify(newLieu.additionalPics)
      })

      console.log(`[Lieux] Created lieu: ${newLieu.nom} (id: ${newId})`)
      res.status(201).json(newLieu)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.error(`[Lieux] ❌ Error creating lieu: ${msg}`)
      res.status(500).json({ error: `Failed to create lieu: ${msg}` })
    }
  },

  update: async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params
      const row = db.prepare('SELECT * FROM lieux WHERE id = ?').get(parseInt(id)) as LieuRow | undefined
      if (!row) {
        res.status(404).json({ error: 'Lieu not found' })
        return
      }

      let body = req.body
      if (typeof body.stats === 'string') body.stats = JSON.parse(body.stats)
      if (typeof body.keepAdditionalPics === 'string') body.keepAdditionalPics = JSON.parse(body.keepAdditionalPics)

      const existing = rowToLieu(row)
      const keepPhoto: string = body.keepPhoto ?? existing.photo ?? ''
      const keepAdditionalPics: string[] = body.keepAdditionalPics ?? existing.additionalPics ?? []

      // Supprimer de GitHub les photos retirées
      if (existing.photo && existing.photo !== keepPhoto) {
        await deleteFileFromGitHub(existing.photo).catch(() => {})
      }
      for (const url of existing.additionalPics ?? []) {
        if (!keepAdditionalPics.includes(url)) {
          await deleteFileFromGitHub(url).catch(() => {})
        }
      }

      // Uploader les nouvelles photos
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
        id: row.id,
        nomNormalise: normalizeNom(body.nom || row.nom),
        photo: finalPhoto,
        additionalPics: finalAdditionalPics
      }

      db.prepare(`
        UPDATE lieux SET
          nom = @nom, nomNormalise = @nomNormalise, latitude = @latitude, longitude = @longitude,
          pays = @pays, stats = @stats, titreAffiche = @titreAffiche,
          photo = @photo, additionalPics = @additionalPics,
          histoire = @histoire, culture = @culture, interetsAVisiter = @interetsAVisiter
        WHERE id = @id
      `).run({
        id: updated.id, nom: updated.nom, nomNormalise: updated.nomNormalise,
        latitude: updated.latitude, longitude: updated.longitude, pays: updated.pays ?? null,
        stats: JSON.stringify(updated.stats ?? {}), titreAffiche: updated.titreAffiche ?? null,
        photo: updated.photo ?? null, additionalPics: JSON.stringify(updated.additionalPics ?? []),
        histoire: updated.histoire ?? null, culture: updated.culture ?? null, interetsAVisiter: updated.interetsAVisiter ?? null
      })

      console.log(`[Lieux] Updated lieu id: ${id}`)
      res.json(updated)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.error(`[Lieux] ❌ Error updating lieu: ${msg}`)
      res.status(500).json({ error: `Failed to update lieu: ${msg}` })
    }
  },

  delete: (req: Request, res: Response): void => {
    const { id } = req.params
    const row = db.prepare('SELECT id FROM lieux WHERE id = ?').get(parseInt(id))
    if (!row) {
      res.status(404).json({ error: 'Lieu not found' })
      return
    }
    db.prepare('DELETE FROM lieux WHERE id = ?').run(parseInt(id))
    console.log(`[Lieux] Deleted lieu id: ${id}`)
    res.json({ success: true })
  }
}
