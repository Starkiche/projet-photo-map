import type { Request, Response } from 'express'
import db from '../db.js'

interface IPaysStats {
  population?: string
  superficie?: string
  langue?: string
  systemePolitique?: string
  temperatureEteMax?: number
  temperatureEteMin?: number
  temperatureHiverMax?: number
  temperatureHiverMin?: number
  salaireMedian?: string
  smic?: string
  securiteSociale?: string
  retraite?: string
  droitsHumains?: string
  droitsDeLaPresse?: string
}

interface IPays {
  id: number
  nom: string
  latitude: number
  longitude: number
  stats: IPaysStats
  histoire?: string
  culture?: string
  interetsAVisiter?: string
}

interface PaysRow {
  id: number
  nom: string
  latitude: number
  longitude: number
  stats: string
  histoire: string | null
  culture: string | null
  interetsAVisiter: string | null
}

function rowToPays(row: PaysRow): IPays {
  return {
    id: row.id,
    nom: row.nom,
    latitude: row.latitude,
    longitude: row.longitude,
    stats: JSON.parse(row.stats),
    histoire: row.histoire ?? undefined,
    culture: row.culture ?? undefined,
    interetsAVisiter: row.interetsAVisiter ?? undefined
  }
}

export const paysRoutes = {
  getAll: (_req: Request, res: Response): void => {
    const rows = db.prepare('SELECT * FROM pays').all() as PaysRow[]
    res.json(rows.map(rowToPays))
  },

  getByNom: (req: Request, res: Response): void => {
    const { nom } = req.params
    const row = db.prepare('SELECT * FROM pays WHERE nom = ?').get(nom) as PaysRow | undefined
    if (!row) {
      res.status(404).json({ error: 'Pays not found' })
      return
    }
    res.json(rowToPays(row))
  },

  create: (req: Request, res: Response): void => {
    const body = req.body as Omit<IPays, 'id'>

    const existing = db.prepare('SELECT id FROM pays WHERE nom = ?').get(body.nom)
    if (existing) {
      res.status(409).json({ error: `Un pays "${body.nom}" existe déjà` })
      return
    }

    const maxIdRow = db.prepare('SELECT MAX(id) as maxId FROM pays').get() as { maxId: number | null }
    const newId = (maxIdRow.maxId ?? 0) + 1

    db.prepare(`
      INSERT INTO pays (id, nom, latitude, longitude, stats, histoire, culture, interetsAVisiter)
      VALUES (@id, @nom, @latitude, @longitude, @stats, @histoire, @culture, @interetsAVisiter)
    `).run({
      id: newId,
      nom: body.nom,
      latitude: body.latitude,
      longitude: body.longitude,
      stats: JSON.stringify(body.stats ?? {}),
      histoire: body.histoire ?? null,
      culture: body.culture ?? null,
      interetsAVisiter: body.interetsAVisiter ?? null
    })

    console.log(`[Pays] Created pays: ${body.nom} (id: ${newId})`)
    res.status(201).json({ id: newId, ...body })
  },

  update: (req: Request, res: Response): void => {
    const { id } = req.params
    const row = db.prepare('SELECT * FROM pays WHERE id = ?').get(parseInt(id)) as PaysRow | undefined
    if (!row) {
      res.status(404).json({ error: 'Pays not found' })
      return
    }

    const body = req.body as Partial<IPays>

    db.prepare(`
      UPDATE pays SET
        nom = @nom, latitude = @latitude, longitude = @longitude,
        stats = @stats, histoire = @histoire, culture = @culture, interetsAVisiter = @interetsAVisiter
      WHERE id = @id
    `).run({
      id: parseInt(id),
      nom: body.nom ?? row.nom,
      latitude: body.latitude ?? row.latitude,
      longitude: body.longitude ?? row.longitude,
      stats: JSON.stringify(body.stats ?? JSON.parse(row.stats)),
      histoire: body.histoire ?? row.histoire,
      culture: body.culture ?? row.culture,
      interetsAVisiter: body.interetsAVisiter ?? row.interetsAVisiter
    })

    console.log(`[Pays] Updated pays id: ${id}`)
    const updated = db.prepare('SELECT * FROM pays WHERE id = ?').get(parseInt(id)) as PaysRow
    res.json(rowToPays(updated))
  },

  delete: (req: Request, res: Response): void => {
    const { id } = req.params
    const row = db.prepare('SELECT id FROM pays WHERE id = ?').get(parseInt(id))
    if (!row) {
      res.status(404).json({ error: 'Pays not found' })
      return
    }
    db.prepare('DELETE FROM pays WHERE id = ?').run(parseInt(id))
    console.log(`[Pays] Deleted pays id: ${id}`)
    res.json({ success: true })
  }
}
