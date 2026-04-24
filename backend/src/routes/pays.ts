import type { Request, Response } from 'express'
import pool from '../db.js'

interface IPaysStats {
  capitale?: string
  population?: string
  superficie?: string
  langue?: string
  systemePolitique?: string
  indiceDemocratique?: string
  salaireMedian?: string
  smic?: string
  securiteSociale?: string
  retraite?: string
  droitsHumains?: string
  droitsDeLaPresse?: string
  droitsFemmes?: string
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
  getAll: async (_req: Request, res: Response): Promise<void> => {
    const { rows } = await pool.query<PaysRow>('SELECT * FROM pays')
    res.json(rows.map(rowToPays))
  },

  getByNom: async (req: Request, res: Response): Promise<void> => {
    const { nom } = req.params
    const { rows } = await pool.query<PaysRow>('SELECT * FROM pays WHERE nom = $1', [nom])
    if (!rows[0]) {
      res.status(404).json({ error: 'Pays not found' })
      return
    }
    res.json(rowToPays(rows[0]))
  },

  create: async (req: Request, res: Response): Promise<void> => {
    const body = req.body as Omit<IPays, 'id'>

    const { rows: existing } = await pool.query('SELECT id FROM pays WHERE nom = $1', [body.nom])
    if (existing[0]) {
      res.status(409).json({ error: `Un pays "${body.nom}" existe déjà` })
      return
    }

    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO pays (nom, latitude, longitude, stats, histoire, culture, "interetsAVisiter")
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [body.nom, body.latitude, body.longitude, JSON.stringify(body.stats ?? {}),
       body.histoire ?? null, body.culture ?? null, body.interetsAVisiter ?? null]
    )

    console.log(`[Pays] Created pays: ${body.nom} (id: ${rows[0].id})`)
    res.status(201).json({ id: rows[0].id, ...body })
  },

  update: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query<PaysRow>('SELECT * FROM pays WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Pays not found' })
      return
    }
    const row = rows[0]
    const body = req.body as Partial<IPays>

    await pool.query(
      `UPDATE pays SET nom = $1, latitude = $2, longitude = $3, stats = $4,
       histoire = $5, culture = $6, "interetsAVisiter" = $7 WHERE id = $8`,
      [body.nom ?? row.nom, body.latitude ?? row.latitude, body.longitude ?? row.longitude,
       JSON.stringify(body.stats ?? JSON.parse(row.stats)),
       body.histoire ?? row.histoire, body.culture ?? row.culture,
       body.interetsAVisiter ?? row.interetsAVisiter, parseInt(id)]
    )

    console.log(`[Pays] Updated pays id: ${id}`)
    const { rows: updated } = await pool.query<PaysRow>('SELECT * FROM pays WHERE id = $1', [parseInt(id)])
    res.json(rowToPays(updated[0]))
  },

  delete: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query('SELECT id FROM pays WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Pays not found' })
      return
    }
    await pool.query('DELETE FROM pays WHERE id = $1', [parseInt(id)])
    console.log(`[Pays] Deleted pays id: ${id}`)
    res.json({ success: true })
  }
}
