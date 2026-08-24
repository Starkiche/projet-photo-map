import type { Request, Response } from 'express'
import pool from '../db.js'
import { uploadTutorialImageToR2 } from '../lib/storage.js'

// Une clé de tutoriel par page — whitelist volontaire plutôt que d'accepter n'importe quelle
// valeur de :pageKey comme clé `settings`, pour ne pas laisser un appel direct à l'API écrire
// une ligne arbitraire dans une table par ailleurs utilisée pour des réglages sensibles
// (interrupteur d'inscriptions...). Étendre cette liste à chaque nouvelle page équipée d'un tuto.
const TUTORIAL_PAGE_KEYS = new Set(['home', 'albums', 'album', 'adresses', 'globe', 'explorer', 'mainPictures'])

// Le contenu mobile vit sous une clé `settings` distincte du contenu PC, pour la même page —
// seul "mobile" est un variant valide en plus de l'absence de variant (PC, comportement historique).
const isValidVariant = (variant: string | undefined) => variant === undefined || variant === 'mobile'
const buildTutorialSettingsKey = (pageKey: string, variant: string | undefined) =>
  variant === 'mobile' ? `tutorial_${pageKey}_mobile` : `tutorial_${pageKey}`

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
  },

  // Contenu du tutoriel d'une page (Markdown), lecture publique — affiché à tout utilisateur
  // consultant la page, pas seulement aux admins.
  getTutorial: async (req: Request, res: Response) => {
    const { pageKey, variant } = req.params
    if (!TUTORIAL_PAGE_KEYS.has(pageKey ?? '') || !isValidVariant(variant)) {
      res.status(404).json({ error: 'Unknown tutorial page' })
      return
    }
    try {
      const { rows } = await pool.query<{ value: string }>(
        'SELECT value FROM settings WHERE key = $1',
        [buildTutorialSettingsKey(pageKey!, variant)]
      )
      let content = rows[0]?.value ?? ''
      // Tant qu'aucun contenu mobile n'a été rédigé pour une page, on retombe sur le contenu PC
      // plutôt que d'afficher un tuto vide sur mobile. `?raw=1` (éditeur admin) désactive ce repli :
      // l'admin doit voir le contenu mobile brut (vide si absent), pas le contenu PC pré-rempli à
      // sa place — sinon un enregistrement depuis l'onglet "Mobile" dupliquerait le contenu PC.
      if (variant === 'mobile' && !content && req.query.raw !== '1') {
        const pcResult = await pool.query<{ value: string }>(
          'SELECT value FROM settings WHERE key = $1',
          [`tutorial_${pageKey}`]
        )
        content = pcResult.rows[0]?.value ?? ''
      }
      res.json({ content })
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch tutorial' })
    }
  },

  putTutorial: async (req: Request, res: Response) => {
    const { pageKey, variant } = req.params
    const { content } = req.body
    if (!TUTORIAL_PAGE_KEYS.has(pageKey ?? '') || !isValidVariant(variant)) {
      res.status(404).json({ error: 'Unknown tutorial page' })
      return
    }
    try {
      await pool.query(
        'INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
        [buildTutorialSettingsKey(pageKey!, variant), content ?? '']
      )
      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: 'Failed to save tutorial' })
    }
  },

  // Upload d'une capture d'écran à insérer dans le Markdown d'un tutoriel — retourne l'URL R2 à
  // coller dans le texte (`![description](url)`), l'admin reste libre de la placer où il veut.
  uploadTutorialImage: async (req: Request & { file?: Express.Multer.File }, res: Response) => {
    const { pageKey } = req.params
    if (!TUTORIAL_PAGE_KEYS.has(pageKey ?? '')) {
      res.status(404).json({ error: 'Unknown tutorial page' })
      return
    }
    if (!req.file) {
      res.status(400).json({ error: 'No file provided' })
      return
    }
    try {
      const url = await uploadTutorialImageToR2(req.file.buffer, pageKey!)
      res.json({ url })
    } catch (error) {
      res.status(500).json({ error: 'Failed to upload image', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
