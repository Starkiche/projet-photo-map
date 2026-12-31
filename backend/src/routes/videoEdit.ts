// Retouche d'une vidéo d'album (éditeur du site : découpe, recadrage, réglages, filtres, son coupé),
// sur le modèle de la retouche des photos (routes/photoEdit.ts).
//
// La vidéo retouchée est calculée dans le navigateur (photoEditor/videoEditExport.ts) puis envoyée ici
// avec son image d'aperçu. Retouche non destructive :
// - à la première retouche, la vidéo en place devient l'« original » (colonne "originalPhoto" :
//   { key, url, width, height, duration }, supprimée avec la vidéo comme l'original d'une photo) ;
// - chaque retouche repart de cet original avec les réglages enregistrés ("editSettings") ;
// - « Rétablir l'original » remet cette vidéo en place (avec un aperçu recalculé par le navigateur).
import type { Response } from 'express'
import { randomUUID } from 'crypto'
import sharp from 'sharp'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { isOwner } from '../lib/ownership.js'
import { deleteR2Object, getR2Object, putR2Object } from '../lib/storage.js'
import { SHARP_INPUT } from '../lib/sharpInput.js'
import { checkEditStorageQuota } from '../lib/storageQuota.js'
import { scheduleStoredBytesRefresh } from '../lib/storageUsage.js'
import { scheduleAlbumThumbs } from '../lib/gridThumbs.js'
import { parseOriginal } from '../lib/photoOriginal.js'

interface VideoRow {
  id: number
  voyage_folder: string
  url: string
  publicId: string | null
  videoUrl: string | null
  videoKey: string | null
  largeurPX: number
  longueurPX: number
  duration: number | null
  user_id: number | null
  originalPhoto: string | null
  editSettings: string | null
  type: string
}

interface OriginalVideo {
  key: string
  url: string
  width: number
  height: number
  duration: number | null
}

const MAX_SETTINGS_LENGTH = 8000
const POSTER_SIDE = 1280

type MulterFiles = Record<string, Express.Multer.File[] | undefined>

// Vidéo de l'utilisateur courant (son auteur uniquement).
async function loadOwnVideo(req: AuthRequest, res: Response): Promise<VideoRow | null> {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid photo id' })
    return null
  }
  const { rows } = await pool.query<VideoRow>(
    `SELECT id, voyage_folder, url, "publicId", "videoUrl", "videoKey", "largeurPX", "longueurPX", duration, user_id,
            "originalPhoto", "editSettings", type
       FROM photos WHERE id = $1`,
    [id]
  )
  const row = rows[0]
  if (!row) {
    res.status(404).json({ error: 'Vidéo introuvable' })
    return null
  }
  if (!isOwner(row, req)) {
    res.status(403).json({ error: "Seul l'auteur de la vidéo peut la retoucher" })
    return null
  }
  if (row.type !== 'video' || !row.videoKey || !row.videoUrl) {
    res.status(400).json({ error: 'Cette vidéo ne peut pas être retouchée' })
    return null
  }
  return row
}

const originalOf = (row: VideoRow): OriginalVideo | null => {
  const parsed = parseOriginal(row.originalPhoto) as Partial<OriginalVideo> | null
  return parsed?.key && parsed.url
    ? { key: parsed.key, url: parsed.url, width: parsed.width ?? 0, height: parsed.height ?? 0, duration: parsed.duration ?? null }
    : null
}

// Même dossier R2 que la vidéo actuelle.
const keyDirectory = (row: VideoRow) => {
  const slash = row.videoKey!.lastIndexOf('/')
  return slash > 0 ? row.videoKey!.slice(0, slash) : `photos/voyages/${row.voyage_folder}`
}

const isMp4 = (file: Express.Multer.File | undefined) => !!file && file.buffer.subarray(4, 8).toString('latin1') === 'ftyp'

// Aperçu (JPEG du navigateur) stocké comme les autres images : WebP, 1280 px max.
async function storePoster(row: VideoRow, file: Express.Multer.File) {
  const data = await sharp(file.buffer, SHARP_INPUT).rotate().resize(POSTER_SIDE, POSTER_SIDE, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
  const key = `${keyDirectory(row)}/${randomUUID()}.webp`
  await putR2Object(key, data, 'image/webp')
  return { key, url: `${process.env.R2_PUBLIC_URL}/${key}` }
}

const parseSettings = (raw: unknown): string | null | undefined => {
  if (typeof raw !== 'string' || !raw) return null
  if (raw.length > MAX_SETTINGS_LENGTH) return undefined
  try {
    const parsed = JSON.parse(raw)
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? JSON.stringify(parsed) : undefined
  } catch {
    return undefined
  }
}

const num = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : null)

