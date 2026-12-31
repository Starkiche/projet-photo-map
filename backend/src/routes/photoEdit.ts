// Retouche d'une photo d'album (éditeur du site : recadrage, réglages, filtres).
//
// L'image retouchée est calculée dans le navigateur puis envoyée ici, qui la stocke comme les autres
// photos (1400px max, WebP). Retouche non destructive :
// - à la première retouche, le fichier en place devient l'« original » (colonne "originalPhoto" :
//   { key, url, width, height }) et n'est plus jamais modifié ;
// - chaque retouche repart de cet original avec les réglages enregistrés ("editSettings"), donc
//   aucune perte de qualité qui s'accumule, et la version retouchée précédente est supprimée ;
// - « Rétablir l'original » remet ce fichier en place et supprime la version retouchée.
// Photo dont le fichier d'origine est conservé (source_key, lib/photoSource.ts) : l'éditeur part de
// ce fichier (réduit à EDITOR_MAX_SIDE pour tenir dans le navigateur, y compris sur mobile), et le
// rendu pleine résolution est gardé à part (edited_key) : c'est lui qui est téléchargé. Le WebP
// d'affichage est recalculé depuis ce rendu. L'original n'est jamais modifié.
// Toujours adressée par photos.id (dbId) : le dossier déduit du publicId côté frontend peut être
// celui d'origine pour une photo déplacée vers un autre album.
import type { Response } from 'express'
import { randomUUID } from 'crypto'
import sharp from 'sharp'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { isOwner } from '../lib/ownership.js'
import { getPlanLimits } from '../lib/plans.js'
import { deleteR2Object, getR2Object, putR2Object } from '../lib/storage.js'
import { SHARP_INPUT } from '../lib/sharpInput.js'
import { uploadEditedSource } from '../lib/photoSource.js'
import { parseOriginal, type OriginalPhoto } from '../lib/photoOriginal.js'
import { checkEditStorageQuota } from '../lib/storageQuota.js'
import { scheduleStoredBytesRefresh } from '../lib/storageUsage.js'
import { scheduleAlbumThumbs } from '../lib/gridThumbs.js'

interface EditableRow {
  id: number
  voyage_folder: string
  url: string
  publicId: string | null
  largeurPX: number
  longueurPX: number
  user_id: number | null
  originalPhoto: string | null
  editSettings: string | null
  type: string
  source_key: string | null
  edited_key: string | null
}

// Grand côté maximal de l'image de départ de l'éditeur : limite courante des cartes graphiques
// mobiles (WebGL) et ~16 Mpx au plus, limite de taille d'image des navigateurs sur iPhone.
const EDITOR_MAX_SIDE = 4096

// Réglages de l'éditeur, stockés tels quels (le serveur ne les interprète pas) : simple garde-fou
// de taille et de forme.
const MAX_SETTINGS_LENGTH = 8000

// Photo modifiable par l'utilisateur courant (son propriétaire uniquement, comme ses infos).
async function loadOwnPhoto(req: AuthRequest, res: Response): Promise<EditableRow | null> {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid photo id' })
    return null
  }
  const { rows } = await pool.query<EditableRow>(
    `SELECT id, voyage_folder, url, "publicId", "largeurPX", "longueurPX", user_id, "originalPhoto", "editSettings", type,
            source_key, edited_key
       FROM photos WHERE id = $1`,
    [id]
  )
  const row = rows[0]
  if (!row) {
    res.status(404).json({ error: 'Photo not found' })
    return null
  }
  if (!isOwner(row, req)) {
    res.status(403).json({ error: 'Seul l\'auteur de la photo peut la retoucher' })
    return null
  }
  if (!row.publicId || !row.url || row.type === 'video') {
    res.status(400).json({ error: 'Cette photo ne peut pas être retouchée' })
    return null
  }
  return row
}

// Même dossier R2 que le fichier actuel (celui d'origine pour une photo déplacée).
const keyDirectory = (row: EditableRow) => {
  const slash = row.publicId!.lastIndexOf('/')
  return slash > 0 ? row.publicId!.slice(0, slash) : `photos/voyages/${row.voyage_folder}`
}

