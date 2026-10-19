// Albums partagés : membres, invitations et notes par auteur (cf. lib/sharedAlbums.ts).
import type { Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId, isFollowing } from '../lib/ownership.js'
import {
  canViewAlbum,
  deleteMemberContent,
  getMembership,
  MAX_ALBUM_MEMBERS,
  notify,
  refreshSharedFlag,
  type AlbumRow
} from '../lib/sharedAlbums.js'

const MAX_MEMBER_NOTE_LENGTH = 2000

interface VoyageAlbumRow extends AlbumRow {
  title: string
}

interface UserCard {
  username: string
  displayName?: string
  avatarUrl?: string
}

const toUserCard = (row: { username: string; display_name: string | null; avatar_url: string | null }): UserCard => ({
  username: row.username,
  ...(row.display_name && { displayName: row.display_name }),
  ...(row.avatar_url && { avatarUrl: row.avatar_url })
})

async function loadAlbum(id: unknown): Promise<VoyageAlbumRow | null> {
  const voyageId = Number(id)
  if (!Number.isInteger(voyageId)) return null
  const { rows } = await pool.query<VoyageAlbumRow>(
    'SELECT id, folder, title, user_id, visibility, is_shared FROM voyages WHERE id = $1',
    [voyageId]
  )
  return rows[0] ?? null
}

