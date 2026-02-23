import type { Request, Response } from 'express'
import { generateToken } from '../middleware/auth'

// Mock users - à remplacer par une vraie BDD
const users = [
  { id: '1', username: 'admin', password: 'admin123' },
  { id: '2', username: 'user', password: 'user123' }
]

export const authRoutes = {
  login: (req: Request, res: Response): void => {
    const { username, password } = req.body

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password required' })
      return
    }

    const user = users.find((u) => u.username === username && u.password === password)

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
  },

  register: (req: Request, res: Response): void => {
    const { username, password } = req.body

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password required' })
      return
    }

    if (users.some((u) => u.username === username)) {
      res.status(400).json({ error: 'Username already exists' })
      return
    }

    const newUser = {
      id: String(users.length + 1),
      username,
      password
    }

    users.push(newUser)
    const token = generateToken(newUser.id)

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        username: newUser.username
      }
    })
  }
}
