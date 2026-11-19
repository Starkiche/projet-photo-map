import type { Request, Response } from 'express'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId } from '../lib/ownership.js'
import { pushPublicKey, sendPushToUser } from '../lib/push.js'
import { PUSH_CATEGORIES, resolvePushPrefs } from '../lib/pushText.js'

// Notifications sur le téléphone (lib/push.ts) : appareils abonnés et réglages par catégorie
// (Paramètres › Notifications, SettingsNotifications.vue).

const isKey = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length < 512

export const pushRoutes = {
  // Clé publique (null : notifications non configurées sur ce serveur) et réglages de l'utilisateur.
  config: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<{ push_prefs: unknown }>('SELECT push_prefs FROM users WHERE id = $1', [currentUserId(req)])
      res.json({ publicKey: pushPublicKey(), prefs: resolvePushPrefs(rows[0]?.push_prefs) })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load push settings', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Abonnement de l'appareil (PushSubscription du navigateur). Un appareil déjà abonné par un autre
  // compte (changement de compte sur le même téléphone) passe au compte connecté.
  subscribe: async (req: AuthRequest, res: Response): Promise<void> => {
    const { endpoint, keys } = req.body ?? {}
    if (typeof endpoint !== 'string' || !endpoint.startsWith('https://') || endpoint.length > 2048 || !isKey(keys?.p256dh) || !isKey(keys?.auth)) {
      res.status(400).json({ error: 'Invalid subscription' })
      return
    }
    try {
      await pool.query(
        `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
           user_agent = EXCLUDED.user_agent`,
        [currentUserId(req), endpoint, keys.p256dh, keys.auth, String(req.headers['user-agent'] ?? '').slice(0, 300)]
      )
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to save subscription', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Désabonnement de l'appareil, sans connexion requise (appelé aussi à la déconnexion, quand la
  // session a pu expirer) : l'adresse d'abonnement, propre à l'appareil et impossible à deviner,
  // suffit à l'identifier.
  unsubscribe: async (req: Request, res: Response): Promise<void> => {
    const { endpoint } = req.body ?? {}
    if (typeof endpoint !== 'string') {
      res.status(400).json({ error: 'Invalid subscription' })
      return
    }
    try {
      await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [endpoint])
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete subscription', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Réglages par catégorie : seules les catégories envoyées changent.
  updatePrefs: async (req: AuthRequest, res: Response): Promise<void> => {
    const changes = req.body?.prefs
    if (!changes || typeof changes !== 'object') {
      res.status(400).json({ error: 'Invalid prefs' })
      return
    }
    try {
      const userId = currentUserId(req)
      const { rows } = await pool.query<{ push_prefs: unknown }>('SELECT push_prefs FROM users WHERE id = $1', [userId])
      const prefs = resolvePushPrefs(rows[0]?.push_prefs)
      for (const category of PUSH_CATEGORIES) {
        if (typeof changes[category] === 'boolean') prefs[category] = changes[category]
      }
      await pool.query('UPDATE users SET push_prefs = $2 WHERE id = $1', [userId, JSON.stringify(prefs)])
      res.json({ prefs })
    } catch (error) {
      res.status(500).json({ error: 'Failed to save push settings', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // « Envoyer une notification de test » : à tous les appareils de l'utilisateur.
  test: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const sent = await sendPushToUser(currentUserId(req)!, {
        title: 'PhotoMap',
        body: 'Les notifications fonctionnent sur cet appareil 🎉',
        url: '/parametres?section=notifications',
        tag: 'test'
      })
      res.json({ sent })
    } catch (error) {
      res.status(500).json({ error: 'Failed to send test notification', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
