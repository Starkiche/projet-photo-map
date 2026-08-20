import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { randomUUID } from 'crypto'
import ExifParser from 'exif-parser'
import type { Response } from 'express'
import fs from 'fs'
import path from 'path'
import sharp from 'sharp'
import { fileURLToPath } from 'url'
import pool from '../db.js'
import { ITags } from '../interfaces/ITags.js'
import type { AuthRequest } from '../middleware/auth.js'
import { canMutate, canView, currentUserId, normalizeVisibility, resolveUserIdByUsername, visibilityScope } from '../lib/ownership.js'
import { sanitizeInterests } from '../lib/interests.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataRoot = path.resolve(process.cwd())

console.log('[Voyages] __dirname:', __dirname)
console.log('[Voyages] dataRoot:', dataRoot)

interface Voyage {
  id: number
  [key: string]: unknown
}

interface VoyageRow {
  id: number
  folder: string
  title: string
  resume: string | null
  country: string | null
  locations: string
  startDate: string | null
  endDate: string | null
  picture: string
  notes: string | null
  day_adresses: string | null
  spine_color: string | null
  spine_pattern: string | null
  tags: string
  user_id: number | null
  visibility: string
}

interface PhotoData {
  id: number
  dbId?: number
  title: string
  url: string
  thumb: string
  full: string
  type: 'image'
  latitude: number
  longitude: number
  size: number
  date: string
  time?: string
  publicId?: string
  isDisplayedOnHomePage: boolean
  isMain: boolean
  cameraModel: string
  largeurPX: number
  longueurPX: number
  sizeLevel?: number
  visibility?: string
}

interface PhotoRow {
  id: number
  voyage_folder: string
  photo_id: number
  title: string
  url: string
  thumb: string
  full: string
  type: string
  latitude: number
  longitude: number
  size: number
  date: string
  time: string | null
  publicId: string | null
  isDisplayedOnHomePage: boolean
  isMain: boolean
  cameraModel: string
  largeurPX: number
  longueurPX: number
  sizeLevel: number | null
  user_id: number | null
  visibility: string
}

const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
})

// Génère un identifiant d'album invisible pour l'utilisateur (autrefois le champ "folder" saisi
// à la main) : slug du titre + suffixe aléatoire court, avec retry borné en cas de collision.
// Sert à la fois de segment d'URL (/album/:folder), de clé de jointure avec `photos.voyage_folder`
// et de préfixe de stockage R2 (photos/voyages/{folder}/...).
function slugify(title: string): string {
  const slug = title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
  return slug || 'album'
}

async function generateAlbumFolder(title: string): Promise<string> {
  const base = slugify(title)
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = `${base}-${randomUUID().slice(0, 6)}`
    const { rows } = await pool.query('SELECT 1 FROM voyages WHERE folder = $1', [candidate])
    if (!rows[0]) return candidate
  }
  throw new Error('Failed to generate a unique album folder')
}

function rowToVoyage(row: VoyageRow): Voyage {
  return {
    id: row.id,
    folder: row.folder,
    title: row.title,
    ...(row.resume !== null && { resume: row.resume }),
    ...(row.country !== null && { country: row.country }),
    locations: JSON.parse(row.locations),
    ...(row.startDate !== null && { startDate: row.startDate }),
    ...(row.endDate !== null && { endDate: row.endDate }),
    picture: row.picture,
    ...(row.notes !== null && { notes: JSON.parse(row.notes) }),
    ...(row.day_adresses != null && { dayAdresses: JSON.parse(row.day_adresses) }),
    ...(row.spine_color !== null && { spineColor: row.spine_color }),
    ...(row.spine_pattern !== null && { spinePattern: row.spine_pattern }),
    tags: JSON.parse(row.tags),
    visibility: row.visibility
  }
}

function rowToPhotoData(row: PhotoRow): PhotoData {
  return {
    id: row.photo_id,
    dbId: row.id,
    title: row.title,
    url: row.url ?? '',
    thumb: row.thumb,
    full: row.full,
    type: 'image',
    latitude: row.latitude,
    longitude: row.longitude,
    size: row.size,
    date: row.date,
    time: row.time ?? undefined,
    publicId: row.publicId ?? undefined,
    isDisplayedOnHomePage: row.isDisplayedOnHomePage,
    isMain: row.isMain,
    cameraModel: row.cameraModel,
    largeurPX: row.largeurPX,
    longueurPX: row.longueurPX,
    sizeLevel: row.sizeLevel ?? undefined,
    visibility: row.visibility
  }
}

