import type { Request, Response } from 'express'
import pool from '../db.js'

export const settingsRoutes = {
  getNotes: async (_req: Request, res: Response) => {
    try {
      const { rows } = await pool.query<{ value: string }>(
        "SELECT value FROM settings WHERE key = 'admin_notes'"
      )
      res.json({ notes: rows[0]?.value ?? '' })
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch notes' })
    }
  },

  putNotes: async (req: Request, res: Response) => {
    const { notes } = req.body
    try {
      await pool.query(
        "INSERT INTO settings (key, value) VALUES ('admin_notes', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
        [notes ?? '']
      )
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to save notes' })
    }
  },

  getRegistrationsEnabled: async (_req: Request, res: Response) => {
    try {
      const { rows } = await pool.query<{ value: string }>(
        "SELECT value FROM settings WHERE key = 'registrations_enabled'"
      )
      res.json({ enabled: rows[0]?.value !== 'false' })
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch registrations setting' })
    }
  },

  putRegistrationsEnabled: async (req: Request, res: Response) => {
    const { enabled } = req.body
    try {
      await pool.query(
        "INSERT INTO settings (key, value) VALUES ('registrations_enabled', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
        [enabled === false ? 'false' : 'true']
      )
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to save registrations setting' })
    }
  }
}
