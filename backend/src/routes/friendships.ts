import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId, resolveUserIdByUsername, getFriendshipBetween, type FriendshipRow } from '../lib/ownership.js'

async function createMutualFollow(userIdA: number, userIdB: number): Promise<void> {
  await pool.query(
    `INSERT INTO follows (follower_id, followed_id) VALUES ($1, $2), ($2, $1) ON CONFLICT DO NOTHING`,
    [userIdA, userIdB]
  )
}

export const friendshipsRoutes = {
  // Envoie une demande d'ami. Si l'autre personne a déjà envoyé une demande, on l'accepte
  // directement (amitié mutuelle immédiate) plutôt que d'obliger à aller chercher sa demande.
  create: async (req: AuthRequest, res: Response): Promise<void> => {
    const requesterId = currentUserId(req)
    const { username } = req.body
    if (!username || typeof username !== 'string') {
      res.status(400).json({ error: 'Username required' })
      return
    }

    try {
      const addresseeId = await resolveUserIdByUsername(username)
      if (!addresseeId) {
        res.status(404).json({ error: 'User not found' })
        return
      }
      if (addresseeId === requesterId) {
        res.status(400).json({ error: 'Cannot send a friend request to yourself' })
        return
      }

      const existing = await getFriendshipBetween(requesterId!, addresseeId)

      if (existing?.status === 'accepted') {
        res.status(400).json({ error: 'Already friends' })
        return
      }

      if (existing?.status === 'pending' && existing.requester_id === requesterId) {
        res.status(400).json({ error: 'Friend request already sent' })
        return
      }

      if (existing?.status === 'pending' && existing.addressee_id === requesterId) {
        // L'autre personne avait déjà envoyé une demande : on l'accepte directement.
        await pool.query(
          `UPDATE friendships SET status = 'accepted', responded_at = NOW() WHERE id = $1`,
          [existing.id]
        )
        await createMutualFollow(existing.requester_id, existing.addressee_id)
        res.status(200).json({ status: 'accepted' })
        return
      }

      if (existing?.status === 'declined') {
        await pool.query('DELETE FROM friendships WHERE id = $1', [existing.id])
      }

      await pool.query(
        `INSERT INTO friendships (requester_id, addressee_id, status) VALUES ($1, $2, 'pending')`,
        [requesterId, addresseeId]
      )
      res.status(201).json({ status: 'pending_sent' })
    } catch (error) {
      res.status(500).json({ error: 'Failed to send friend request', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Accepte ou refuse une demande reçue.
  respond: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    const { id } = req.params
    const { status } = req.body

    if (status !== 'accepted' && status !== 'declined') {
      res.status(400).json({ error: "status must be 'accepted' or 'declined'" })
      return
    }

    try {
      const { rows } = await pool.query<FriendshipRow>('SELECT * FROM friendships WHERE id = $1', [parseInt(id)])
      const friendship = rows[0]
      if (!friendship) {
        res.status(404).json({ error: 'Friend request not found' })
        return
      }
      if (friendship.addressee_id !== userId) {
        res.status(403).json({ error: 'Only the recipient can respond to this request' })
        return
      }
      if (friendship.status !== 'pending') {
        res.status(400).json({ error: 'This request has already been answered' })
        return
      }

      await pool.query(
        'UPDATE friendships SET status = $1, responded_at = NOW() WHERE id = $2',
        [status, friendship.id]
      )

      if (status === 'accepted') {
        await createMutualFollow(friendship.requester_id, friendship.addressee_id)
      }

      res.json({ status })
    } catch (error) {
      res.status(500).json({ error: 'Failed to respond to friend request', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Annule une demande envoyée, ou met fin à une amitié existante.
  remove: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    const { id } = req.params

    try {
      const { rows } = await pool.query<FriendshipRow>('SELECT * FROM friendships WHERE id = $1', [parseInt(id)])
      const friendship = rows[0]
      if (!friendship) {
        res.status(404).json({ error: 'Friendship not found' })
        return
      }
      if (friendship.requester_id !== userId && friendship.addressee_id !== userId) {
        res.status(403).json({ error: 'Not allowed to remove this friendship' })
        return
      }

      await pool.query('DELETE FROM friendships WHERE id = $1', [friendship.id])
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to remove friendship', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Liste les relations de l'utilisateur courant, filtrable par statut / direction.
  list: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    const status = typeof req.query.status === 'string' ? req.query.status : undefined
    const direction = typeof req.query.direction === 'string' ? req.query.direction : undefined

    try {
      const conditions: string[] = []
      const params: unknown[] = [userId]

      if (direction === 'sent') conditions.push('requester_id = $1')
      else if (direction === 'received') conditions.push('addressee_id = $1')
      else conditions.push('(requester_id = $1 OR addressee_id = $1)')

      if (status) {
        params.push(status)
        conditions.push(`status = $${params.length}`)
      }

      const { rows } = await pool.query<FriendshipRow & { requester_username: string; requester_display_name: string | null; addressee_username: string; addressee_display_name: string | null }>(
        `SELECT f.id, f.requester_id, f.addressee_id, f.status,
                ru.username AS requester_username, ru.display_name AS requester_display_name,
                au.username AS addressee_username, au.display_name AS addressee_display_name
         FROM friendships f
         JOIN users ru ON ru.id = f.requester_id
         JOIN users au ON au.id = f.addressee_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY f.created_at DESC`,
        params
      )

      res.json(rows.map(r => {
        const isRequester = r.requester_id === userId
        return {
          id: r.id,
          status: r.status,
          direction: isRequester ? 'sent' : 'received',
          username: isRequester ? r.addressee_username : r.requester_username,
          displayName: (isRequester ? r.addressee_display_name : r.requester_display_name) ?? undefined
        }
      }))
    } catch (error) {
      res.status(500).json({ error: 'Failed to load friendships', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
