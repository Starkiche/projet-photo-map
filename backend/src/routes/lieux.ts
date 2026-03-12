import type { Request, Response } from 'express'
import db from '../db.js'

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
    res.json(rows.map(rowToLieu))
  },

  getByNom: (req: Request, res: Response): void => {
    const { nom } = req.params
    const row = db.prepare('SELECT * FROM lieux WHERE nomNormalise = ?').get(normalizeNom(nom)) as LieuRow | undefined
    if (!row) {
      res.status(404).json({ error: 'Lieu not found' })
      return
    }
    res.json(rowToLieu(row))
  },

  create: (req: Request, res: Response): void => {
    const body = req.body as Omit<ILieu, 'id' | 'nomNormalise'>
    const nomNormalise = normalizeNom(body.nom)

    const existing = db.prepare('SELECT id FROM lieux WHERE nomNormalise = ?').get(nomNormalise)
    if (existing) {
      res.status(409).json({ error: `Un lieu "${body.nom}" existe déjà` })
      return
    }

    const maxIdRow = db.prepare('SELECT MAX(id) as maxId FROM lieux').get() as { maxId: number | null }
    const newId = (maxIdRow.maxId ?? 0) + 1

    const newLieu: ILieu = { id: newId, ...body, nomNormalise }

    db.prepare(`
      INSERT INTO lieux
        (id, nom, nomNormalise, latitude, longitude, pays, stats,
         titreAffiche, photo, additionalPics, histoire, culture, interetsAVisiter)
      VALUES
        (@id, @nom, @nomNormalise, @latitude, @longitude, @pays, @stats,
         @titreAffiche, @photo, @additionalPics, @histoire, @culture, @interetsAVisiter)
    `).run({
      id: newLieu.id,
      nom: newLieu.nom,
      nomNormalise: newLieu.nomNormalise,
      latitude: newLieu.latitude,
      longitude: newLieu.longitude,
      pays: newLieu.pays ?? null,
      stats: JSON.stringify(newLieu.stats ?? {}),
      titreAffiche: newLieu.titreAffiche ?? null,
      photo: newLieu.photo ?? null,
      additionalPics: JSON.stringify(newLieu.additionalPics ?? []),
      histoire: newLieu.histoire ?? null,
      culture: newLieu.culture ?? null,
      interetsAVisiter: newLieu.interetsAVisiter ?? null
    })
    console.log(`[Lieux] Created lieu: ${newLieu.nom} (id: ${newLieu.id})`)
    res.status(201).json(newLieu)
  },

  update: (req: Request, res: Response): void => {
    const { id } = req.params
    const row = db.prepare('SELECT * FROM lieux WHERE id = ?').get(parseInt(id)) as LieuRow | undefined
    if (!row) {
      res.status(404).json({ error: 'Lieu not found' })
      return
    }

    const updated: ILieu = {
      ...rowToLieu(row),
      ...req.body,
      id: row.id,
      nomNormalise: normalizeNom(req.body.nom || row.nom)
    }

    db.prepare(`
      UPDATE lieux SET
        nom = @nom, nomNormalise = @nomNormalise, latitude = @latitude, longitude = @longitude,
        pays = @pays, stats = @stats, titreAffiche = @titreAffiche,
        photo = @photo, additionalPics = @additionalPics,
        histoire = @histoire, culture = @culture, interetsAVisiter = @interetsAVisiter
      WHERE id = @id
    `).run({
      id: updated.id,
      nom: updated.nom,
      nomNormalise: updated.nomNormalise,
      latitude: updated.latitude,
      longitude: updated.longitude,
      pays: updated.pays ?? null,
      stats: JSON.stringify(updated.stats ?? {}),
      titreAffiche: updated.titreAffiche ?? null,
      photo: updated.photo ?? null,
      additionalPics: JSON.stringify(updated.additionalPics ?? []),
      histoire: updated.histoire ?? null,
      culture: updated.culture ?? null,
      interetsAVisiter: updated.interetsAVisiter ?? null
    })
    console.log(`[Lieux] Updated lieu id: ${id}`)
    res.json(updated)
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
