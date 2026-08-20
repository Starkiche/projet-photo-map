import type { Request, Response } from 'express'
import crypto from 'crypto'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'

const INVITE_EXPIRATION_DAYS = 14

export const invitesRoutes = {
  create: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const code = crypto.randomBytes(6).toString('base64url')
      const expiresAt = new Date(Date.now() + INVITE_EXPIRATION_DAYS * 24 * 60 * 60 * 1000)

      await pool.query(
        'INSERT INTO invites (code, created_by, expires_at) VALUES ($1, $2, $3)',
        [code, req.userId, expiresAt]
      )

      res.status(201).json({ code, expiresAt })
    } catch (error) {
      res.status(500).json({ error: 'Failed to create invite', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  validate: async (req: Request, res: Response): Promise<void> => {
    const { code } = req.params

    try {
      const { rows } = await pool.query<{ used_by: number | null; expires_at: string }>(
        'SELECT used_by, expires_at FROM invites WHERE code = $1',
        [code]
      )
      const invite = rows[0]

      if (!invite) {
        res.status(404).json({ valid: false, error: 'Invite not found', reason: 'not_found' })
        return
      }
      if (invite.used_by !== null) {
        res.status(410).json({ valid: false, error: 'Invite already used', reason: 'invite_used' })
        return
      }
      if (new Date(invite.expires_at) < new Date()) {
        res.status(410).json({ valid: false, error: 'Invite expired', reason: 'invite_expired' })
        return
      }

      res.json({ valid: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to validate invite', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
