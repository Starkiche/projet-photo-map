import type { Request, Response } from 'express'
import { generateToken } from '../middleware/auth.js'

export const authRoutes = {
  login: (req: Request, res: Response): void => {
    const { username, password } = req.body

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password required' })
      return
    }

    const adminUsername = process.env.ADMIN_USERNAME
    const adminPassword = process.env.ADMIN_PASSWORD
    if (!adminUsername || !adminPassword) {
      res.status(500).json({ error: 'Server configuration error' })
      return
    }

    const user =
      username === adminUsername && password === adminPassword
        ? { id: '1', username: adminUsername }
        : null

    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' })
      return
    }

    const token = generateToken(user.id)
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username
      }
    })
  }
}
