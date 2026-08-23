import type { Request, Response } from 'express'
import pool from '../db.js'

// Table de référence en lecture seule (liste des pays du monde) : pas de contenu éditable,
// utilisée uniquement pour l'autocomplete du champ "pays" des albums.
export const paysRoutes = {
  getAll: async (_req: Request, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<{ id: number; nom: string; code: string }>('SELECT id, nom, code FROM pays ORDER BY nom')
      res.json(rows)
    } catch (error) {
      res.status(500).json({ error: 'Failed to load pays', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
