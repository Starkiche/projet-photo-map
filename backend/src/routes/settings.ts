import type { Request, Response } from 'express'
import pool from '../db.js'

export const settingsRoutes = {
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

  // Validation des inscriptions par un admin (routes/auth.ts, register) : activée tant que rien n'est
  // enregistré. Désactivée, l'email de confirmation part dès la demande, sans notification.
  getRegistrationsApproval: async (_req: Request, res: Response) => {
    try {
      const { rows } = await pool.query<{ value: string }>(
        "SELECT value FROM settings WHERE key = 'registrations_require_approval'"
      )
      res.json({ required: rows[0]?.value !== 'false' })
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch registrations approval setting' })
    }
  },

  putRegistrationsApproval: async (req: Request, res: Response) => {
    const { required } = req.body
    try {
      await pool.query(
        "INSERT INTO settings (key, value) VALUES ('registrations_require_approval', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
        [required === false ? 'false' : 'true']
      )
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to save registrations approval setting' })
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
