import type { Response } from 'express'
import bcrypt from 'bcryptjs'
import pool from '../db.js'
import { generateToken } from '../middleware/auth.js'
import type { AuthRequest } from '../middleware/auth.js'

const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,30}$/
const MIN_PASSWORD_LENGTH = 8

interface UserRow {
  id: number
  username: string
  password_hash: string
  is_admin: boolean
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === '23505'
}

export const authRoutes = {
  login: async (req: AuthRequest, res: Response): Promise<void> => {
    const { username, password } = req.body

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password required' })
      return
    }

    try {
      const { rows } = await pool.query<UserRow>(
        'SELECT id, username, password_hash, is_admin FROM users WHERE username = $1',
        [username]
      )
      const user = rows[0]

      if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        res.status(401).json({ error: 'Invalid credentials', reason: 'invalid_credentials' })
        return
      }

      const token = generateToken(String(user.id), user.username, user.is_admin)
      res.json({
        token,
        user: { id: user.id, username: user.username, isAdmin: user.is_admin }
      })
    } catch (error) {
      res.status(500).json({ error: 'Login failed', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  register: async (req: AuthRequest, res: Response): Promise<void> => {
    const { inviteCode, username, password } = req.body

    if (!inviteCode || !username || !password) {
      res.status(400).json({ error: 'Invite code, username and password required', reason: 'missing_fields' })
      return
    }
    if (!USERNAME_PATTERN.test(username)) {
      res.status(400).json({ error: 'Username must be 3-30 characters (letters, numbers, - or _)', reason: 'invalid_username' })
      return
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`, reason: 'invalid_password' })
      return
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      const { rows: inviteRows } = await client.query<{ id: number; used_by: number | null; expires_at: string }>(
        'SELECT id, used_by, expires_at FROM invites WHERE code = $1 FOR UPDATE',
        [inviteCode]
      )
      const invite = inviteRows[0]

      if (!invite) {
        await client.query('ROLLBACK')
        res.status(400).json({ error: 'Invalid invite code', reason: 'invalid_invite' })
        return
      }
      if (invite.used_by !== null) {
        await client.query('ROLLBACK')
        res.status(400).json({ error: 'Invite code already used', reason: 'invite_used' })
        return
      }
      if (new Date(invite.expires_at) < new Date()) {
        await client.query('ROLLBACK')
        res.status(400).json({ error: 'Invite code expired', reason: 'invite_expired' })
        return
      }

      const passwordHash = await bcrypt.hash(password, 10)
      const { rows: userRows } = await client.query<UserRow>(
        'INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username, password_hash, is_admin',
        [username, passwordHash]
      )
      const user = userRows[0]!

      await client.query('UPDATE invites SET used_by = $1, used_at = NOW() WHERE id = $2', [user.id, invite.id])
      await client.query('COMMIT')

      const token = generateToken(String(user.id), user.username, user.is_admin)
      res.status(201).json({
        token,
        user: { id: user.id, username: user.username, isAdmin: user.is_admin }
      })
    } catch (error) {
      await client.query('ROLLBACK')
      res.status(isUniqueViolation(error) ? 409 : 500).json({
        error: isUniqueViolation(error) ? 'Username already taken' : 'Registration failed',
        reason: isUniqueViolation(error) ? 'username_taken' : undefined,
        details: error instanceof Error ? error.message : 'Unknown error'
      })
    } finally {
      client.release()
    }
  },

  me: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<{ id: number; username: string; is_admin: boolean }>(
        'SELECT id, username, is_admin FROM users WHERE id = $1',
        [req.userId]
      )
      const user = rows[0]

      if (!user) {
        res.status(404).json({ error: 'User not found' })
        return
      }

      res.json({ id: user.id, username: user.username, isAdmin: user.is_admin })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load user', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  changePassword: async (req: AuthRequest, res: Response): Promise<void> => {
    const { currentPassword, newPassword } = req.body

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: 'Current and new password required', reason: 'missing_fields' })
      return
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`, reason: 'invalid_password' })
      return
    }

    try {
      const { rows } = await pool.query<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [req.userId])
      const user = rows[0]
      if (!user || !(await bcrypt.compare(currentPassword, user.password_hash))) {
        res.status(401).json({ error: 'Current password is incorrect', reason: 'invalid_credentials' })
        return
      }

      const newHash = await bcrypt.hash(newPassword, 10)
      await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, req.userId])
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to change password', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