export const videoEditRoutes = {
  // Réglages enregistrés et dimensions / durée de la vidéo de départ (l'original si déjà retouchée).
  getEdit: async (req: AuthRequest, res: Response): Promise<void> => {
    const row = await loadOwnVideo(req, res)
    if (!row) return
    const original = originalOf(row)
    let settings: unknown = null
    try {
      settings = row.editSettings ? JSON.parse(row.editSettings) : null
    } catch {
      settings = null
    }
    res.json({
      isEdited: !!original,
      settings,
      source: original
        ? { width: original.width, height: original.height, duration: original.duration }
        : { width: row.largeurPX, height: row.longueurPX, duration: row.duration }
    })
  },

  // Vidéo de départ (l'original si déjà retouchée), relayée pour que le navigateur la lise.
  getSource: async (req: AuthRequest, res: Response): Promise<void> => {
    const row = await loadOwnVideo(req, res)
    if (!row) return
    try {
      const buffer = await getR2Object(originalOf(row)?.key ?? row.videoKey!)
      res.setHeader('Content-Type', 'video/mp4')
      res.send(buffer)
    } catch {
      res.status(502).json({ error: 'Impossible de charger la vidéo' })
    }
  },

  // Nouvelle version (vidéo + aperçu + réglages) ; l'original est gardé à la première retouche.
  saveEdit: async (req: AuthRequest, res: Response): Promise<void> => {
    const row = await loadOwnVideo(req, res)
    if (!row) return
    const files = (req as AuthRequest & { files?: MulterFiles }).files ?? {}
    const video = files.video?.[0]
    const poster = files.poster?.[0]
    const settings = parseSettings(req.body?.settings)
    if (!isMp4(video) || !poster || settings === undefined) {
      res.status(400).json({ error: 'Vidéo retouchée invalide' })
      return
    }
    const original = originalOf(row) ?? { key: row.videoKey!, url: row.videoUrl!, width: row.largeurPX, height: row.longueurPX, duration: row.duration }
    // Remplacés par cette retouche : version retouchée précédente (jamais l'original) et ancien aperçu.
    const quotaError = await checkEditStorageQuota(row.user_id, video!.buffer.length + poster.buffer.length, [row.videoKey !== original.key ? row.videoKey : null, row.publicId])
    if (quotaError) {
      res.status(400).json(quotaError)
      return
    }
    const videoKey = `${keyDirectory(row)}/${randomUUID()}.mp4`
    await putR2Object(videoKey, video!.buffer, 'video/mp4')
    const videoUrl = `${process.env.R2_PUBLIC_URL}/${videoKey}`
    const posterStored = await storePoster(row, poster)
    const width = Math.round(num(req.body?.width) ?? row.largeurPX)
    const height = Math.round(num(req.body?.height) ?? row.longueurPX)
    const duration = num(req.body?.duration) ?? row.duration
    // Garde contre deux enregistrements simultanés : seulement si la vidéo n'a pas changé entre-temps.
    const { rowCount } = await pool.query(
      `UPDATE photos SET "videoUrl" = $1, "videoKey" = $2, url = $3, "publicId" = $4, "largeurPX" = $5, "longueurPX" = $6,
              duration = $7, "originalPhoto" = $8, "editSettings" = $9
        WHERE id = $10 AND "videoKey" = $11`,
      [videoUrl, videoKey, posterStored.url, posterStored.key, width, height, duration, JSON.stringify(original), settings, row.id, row.videoKey]
    )
    if (!rowCount) {
      await deleteR2Object(videoKey).catch(() => {})
      await deleteR2Object(posterStored.key).catch(() => {})
      res.status(409).json({ error: 'La vidéo a été modifiée entre-temps, réessayez' })
      return
    }
    // Couverture de l'album : suit le nouvel aperçu.
    await pool.query('UPDATE voyages SET picture = $1 WHERE folder = $2 AND picture = $3', [posterStored.url, row.voyage_folder, row.url])
    // Version retouchée précédente (jamais l'original) et ancien aperçu : remplacés.
    if (row.videoKey !== original.key) await deleteR2Object(row.videoKey!).catch((e) => console.error('[VideoEdit] ⚠️ Suppression R2 impossible:', row.videoKey, e))
    if (row.publicId) await deleteR2Object(row.publicId).catch((e) => console.error('[VideoEdit] ⚠️ Suppression R2 impossible:', row.publicId, e))
    scheduleAlbumThumbs(row.voyage_folder)
    scheduleStoredBytesRefresh()
    res.json({ videoUrl, url: posterStored.url, publicId: posterStored.key, largeurPX: width, longueurPX: height, duration, isEdited: true })
  },

  // Rétablit l'original (avec l'aperçu recalculé par le navigateur) ; version retouchée supprimée.
  revertEdit: async (req: AuthRequest, res: Response): Promise<void> => {
    const row = await loadOwnVideo(req, res)
    if (!row) return
    const original = originalOf(row)
    const poster = ((req as AuthRequest & { files?: MulterFiles }).files ?? {}).poster?.[0]
    if (!original || !poster) {
      res.status(400).json({ error: "Cette vidéo n'a pas été retouchée" })
      return
    }
    const posterStored = await storePoster(row, poster)
    const { rowCount } = await pool.query(
      `UPDATE photos SET "videoUrl" = $1, "videoKey" = $2, url = $3, "publicId" = $4, "largeurPX" = $5, "longueurPX" = $6,
              duration = $7, "originalPhoto" = NULL, "editSettings" = NULL
        WHERE id = $8 AND "videoKey" = $9`,
      [original.url, original.key, posterStored.url, posterStored.key, original.width, original.height, original.duration, row.id, row.videoKey]
    )
    if (!rowCount) {
      await deleteR2Object(posterStored.key).catch(() => {})
      res.status(409).json({ error: 'La vidéo a été modifiée entre-temps, réessayez' })
      return
    }
    await pool.query('UPDATE voyages SET picture = $1 WHERE folder = $2 AND picture = $3', [posterStored.url, row.voyage_folder, row.url])
    if (row.videoKey !== original.key) await deleteR2Object(row.videoKey!).catch((e) => console.error('[VideoEdit] ⚠️ Suppression R2 impossible:', row.videoKey, e))
    if (row.publicId) await deleteR2Object(row.publicId).catch((e) => console.error('[VideoEdit] ⚠️ Suppression R2 impossible:', row.publicId, e))
    scheduleAlbumThumbs(row.voyage_folder)
    scheduleStoredBytesRefresh()
    res.json({
      videoUrl: original.url,
      url: posterStored.url,
      publicId: posterStored.key,
      largeurPX: original.width,
      longueurPX: original.height,
      duration: original.duration,
      isEdited: false
    })
  }
}