export const photoEditRoutes = {
  // Réglages enregistrés (pour rouvrir l'éditeur là où on l'avait laissé).
  getEdit: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const row = await loadOwnPhoto(req, res)
      if (!row) return
      const original = parseOriginal(row.originalPhoto)
      let settings: unknown = null
      try {
        settings = row.editSettings ? JSON.parse(row.editSettings) : null
      } catch {
        settings = null
      }
      res.json({
        isEdited: !!original,
        settings,
        source: original ? { width: original.width, height: original.height } : { width: row.largeurPX, height: row.longueurPX }
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load photo edit', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Image de départ de l'éditeur (l'original si la photo a déjà été retouchée), relayée par le
  // serveur : le stockage R2 n'envoie pas d'en-têtes CORS, or le navigateur doit pouvoir lire ses
  // pixels pour la retoucher.
  getSource: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const row = await loadOwnPhoto(req, res)
      if (!row) return
      // Fichier d'origine conservé : orientation appliquée, réduit pour l'éditeur, en JPEG. Format
      // que le serveur ne sait pas décoder (HEIC) : repli sur la version d'affichage, comme avant.
      if (row.source_key) {
        try {
          const jpeg = await sharp(await getR2Object(row.source_key), SHARP_INPUT)
            .rotate()
            .resize(EDITOR_MAX_SIDE, EDITOR_MAX_SIDE, { fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 92 })
            .toBuffer()
          res.setHeader('Content-Type', 'image/jpeg')
          res.setHeader('Cache-Control', 'private, no-store')
          res.send(jpeg)
          return
        } catch (error) {
          console.warn('[PhotoEdit] Original illisible, repli sur la version affichée:', row.source_key, error)
        }
      }
      const sourceUrl = parseOriginal(row.originalPhoto)?.url ?? row.url
      const upstream = await fetch(sourceUrl)
      if (!upstream.ok) {
        res.status(502).json({ error: 'Failed to fetch photo' })
        return
      }
      res.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'image/webp')
      res.setHeader('Cache-Control', 'private, no-store')
      res.send(Buffer.from(await upstream.arrayBuffer()))
    } catch (error) {
      res.status(500).json({ error: 'Failed to load photo', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Enregistre une retouche : fichier `image` (rendu final du navigateur) + `settings` (JSON).
  saveEdit: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const row = await loadOwnPhoto(req, res)
      if (!row) return
      const file = (req as AuthRequest & { file?: Express.Multer.File }).file
      if (!file || !file.mimetype.startsWith('image/')) {
        res.status(400).json({ error: 'Image manquante' })
        return
      }
      const rawSettings = typeof req.body?.settings === 'string' ? req.body.settings : ''
      if (rawSettings.length > MAX_SETTINGS_LENGTH) {
        res.status(400).json({ error: 'Réglages invalides' })
        return
      }
      let settings: string | null = null
      if (rawSettings) {
        try {
          const parsed = JSON.parse(rawSettings)
          if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('not an object')
          settings = JSON.stringify(parsed)
        } catch {
          res.status(400).json({ error: 'Réglages invalides' })
          return
        }
      }

      // Même qualité que l'envoi des photos, selon l'offre du propriétaire (lib/plans.ts).
      const maxSide = (await getPlanLimits(row.user_id)).photoMaxSide
      const { data, info } = await sharp(file.buffer, SHARP_INPUT)
        .rotate()
        .resize(maxSide, maxSide, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true })

      const previousOriginal = parseOriginal(row.originalPhoto)
      // Version retouchée précédente (jamais l'original) : remplacée, donc supprimée.
      const replacedKey = previousOriginal && row.publicId !== previousOriginal.key ? row.publicId : null
      const quotaError = await checkEditStorageQuota(row.user_id, data.length + (row.source_key ? file.buffer.length : 0), [replacedKey, row.edited_key])
      if (quotaError) {
        res.status(400).json(quotaError)
        return
      }

      const key = `${keyDirectory(row)}/${randomUUID()}.webp`
      const url = `${process.env.R2_PUBLIC_URL}/${key}`
      await putR2Object(key, data, 'image/webp')
      // Original conservé : le rendu pleine résolution est gardé (téléchargé à la place de l'original).
      const editedKey = row.source_key ? await uploadEditedSource(file.buffer, row.voyage_folder) : null

      const original: OriginalPhoto = previousOriginal ?? { key: row.publicId!, url: row.url, width: row.largeurPX, height: row.longueurPX }

      // Garde contre deux enregistrements simultanés : seulement si le fichier n'a pas changé entre-temps.
      const { rowCount } = await pool.query(
        `UPDATE photos SET url = $1, "publicId" = $2, "largeurPX" = $3, "longueurPX" = $4,
                "originalPhoto" = $5, "editSettings" = $6, edited_key = $9
          WHERE id = $7 AND "publicId" = $8`,
        [url, key, info.width, info.height, JSON.stringify(original), settings, row.id, row.publicId, editedKey]
      )
      if (!rowCount) {
        await deleteR2Object(key).catch(() => {})
        if (editedKey) await deleteR2Object(editedKey).catch(() => {})
        res.status(409).json({ error: 'La photo a été modifiée entre-temps, réessayez' })
        return
      }
      // Couverture de l'album : suit la nouvelle version.
      await pool.query('UPDATE voyages SET picture = $1 WHERE folder = $2 AND picture = $3', [url, row.voyage_folder, row.url])
      if (replacedKey) await deleteR2Object(replacedKey).catch((e) => console.error('[PhotoEdit] ⚠️ Suppression R2 impossible:', replacedKey, e))
      if (row.edited_key) await deleteR2Object(row.edited_key).catch((e) => console.error('[PhotoEdit] ⚠️ Suppression R2 impossible:', row.edited_key, e))
      scheduleStoredBytesRefresh()
      scheduleAlbumThumbs(row.voyage_folder)
      res.json({ url, publicId: key, largeurPX: info.width, longueurPX: info.height, isEdited: true })
    } catch (error) {
      console.error('[PhotoEdit] ❌ Error saving edit:', error)
      res.status(500).json({ error: 'Failed to save photo edit', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Rétablit l'original : remis en place, version retouchée supprimée, réglages oubliés.
  revertEdit: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const row = await loadOwnPhoto(req, res)
      if (!row) return
      const original = parseOriginal(row.originalPhoto)
      if (!original) {
        res.status(400).json({ error: 'Cette photo n\'a pas été retouchée' })
        return
      }
      const { rowCount } = await pool.query(
        `UPDATE photos SET url = $1, "publicId" = $2, "largeurPX" = $3, "longueurPX" = $4,
                "originalPhoto" = NULL, "editSettings" = NULL, edited_key = NULL
          WHERE id = $5 AND "publicId" = $6`,
        [original.url, original.key, original.width, original.height, row.id, row.publicId]
      )
      if (!rowCount) {
        res.status(409).json({ error: 'La photo a été modifiée entre-temps, réessayez' })
        return
      }
      await pool.query('UPDATE voyages SET picture = $1 WHERE folder = $2 AND picture = $3', [original.url, row.voyage_folder, row.url])
      if (row.publicId !== original.key) {
        await deleteR2Object(row.publicId!).catch((e) => console.error('[PhotoEdit] ⚠️ Suppression R2 impossible:', row.publicId, e))
      }
      if (row.edited_key) await deleteR2Object(row.edited_key).catch((e) => console.error('[PhotoEdit] ⚠️ Suppression R2 impossible:', row.edited_key, e))
      scheduleStoredBytesRefresh()
      scheduleAlbumThumbs(row.voyage_folder)
      res.json({ url: original.url, publicId: original.key, largeurPX: original.width, longueurPX: original.height, isEdited: false })
    } catch (error) {
      res.status(500).json({ error: 'Failed to revert photo edit', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