export const sharedAlbumsRoutes = {
  // Créateur + membres (avec avatar). Les invitations en attente ne sont listées que pour le
  // créateur ; `myStatus` indique au visiteur s'il est invité / membre.
  listMembers: async (req: AuthRequest, res: Response): Promise<void> => {
    const album = await loadAlbum(req.params.id)
    if (!album || !(await canViewAlbum(album, req))) {
      res.status(404).json({ error: 'Album introuvable' })
      return
    }
    const userId = currentUserId(req)
    const isAlbumOwner = userId !== null && album.user_id === userId
    try {
      const { rows: ownerRows } = await pool.query<{ username: string; display_name: string | null; avatar_url: string | null }>(
        'SELECT username, display_name, avatar_url FROM users WHERE id = $1',
        [album.user_id]
      )
      const { rows } = await pool.query<{
        user_id: number
        username: string
        display_name: string | null
        avatar_url: string | null
        status: 'pending' | 'accepted'
      }>(
        `SELECT m.user_id, u.username, u.display_name, u.avatar_url, m.status
           FROM voyage_members m JOIN users u ON u.id = m.user_id
          WHERE m.voyage_id = $1
          ORDER BY m.status = 'accepted' DESC, m.created_at ASC`,
        [album.id]
      )
      res.json({
        owner: ownerRows[0] ? toUserCard(ownerRows[0]) : null,
        members: rows
          .filter((r) => r.status === 'accepted' || isAlbumOwner)
          .map((r) => ({ ...toUserCard(r), status: r.status })),
        myStatus: isAlbumOwner ? 'owner' : ((await getMembership(album.id, userId)) ?? null),
        maxMembers: MAX_ALBUM_MEMBERS
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load members', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Inviter un utilisateur (créateur uniquement), parmi ses abonnés seulement. Album privé : à passer
  // en public / abonnés avant.
  invite: async (req: AuthRequest, res: Response): Promise<void> => {
    const album = await loadAlbum(req.params.id)
    const userId = currentUserId(req)
    if (!album || userId === null || album.user_id !== userId) {
      res.status(403).json({ error: 'Seul le créateur de l\'album peut inviter des membres' })
      return
    }
    if (album.visibility !== 'public' && album.visibility !== 'followers') {
      res.status(400).json({
        error: 'Un album partagé ne peut pas être privé : passez-le en public ou abonnés avant d\'inviter des membres',
        reason: 'private_album'
      })
      return
    }
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : ''
    try {
      const { rows: userRows } = await pool.query<{ id: number }>('SELECT id FROM users WHERE username = $1', [username])
      const invitee = userRows[0]
      if (!invitee) {
        res.status(404).json({ error: 'Utilisateur introuvable' })
        return
      }
      if (invitee.id === userId) {
        res.status(400).json({ error: 'Vous êtes déjà le créateur de cet album' })
        return
      }
      if (!(await isFollowing(invitee.id, userId))) {
        res.status(403).json({ error: 'Vous ne pouvez inviter que vos abonnés', reason: 'not_a_follower' })
        return
      }
      const { rows: countRows } = await pool.query<{ count: string }>(
        'SELECT COUNT(*) FROM voyage_members WHERE voyage_id = $1',
        [album.id]
      )
      if (Number(countRows[0]?.count ?? 0) >= MAX_ALBUM_MEMBERS) {
        res.status(400).json({ error: `${MAX_ALBUM_MEMBERS} membres maximum par album` })
        return
      }
      const { rowCount } = await pool.query(
        `INSERT INTO voyage_members (voyage_id, user_id, status, invited_by) VALUES ($1, $2, 'pending', $3)
         ON CONFLICT (voyage_id, user_id) DO NOTHING`,
        [album.id, invitee.id, userId]
      )
      if (!rowCount) {
        res.status(400).json({ error: 'Cet utilisateur est déjà membre ou invité' })
        return
      }
      await notify({ recipientId: invitee.id, actorId: userId, type: 'album_invite', targetType: 'voyage', targetId: album.id })
      res.status(201).json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to invite member', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Réponse de l'invité (accepter / refuser), depuis la notification ou depuis l'album : la
  // notification d'invitation devient « Vous avez rejoint / refusé… » (lue).
  respond: async (req: AuthRequest, res: Response): Promise<void> => {
    const album = await loadAlbum(req.params.id)
    const userId = currentUserId(req)
    if (!album || userId === null || (await getMembership(album.id, userId)) !== 'pending') {
      res.status(404).json({ error: 'Invitation introuvable' })
      return
    }
    const accept = req.body?.accept === true
    try {
      if (accept) {
        if (album.visibility !== 'public' && album.visibility !== 'followers') {
          res.status(400).json({ error: 'Cet album est privé : il ne peut pas être partagé' })
          return
        }
        await pool.query("UPDATE voyage_members SET status = 'accepted' WHERE voyage_id = $1 AND user_id = $2", [album.id, userId])
        // Premier membre : l'album devient partagé.
        await refreshSharedFlag(album.id)
        if (album.user_id !== null) {
          await notify({ recipientId: album.user_id, actorId: userId, type: 'album_invite_accepted', targetType: 'voyage', targetId: album.id })
        }
      } else {
        await pool.query('DELETE FROM voyage_members WHERE voyage_id = $1 AND user_id = $2', [album.id, userId])
        await refreshSharedFlag(album.id)
      }
      await pool.query(
        `UPDATE notifications SET type = $3, read_at = COALESCE(read_at, NOW())
          WHERE recipient_id = $1 AND type = 'album_invite' AND target_id = $2`,
        [userId, album.id, accept ? 'album_invite_joined' : 'album_invite_declined']
      )
      res.json({ success: true, status: accept ? 'accepted' : 'declined', folder: album.folder })
    } catch (error) {
      res.status(500).json({ error: 'Failed to respond', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Retirer un membre (créateur) ou quitter l'album (membre lui-même) : ses photos et ses notes de
  // cet album sont supprimées. Annule aussi une invitation en attente.
  removeMember: async (req: AuthRequest, res: Response): Promise<void> => {
    const album = await loadAlbum(req.params.id)
    const userId = currentUserId(req)
    if (!album || userId === null) {
      res.status(404).json({ error: 'Album introuvable' })
      return
    }
    try {
      const { rows: userRows } = await pool.query<{ id: number }>('SELECT id FROM users WHERE username = $1', [req.params.username])
      const member = userRows[0]
      const isAlbumOwner = album.user_id === userId
      if (!member || (!isAlbumOwner && member.id !== userId)) {
        res.status(403).json({ error: 'Action non autorisée' })
        return
      }
      const status = await getMembership(album.id, member.id)
      if (!status) {
        res.status(404).json({ error: 'Ce membre ne fait pas partie de l\'album' })
        return
      }
      await deleteMemberContent(album.id, album.folder, member.id)
      await pool.query('DELETE FROM voyage_members WHERE voyage_id = $1 AND user_id = $2', [album.id, member.id])
      await pool.query(
        "DELETE FROM notifications WHERE recipient_id = $1 AND type = 'album_invite' AND target_id = $2",
        [member.id, album.id]
      )
      await refreshSharedFlag(album.id)
      if (status === 'accepted') {
        if (member.id === userId && album.user_id !== null) {
          await notify({ recipientId: album.user_id, actorId: userId, type: 'album_member_left', targetType: 'voyage', targetId: album.id })
        } else if (member.id !== userId) {
          await notify({ recipientId: member.id, actorId: userId, type: 'album_member_removed', meta: { title: album.title } })
        }
      }
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to remove member', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Notes des membres (la note du créateur reste dans voyages.notes).
  listMemberNotes: async (req: AuthRequest, res: Response): Promise<void> => {
    const album = await loadAlbum(req.params.id)
    if (!album || !(await canViewAlbum(album, req))) {
      res.status(404).json({ error: 'Album introuvable' })
      return
    }
    const { rows } = await pool.query<{
      day_num: number
      text: string
      updated_at: string
      username: string
      display_name: string | null
      avatar_url: string | null
    }>(
      `SELECT n.day_num, n.text, n.updated_at, u.username, u.display_name, u.avatar_url
         FROM voyage_member_notes n JOIN users u ON u.id = n.user_id
        WHERE n.voyage_id = $1
        ORDER BY n.day_num ASC, n.created_at ASC`,
      [album.id]
    )
    res.json(rows.map((r) => ({ day: r.day_num, text: r.text, updatedAt: r.updated_at, author: toUserCard(r) })))
  },

  // Écrire / modifier sa note d'un jour (membre ayant accepté). Texte vide : note supprimée.
  saveMemberNote: async (req: AuthRequest, res: Response): Promise<void> => {
    const album = await loadAlbum(req.params.id)
    const userId = currentUserId(req)
    const day = Number(req.params.day)
    if (!album || userId === null || !Number.isInteger(day) || day < 1) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    if ((await getMembership(album.id, userId)) !== 'accepted') {
      res.status(403).json({ error: 'Réservé aux membres de l\'album' })
      return
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : ''
    if (text.length > MAX_MEMBER_NOTE_LENGTH) {
      res.status(400).json({ error: `${MAX_MEMBER_NOTE_LENGTH} caractères maximum` })
      return
    }
    if (!text) {
      await pool.query('DELETE FROM voyage_member_notes WHERE voyage_id = $1 AND day_num = $2 AND user_id = $3', [album.id, day, userId])
      res.json({ success: true, deleted: true })
      return
    }
    await pool.query(
      `INSERT INTO voyage_member_notes (voyage_id, day_num, user_id, text) VALUES ($1, $2, $3, $4)
       ON CONFLICT (voyage_id, day_num, user_id) DO UPDATE SET text = EXCLUDED.text, updated_at = NOW()`,
      [album.id, day, userId, text]
    )
    res.json({ success: true })
  },

  // Supprimer une note de membre : son auteur ou le créateur de l'album (modération).
  deleteMemberNote: async (req: AuthRequest, res: Response): Promise<void> => {
    const album = await loadAlbum(req.params.id)
    const userId = currentUserId(req)
    const day = Number(req.params.day)
    if (!album || userId === null || !Number.isInteger(day)) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    const { rows } = await pool.query<{ id: number }>('SELECT id FROM users WHERE username = $1', [req.params.username])
    const author = rows[0]
    if (!author || (author.id !== userId && album.user_id !== userId)) {
      res.status(403).json({ error: 'Action non autorisée' })
      return
    }
    await pool.query('DELETE FROM voyage_member_notes WHERE voyage_id = $1 AND day_num = $2 AND user_id = $3', [album.id, day, author.id])
    res.json({ success: true })
  }
}