function decodeFilename(filename: string): string {
  return Buffer.from(filename, 'latin1').toString('utf8')
}

function extractDateTimeFromFilename(filename: string): { date: string; time: string } | null {
  const match = filename.match(/^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})/)
  if (!match) return null
  const [, year, month, day, hour, minute, second] = match
  return { date: `${day}/${month}/${year}`, time: `${hour}:${minute}:${second}` }
}

function extractExifData(buffer: Buffer): { latitude: number; longitude: number; width: number; height: number; model: string; date: string; time: string } {
  let latitude = 0, longitude = 0, width = 0, height = 0, model = '', date = '', time = ''
  try {
    const parser = ExifParser.create(buffer)
    const result = parser.parse()
    const tags: ITags = result.tags
    const isPortrait = tags.Orientation === 6 || tags.Orientation === 8
    width = (isPortrait ? tags.ExifImageHeight : tags.ExifImageWidth) || 0
    height = (isPortrait ? tags.ExifImageWidth : tags.ExifImageHeight) || 0
    model = tags.Model || 'Unknown'
    if (tags.GPSLatitude !== undefined && tags.GPSLongitude !== undefined) {
      latitude = tags.GPSLatitude
      longitude = tags.GPSLongitude
    }
    const exifTimestamp = tags.DateTimeOriginal || tags.CreateDate
    if (exifTimestamp) {
      const d = new Date(exifTimestamp * 1000)
      const dd = String(d.getDate()).padStart(2, '0')
      const mm = String(d.getMonth() + 1).padStart(2, '0')
      const yyyy = d.getFullYear()
      const hh = String(d.getHours()).padStart(2, '0')
      const min = String(d.getMinutes()).padStart(2, '0')
      const ss = String(d.getSeconds()).padStart(2, '0')
      date = `${dd}/${mm}/${yyyy}`
      time = `${hh}:${min}:${ss}`
    }
  } catch (error) {
    console.warn('[Voyages] Could not extract EXIF data:', error)
  }
  return { latitude, longitude, width, height, model, date, time }
}

async function resizeAndUploadToR2(buffer: Buffer, folder: string, filename: string): Promise<{ key: string; url: string }> {
  console.log(`[Voyages] 🗜️ Resize ${filename} (${(buffer.length / 1024 / 1024).toFixed(1)} MB)...`)
  const resized = await sharp(buffer)
    .rotate()
    .resize(1400, 1400, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer()
  console.log(`[Voyages] ✅ Resized: ${(resized.length / 1024 / 1024).toFixed(1)} MB`)

  const key = `photos/voyages/${folder}/${randomUUID()}.webp`
  await r2Client.send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME!,
    Key: key,
    Body: resized,
    ContentType: 'image/webp',
  }))

  const url = `${process.env.R2_PUBLIC_URL}/${key}`
  console.log(`[Voyages] ✅ Uploaded to R2: ${url}`)
  return { key, url }
}

async function deleteFromR2(key: string): Promise<void> {
  await r2Client.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key }))
}

async function insertPhotosToDb(
  photos: PhotoData[],
  voyageFolder: string,
  ownerId: number | null,
  visibility: string
): Promise<void> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    for (const p of photos) {
      await client.query(
        `INSERT INTO photos
          (voyage_folder, photo_id, title, url, thumb, "full", type, latitude, longitude,
           size, date, time, "publicId", "isDisplayedOnHomePage", "isMain",
           "cameraModel", "largeurPX", "longueurPX", "sizeLevel", user_id, visibility)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
         ON CONFLICT (voyage_folder, photo_id) DO UPDATE SET
           title = EXCLUDED.title, url = EXCLUDED.url, thumb = EXCLUDED.thumb,
           "full" = EXCLUDED."full", latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude,
           size = EXCLUDED.size, date = EXCLUDED.date, time = EXCLUDED.time,
           "publicId" = EXCLUDED."publicId", "isDisplayedOnHomePage" = EXCLUDED."isDisplayedOnHomePage",
           "isMain" = EXCLUDED."isMain", "cameraModel" = EXCLUDED."cameraModel",
           "largeurPX" = EXCLUDED."largeurPX", "longueurPX" = EXCLUDED."longueurPX",
           "sizeLevel" = EXCLUDED."sizeLevel"`,
        [voyageFolder, p.id, p.title, p.url ?? '', p.thumb, p.full, p.type,
         p.latitude, p.longitude, p.size, p.date, p.time ?? null, p.publicId ?? null,
         p.isDisplayedOnHomePage, p.isMain,
         p.cameraModel, p.largeurPX, p.longueurPX, p.sizeLevel ?? 1,
         ownerId, visibility]
      )
    }
    await client.query('COMMIT')
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  } finally {
    client.release()
  }
}

