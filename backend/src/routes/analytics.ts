import type { Request, Response } from 'express'
import pool from '../db.js'

export const analyticsRoutes = {
  trackVisit: async (req: Request, res: Response) => {
    try {
      const path = typeof req.body?.path === 'string' ? req.body.path.slice(0, 255) : '/'
      await pool.query('INSERT INTO page_views (path) VALUES ($1)', [path])
      res.json({ ok: true })
    } catch {
      res.status(500).json({ error: 'Failed to track visit' })
    }
  }
}