export const voyagesRoutes = {
  addPhotosToVoyage: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { voyageId } = req.params
      const files = req.files as Express.Multer.File[] | undefined
      if (!voyageId || !files || files.length === 0) {
        res.status(400).json({ error: 'Missing voyageId or files' })
        return
      }

      const { rows: voyageRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(voyageId)])
      if (!voyageRows[0]) {
        res.status(404).json({ error: 'Voyage not found' })
        return
      }
      if (!canMutate(voyageRows[0], req)) {
        res.status(403).json({ error: 'Not allowed to modify this voyage' })
        return
      }
      const folderName = voyageRows[0].folder

      const { rows: maxIdRows } = await pool.query<{ maxid: number | null }>(
        'SELECT MAX(photo_id) as maxid FROM photos WHERE voyage_folder = $1', [folderName]
      )
      let maxId = maxIdRows[0].maxid ?? 0

      const newPhotos: PhotoData[] = []
      for (const file of files) {
        const exifData = extractExifData(file.buffer)
        let photoKey = '', photoUrl = ''
        try {
          const uploadResult = await resizeAndUploadToR2(file.buffer, folderName, file.originalname)
          photoKey = uploadResult.key
          photoUrl = uploadResult.url
        } catch (uploadError) {
          console.error(`[Voyages] Error uploading ${file.originalname}:`, uploadError)
          continue
        }
        const filenameDateTime = extractDateTimeFromFilename(file.originalname)
        newPhotos.push({
          id: ++maxId,
          title: decodeFilename(file.originalname),
          url: photoUrl, thumb: '', full: '', publicId: photoKey, type: 'image',
          latitude: exifData.latitude, longitude: exifData.longitude,
          size: Math.round((file.size / 1024 / 1024) * 100) / 100,
          date: filenameDateTime?.date || exifData.date || new Date().toLocaleDateString('fr-FR'),
          time: filenameDateTime?.time || exifData.time || '',
          isDisplayedOnHomePage: false,
          cameraModel: exifData.model, largeurPX: exifData.width, longueurPX: exifData.height,
          isMain: false, sizeLevel: 3
        })
      }

      await insertPhotosToDb(newPhotos, folderName, voyageRows[0].user_id, voyageRows[0].visibility)

      if (!voyageRows[0].picture && newPhotos.length > 0) {
        await pool.query('UPDATE voyages SET picture = $1 WHERE id = $2', [newPhotos[0].url, parseInt(voyageId)])
      }

      const { rows: allPhotosRows } = await pool.query<PhotoRow>('SELECT * FROM photos WHERE voyage_folder = $1', [folderName])
      res.status(201).json({
        message: 'Photos added to voyage', voyageId,
        photosCount: files.length, totalPhotos: allPhotosRows.length, photos: newPhotos
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error adding photos to voyage: ${errorMessage}`)
      res.status(500).json({ error: `Failed to add photos: ${errorMessage}` })
    }
  },

  modifyPhotoMeta: async (req: AuthRequest, res: Response): Promise<void> => {
    const { folder, photoId } = req.params
    try {
      const { rows } = await pool.query<PhotoRow>(
        'SELECT * FROM photos WHERE voyage_folder = $1 AND photo_id = $2', [folder, parseInt(photoId)]
      )
      if (!rows[0]) {
        res.status(400).json({ error: `Photo not found: ${photoId}` })
        return
      }
      if (!canMutate(rows[0], req)) {
        res.status(403).json({ error: 'Not allowed to modify this photo' })
        return
      }

      const updatedFields = req.body
      const updatedPhoto: PhotoData = {
        ...rowToPhotoData(rows[0]),
        ...updatedFields,
        latitude: Number(updatedFields.latitude),
        longitude: Number(updatedFields.longitude)
      }

      if (updatedFields.isMain === true) {
        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          await client.query('UPDATE photos SET "isMain" = FALSE WHERE voyage_folder = $1', [folder])
          await client.query(
            `UPDATE photos SET
               title=$1, url=$2, thumb=$3, "full"=$4, latitude=$5, longitude=$6,
               size=$7, date=$8, time=$9, "publicId"=$10,
               "isDisplayedOnHomePage"=$11, "isMain"=TRUE,
               "cameraModel"=$12, "largeurPX"=$13, "longueurPX"=$14, "sizeLevel"=$15
             WHERE voyage_folder=$16 AND photo_id=$17`,
            [updatedPhoto.title, updatedPhoto.url, updatedPhoto.thumb, updatedPhoto.full,
             updatedPhoto.latitude, updatedPhoto.longitude, updatedPhoto.size, updatedPhoto.date,
             updatedPhoto.time ?? null, updatedPhoto.publicId ?? null,
             updatedPhoto.isDisplayedOnHomePage, updatedPhoto.cameraModel,
             updatedPhoto.largeurPX, updatedPhoto.longueurPX, updatedPhoto.sizeLevel ?? null,
             folder, rows[0].photo_id]
          )
          await client.query('COMMIT')
        } catch (e) {
          await client.query('ROLLBACK')
          throw e
        } finally {
          client.release()
        }
        await pool.query('UPDATE voyages SET picture = $1 WHERE folder = $2',
          [updatedPhoto.url || updatedPhoto.full, folder])
      } else {
        await pool.query(
          `UPDATE photos SET
             title=$1, url=$2, thumb=$3, "full"=$4, latitude=$5, longitude=$6,
             size=$7, date=$8, time=$9, "publicId"=$10,
             "isDisplayedOnHomePage"=$11, "isMain"=$12,
             "cameraModel"=$13, "largeurPX"=$14, "longueurPX"=$15, "sizeLevel"=$16
           WHERE voyage_folder=$17 AND photo_id=$18`,
          [updatedPhoto.title, updatedPhoto.url, updatedPhoto.thumb, updatedPhoto.full,
           updatedPhoto.latitude, updatedPhoto.longitude, updatedPhoto.size, updatedPhoto.date,
           updatedPhoto.time ?? null, updatedPhoto.publicId ?? null,
           updatedPhoto.isDisplayedOnHomePage, updatedPhoto.isMain,
           updatedPhoto.cameraModel, updatedPhoto.largeurPX, updatedPhoto.longueurPX,
           updatedPhoto.sizeLevel ?? null, folder, rows[0].photo_id]
        )
      }

      console.log(`[Voyages] ✅ Modified photo ${photoId} (${folder})`)
      res.json({ success: true, message: 'Photo metadata updated successfully', photoId })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error modifying photo: ${errorMessage}`)
      res.status(500).json({ error: `Failed to modify photo: ${errorMessage}` })
    }
  },

  deletePhotoFromVoyage: async (req: AuthRequest, res: Response): Promise<void> => {
    const { folder, photoId } = req.params
    try {
      const { rows } = await pool.query<PhotoRow>(
        'SELECT * FROM photos WHERE voyage_folder = $1 AND photo_id = $2', [folder, parseInt(photoId)]
      )
      if (!rows[0]) {
        res.status(400).json({ error: `Photo not found: ${photoId}` })
        return
      }
      if (!canMutate(rows[0], req)) {
        res.status(403).json({ error: 'Not allowed to delete this photo' })
        return
      }
      if (rows[0].publicId) {
        try {
          await deleteFromR2(rows[0].publicId)
          console.log(`[Voyages] ✅ Deleted photo from R2: ${rows[0].publicId}`)
        } catch (error) {
          console.error(`[Voyages] ⚠️ Error deleting photo from R2: ${rows[0].publicId}`, error)
        }
      }
      await pool.query('DELETE FROM photos WHERE voyage_folder = $1 AND photo_id = $2', [folder, parseInt(photoId)])
      console.log(`[Voyages] ✅ Deleted photo ${photoId} from DB (${folder})`)
      res.json({ success: true, message: 'Photo deleted successfully', photoId })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error deleting photo: ${errorMessage}`)
      res.status(500).json({ error: `Failed to delete photo: ${errorMessage}` })
    }
  },

  getAllVoyagesFromDataVoyages: async (req: AuthRequest, res: Response): Promise<void> => {
    const targetUsername = typeof req.query.username === 'string' ? req.query.username : undefined
    const targetUserId = targetUsername ? await resolveUserIdByUsername(targetUsername) : null
    if (targetUsername && targetUserId === null) {
      res.json([])
      return
    }
    const { where, params } = await visibilityScope(req, targetUserId)
    const { rows } = await pool.query<VoyageRow>(`SELECT * FROM voyages WHERE ${where}`, params)
    res.json(rows.map(rowToVoyage))
  },

  loadPhotosFromAllFolders: async (req: AuthRequest, res: Response): Promise<void> => {
    const targetUsername = typeof req.query.username === 'string' ? req.query.username : undefined
    const targetUserId = targetUsername ? await resolveUserIdByUsername(targetUsername) : null
    if (targetUsername && targetUserId === null) {
      res.json([])
      return
    }
    const { where, params } = await visibilityScope(req, targetUserId)
    const { rows } = await pool.query<PhotoRow>(`SELECT * FROM photos WHERE ${where}`, params)
    res.json(rows.map(rowToPhotoData))
  },

  getVoyageByIdFromDataVoyages: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    if (!rows[0] || !(await canView(rows[0], req))) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }
    res.json(rowToVoyage(rows[0]))
  },

  getVoyageByFolderFromDataVoyages: async (req: AuthRequest, res: Response): Promise<void> => {
    const { folder } = req.params
    const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE folder = $1', [folder])
    if (!rows[0] || !(await canView(rows[0], req))) {
      res.status(404).json({ error: `Voyage not found for folder: ${folder}` })
      return
    }
    console.log(`[Voyages] Retrieved voyage by folder: ${folder} (ID: ${rows[0].id})`)
    res.json(rowToVoyage(rows[0]))
  },

  modifyVoyageInDataVoyages: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }
    if (!canMutate(rows[0], req)) {
      res.status(403).json({ error: 'Not allowed to modify this voyage' })
      return
    }

    // `folder` est immuable après création : sert de clé de jointure avec `photos.voyage_folder`
    // et de préfixe de stockage R2, donc jamais accepté depuis le client, quoi qu'il envoie.
    const updated = { ...rowToVoyage(rows[0]), ...req.body, id: rows[0].id, folder: rows[0].folder }
    const visibility = normalizeVisibility(updated.visibility)
    const tags = sanitizeInterests(updated.tags)
    if (tags === null) {
      res.status(400).json({ error: 'Tags invalides' })
      return
    }
    if (!(updated.resume as string | undefined)?.trim()) {
      res.status(400).json({ error: 'Le résumé est requis' })
      return
    }

    await pool.query(
      `UPDATE voyages SET
         title=$1, resume=$2, country=$3,
         locations=$4, "startDate"=$5, "endDate"=$6,
         picture=$7, notes=$8,
         spine_color=$9, spine_pattern=$10, tags=$11, visibility=$12
       WHERE id=$13`,
      [updated.title,
       (updated.resume as string | undefined) ?? null,
       (updated.country as string | undefined) ?? null,
       JSON.stringify(updated.locations ?? []),
       (updated.startDate as string | undefined) ?? null,
       (updated.endDate as string | undefined) ?? null,
       updated.picture ?? '',
       updated.notes ? JSON.stringify(updated.notes) : null,
       (updated.spineColor as string | undefined) ?? null,
       (updated.spinePattern as string | undefined) ?? null,
       JSON.stringify(tags),
       visibility,
       updated.id]
    )
    await pool.query(`UPDATE photos SET visibility = $1 WHERE voyage_folder = $2`, [visibility, updated.folder])

    const { rows: updatedRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    res.json(rowToVoyage(updatedRows[0]))
  },

  deleteVoyage: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params
      const voyageId = parseInt(id)

      const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [voyageId])
      if (!rows[0]) {
        res.status(404).json({ error: 'Voyage not found' })
        return
      }
      if (!canMutate(rows[0], req)) {
        res.status(403).json({ error: 'Not allowed to delete this voyage' })
        return
      }
      const folder = rows[0].folder

      const { rows: photoRows } = await pool.query<{ publicId: string | null }>(
        'SELECT "publicId" FROM photos WHERE voyage_folder = $1', [folder]
      )
      for (const p of photoRows) {
        if (p.publicId) {
          try {
            await deleteFromR2(p.publicId)
            console.log(`[Voyages] ✅ Deleted photo from R2: ${p.publicId}`)
          } catch (error) {
            console.error(`[Voyages] ⚠️ Error deleting photo from R2: ${p.publicId}`, error)
          }
        }
      }

      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        await client.query('DELETE FROM photos WHERE voyage_folder = $1', [folder])
        await client.query('DELETE FROM voyages WHERE id = $1', [voyageId])
        await client.query('COMMIT')
      } catch (e) {
        await client.query('ROLLBACK')
        throw e
      } finally {
        client.release()
      }

      const voyageFolderPath = path.join(dataRoot, `data/voyages/${folder}`)
      if (fs.existsSync(voyageFolderPath)) {
        fs.rmSync(voyageFolderPath, { recursive: true, force: true })
        console.log(`[Voyages] ✅ Deleted local folder: ${voyageFolderPath}`)
      }

      res.json({ success: true, message: 'Voyage deleted successfully' })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      res.status(500).json({ error: errorMessage })
    }
  },

  uploadPhotosAndGenerateDataPhotosJson: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { folder } = req.body
      const files = req.files as Express.Multer.File[] | undefined

      console.log(`[Voyages] savePhotos called with folder: ${folder}, files count: ${files?.length || 0}`)

      if (!folder || !files || files.length === 0) {
        res.status(400).json({ error: 'Missing folder or files data' })
        return
      }

      const folderName = folder.split('/').pop() || folder

      const { rows: voyageRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE folder = $1', [folderName])
      if (!voyageRows[0]) {
        res.status(404).json({ error: 'Voyage not found' })
        return
      }
      if (!canMutate(voyageRows[0], req)) {
        res.status(403).json({ error: 'Not allowed to modify this voyage' })
        return
      }

      const { rows: maxIdRows } = await pool.query<{ maxid: number | null }>(
        'SELECT MAX(photo_id) as maxid FROM photos WHERE voyage_folder = $1', [folderName]
      )
      let startIndex = maxIdRows[0].maxid ?? 0

      const photos: PhotoData[] = []
      for (let index = 0; index < files.length; index++) {
        const file = files[index]
        if (!file) continue

        console.log(`[Voyages] Processing file ${index + 1}/${files.length}: ${file.originalname}`)
        const exifData = extractExifData(file.buffer)

        let photoKey = '', photoUrl = ''
        try {
          const uploadResult = await resizeAndUploadToR2(file.buffer, folderName, file.originalname)
          photoKey = uploadResult.key
          photoUrl = uploadResult.url
        } catch (uploadError) {
          console.error(`[Voyages] Error uploading ${file.originalname}:`, uploadError)
          continue
        }

        const filenameDateTime = extractDateTimeFromFilename(file.originalname)
        photos.push({
          id: ++startIndex,
          title: decodeFilename(file.originalname),
          url: photoUrl, thumb: '', full: '', publicId: photoKey, type: 'image',
          latitude: exifData.latitude, longitude: exifData.longitude,
          size: Math.round((file.size / 1024 / 1024) * 100) / 100,
          date: filenameDateTime?.date || exifData.date || new Date().toLocaleDateString('fr-FR'),
          time: filenameDateTime?.time || exifData.time || '',
          isDisplayedOnHomePage: false,
          cameraModel: exifData.model, largeurPX: exifData.width, longueurPX: exifData.height,
          isMain: index === 0, sizeLevel: 1
        })
      }

      await insertPhotosToDb(photos, folderName, voyageRows[0].user_id, voyageRows[0].visibility)
      console.log(`[Voyages] ✅ Saved ${photos.length} photos to DB (folder: ${folderName})`)
      res.status(201).json({ message: 'Photos processed and saved successfully', folder: folderName, photosCount: photos.length, photos })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error processing photos: ${errorMessage}`)
      res.status(500).json({ error: `Failed to process photos: ${errorMessage}` })
    }
  },

  deleteVoyageNotes: async (req: AuthRequest & { params: { id: string } }, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }
    if (!canMutate(rows[0], req)) {
      res.status(403).json({ error: 'Not allowed to modify this voyage' })
      return
    }
    await pool.query('UPDATE voyages SET notes = NULL WHERE id = $1', [parseInt(id)])
    const { rows: updatedRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    res.json(rowToVoyage(updatedRows[0]))
  },

  updateVoyageNotes: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { notes, dayAdresses } = req.body

    if (!Array.isArray(notes)) {
      res.status(400).json({ error: 'notes must be an array of strings' })
      return
    }

    const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }
    if (!canMutate(rows[0], req)) {
      res.status(403).json({ error: 'Not allowed to modify this voyage' })
      return
    }

    await pool.query(
      'UPDATE voyages SET notes = $1, day_adresses = $2 WHERE id = $3',
      [JSON.stringify(notes), dayAdresses ? JSON.stringify(dayAdresses) : null, parseInt(id)]
    )
    const { rows: updatedRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    res.json(rowToVoyage(updatedRows[0]))
  },

  createVoyage: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      let voyageData = req.body.voyageData
      if (typeof voyageData === 'string') voyageData = JSON.parse(voyageData)
      if (typeof voyageData?.locations === 'string') voyageData.locations = JSON.parse(voyageData.locations)
      if (typeof voyageData?.tags === 'string') voyageData.tags = JSON.parse(voyageData.tags)

      const files = req.files as Express.Multer.File[] | undefined

      if (!voyageData || !voyageData.title) {
        res.status(400).json({ error: 'Missing voyage data' })
        return
      }
      if (!(voyageData.resume as string | undefined)?.trim()) {
        res.status(400).json({ error: 'Le résumé est requis' })
        return
      }

      // Le "folder" (clé de jointure avec les photos, préfixe de stockage R2, segment d'URL de
      // l'album) n'est plus saisi par l'utilisateur : généré ici, jamais accepté depuis le client.
      const folderName = await generateAlbumFolder(voyageData.title)

      const ownerId = currentUserId(req)
      const visibility = normalizeVisibility(voyageData.visibility)
      const tags = sanitizeInterests(voyageData.tags ?? [])
      if (tags === null) {
        res.status(400).json({ error: 'Tags invalides' })
        return
      }

      const { rows: newRows } = await pool.query<{ id: number }>(
        `INSERT INTO voyages (folder, title, resume, country, locations, "startDate", "endDate", picture, notes, tags, user_id, visibility)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
        [folderName, voyageData.title,
         voyageData.resume, voyageData.country ?? null,
         JSON.stringify(voyageData.locations ?? []),
         voyageData.startDate ?? null, voyageData.endDate ?? null,
         '', null, JSON.stringify(tags), ownerId, visibility]
      )

      const newId = newRows[0].id
      console.log(`[Voyages] ✅ Created voyage: ${newId}`)

      if (!files || files.length === 0) {
        const { rows: newVoyageRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [newId])
        res.status(201).json({ message: 'Voyage created successfully without pictures', voyage: rowToVoyage(newVoyageRows[0]), photos: [] })
        return
      }

      const photos: PhotoData[] = []
      for (let index = 0; index < files.length; index++) {
        const file = files[index]
        if (!file) continue

        const exifData = extractExifData(file.buffer)
        let photoKey = '', photoUrl = ''
        try {
          const uploadResult = await resizeAndUploadToR2(file.buffer, folderName, file.originalname)
          photoKey = uploadResult.key
          photoUrl = uploadResult.url
        } catch (uploadError) {
          console.error(`[Voyages] 🔴 Error uploading ${file.originalname}:`, uploadError)
          continue
        }

        const filenameDateTime = extractDateTimeFromFilename(file.originalname)
        photos.push({
          id: index + 1,
          title: decodeFilename(file.originalname),
          url: photoUrl, thumb: '', full: '', publicId: photoKey, type: 'image',
          latitude: exifData.latitude, longitude: exifData.longitude,
          size: Math.round((file.size / 1024 / 1024) * 100) / 100,
          date: filenameDateTime?.date || exifData.date || new Date().toLocaleDateString('fr-FR'),
          time: filenameDateTime?.time || exifData.time || '',
          isDisplayedOnHomePage: false,
          cameraModel: exifData.model, largeurPX: exifData.width, longueurPX: exifData.height,
          isMain: index === 0, sizeLevel: 3
        })
      }

      await insertPhotosToDb(photos, folderName, ownerId, visibility)

      if (photos.length > 0) {
        await pool.query('UPDATE voyages SET picture = $1 WHERE id = $2', [photos[0].url, newId])
      }

      const { rows: newVoyageRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [newId])
      res.status(201).json({ message: 'Voyage created successfully with photos', voyage: rowToVoyage(newVoyageRows[0]), photos })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error creating voyage: ${errorMessage}`)
      res.status(500).json({ error: `Failed to create voyage: ${errorMessage}` })
    }
  }
}
