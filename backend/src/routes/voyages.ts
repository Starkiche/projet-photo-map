import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { randomUUID } from 'crypto'
import ExifParser from 'exif-parser'
import type { Request, Response } from 'express'
import fs from 'fs'
import path from 'path'
import sharp from 'sharp'
import { fileURLToPath } from 'url'
import pool from '../db.js'
import { ITags } from '../interfaces/ITags.js'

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
  type: string
  title: string
  resume: string | null
  country: string | null
  locations: string
  startDate: string | null
  endDate: string | null
  participants: string
  picture: string
  notes: string | null
  day_adresses: string | null
  spine_color: string | null
  spine_pattern: string | null
}

interface PhotoData {
  id: number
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
}

const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
})

function rowToVoyage(row: VoyageRow): Voyage {
  return {
    id: row.id,
    folder: row.folder,
    type: row.type,
    title: row.title,
    ...(row.resume !== null && { resume: row.resume }),
    ...(row.country !== null && { country: row.country }),
    locations: JSON.parse(row.locations),
    ...(row.startDate !== null && { startDate: row.startDate }),
    ...(row.endDate !== null && { endDate: row.endDate }),
    participants: JSON.parse(row.participants),
    picture: row.picture,
    ...(row.notes !== null && { notes: JSON.parse(row.notes) }),
    ...(row.day_adresses != null && { dayAdresses: JSON.parse(row.day_adresses) }),
    ...(row.spine_color !== null && { spineColor: row.spine_color }),
    ...(row.spine_pattern !== null && { spinePattern: row.spine_pattern })
  }
}

function rowToPhotoData(row: PhotoRow): PhotoData {
  return {
    id: row.photo_id,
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
    sizeLevel: row.sizeLevel ?? undefined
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

async function insertPhotosToDb(photos: PhotoData[], voyageFolder: string): Promise<void> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    for (const p of photos) {
      await client.query(
        `INSERT INTO photos
          (voyage_folder, photo_id, title, url, thumb, "full", type, latitude, longitude,
           size, date, time, "publicId", "isDisplayedOnHomePage", "isMain",
           "cameraModel", "largeurPX", "longueurPX", "sizeLevel")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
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
         p.cameraModel, p.largeurPX, p.longueurPX, p.sizeLevel ?? 1]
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
  addPhotosToVoyage: async (req: Request, res: Response): Promise<void> => {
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

      await insertPhotosToDb(newPhotos, folderName)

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

  modifyPhotoMeta: async (req: Request, res: Response): Promise<void> => {
    const { folder, photoId } = req.params
    try {
      const { rows } = await pool.query<PhotoRow>(
        'SELECT * FROM photos WHERE voyage_folder = $1 AND photo_id = $2', [folder, parseInt(photoId)]
      )
      if (!rows[0]) {
        res.status(400).json({ error: `Photo not found: ${photoId}` })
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

  deletePhotoFromVoyage: async (req: Request, res: Response): Promise<void> => {
    const { folder, photoId } = req.params
    try {
      const { rows } = await pool.query<PhotoRow>(
        'SELECT * FROM photos WHERE voyage_folder = $1 AND photo_id = $2', [folder, parseInt(photoId)]
      )
      if (!rows[0]) {
        res.status(400).json({ error: `Photo not found: ${photoId}` })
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

  getAllVoyagesFromDataVoyages: async (_req: Request, res: Response): Promise<void> => {
    const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages')
    res.json(rows.map(rowToVoyage))
  },

  loadPhotosFromAllFolders: async (_req: Request, res: Response): Promise<void> => {
    const { rows } = await pool.query<PhotoRow>('SELECT * FROM photos')
    res.json(rows.map(rowToPhotoData))
  },

  getVoyageByIdFromDataVoyages: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }
    res.json(rowToVoyage(rows[0]))
  },

  getVoyageByFolderFromDataVoyages: async (req: Request, res: Response): Promise<void> => {
    const { folder } = req.params
    const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE folder = $1', [folder])
    if (!rows[0]) {
      res.status(404).json({ error: `Voyage not found for folder: ${folder}` })
      return
    }
    console.log(`[Voyages] Retrieved voyage by folder: ${folder} (ID: ${rows[0].id})`)
    res.json(rowToVoyage(rows[0]))
  },

  modifyVoyageInDataVoyages: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }

    const updated = { ...rowToVoyage(rows[0]), ...req.body, id: rows[0].id }

    await pool.query(
      `UPDATE voyages SET
         folder=$1, type=$2, title=$3, resume=$4, country=$5,
         locations=$6, "startDate"=$7, "endDate"=$8,
         participants=$9, picture=$10, notes=$11,
         spine_color=$12, spine_pattern=$13
       WHERE id=$14`,
      [updated.folder, updated.type, updated.title,
       (updated.resume as string | undefined) ?? null,
       (updated.country as string | undefined) ?? null,
       JSON.stringify(updated.locations ?? []),
       (updated.startDate as string | undefined) ?? null,
       (updated.endDate as string | undefined) ?? null,
       JSON.stringify(updated.participants ?? []),
       updated.picture ?? '',
       updated.notes ? JSON.stringify(updated.notes) : null,
       (updated.spineColor as string | undefined) ?? null,
       (updated.spinePattern as string | undefined) ?? null,
       updated.id]
    )

    const { rows: updatedRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    res.json(rowToVoyage(updatedRows[0]))
  },

  deleteVoyage: async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params
      const voyageId = parseInt(id)

      const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [voyageId])
      if (!rows[0]) {
        res.status(404).json({ error: 'Voyage not found' })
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

  uploadPhotosAndGenerateDataPhotosJson: async (req: Request, res: Response): Promise<void> => {
    try {
      const { folder } = req.body
      const files = req.files as Express.Multer.File[] | undefined

      console.log(`[Voyages] savePhotos called with folder: ${folder}, files count: ${files?.length || 0}`)

      if (!folder || !files || files.length === 0) {
        res.status(400).json({ error: 'Missing folder or files data' })
        return
      }

      const folderName = folder.split('/').pop() || folder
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

      await insertPhotosToDb(photos, folderName)
      console.log(`[Voyages] ✅ Saved ${photos.length} photos to DB (folder: ${folderName})`)
      res.status(201).json({ message: 'Photos processed and saved successfully', folder: folderName, photosCount: photos.length, photos })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error processing photos: ${errorMessage}`)
      res.status(500).json({ error: `Failed to process photos: ${errorMessage}` })
    }
  },

  deleteVoyageNotes: async (req: Request & { params: { id: string } }, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query('SELECT id FROM voyages WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }
    await pool.query('UPDATE voyages SET notes = NULL WHERE id = $1', [parseInt(id)])
    const { rows: updatedRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    res.json(rowToVoyage(updatedRows[0]))
  },

  updateVoyageNotes: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params
    const { notes, dayAdresses } = req.body

    if (!Array.isArray(notes)) {
      res.status(400).json({ error: 'notes must be an array of strings' })
      return
    }

    const { rows } = await pool.query('SELECT id FROM voyages WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }

    await pool.query(
      'UPDATE voyages SET notes = $1, day_adresses = $2 WHERE id = $3',
      [JSON.stringify(notes), dayAdresses ? JSON.stringify(dayAdresses) : null, parseInt(id)]
    )
    const { rows: updatedRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    res.json(rowToVoyage(updatedRows[0]))
  },

  createVoyage: async (req: Request, res: Response): Promise<void> => {
    try {
      let voyageData = req.body.voyageData
      if (typeof voyageData === 'string') voyageData = JSON.parse(voyageData)
      if (typeof voyageData?.locations === 'string') voyageData.locations = JSON.parse(voyageData.locations)
      if (typeof voyageData?.participants === 'string') voyageData.participants = JSON.parse(voyageData.participants)

      const files = req.files as Express.Multer.File[] | undefined

      if (!voyageData || !voyageData.folder) {
        res.status(400).json({ error: 'Missing voyage data' })
        return
      }

      const folderName = voyageData.folder.split('/').pop() || voyageData.folder

      const { rows: existing } = await pool.query('SELECT id FROM voyages WHERE folder = $1', [folderName])
      if (existing[0]) {
        res.status(409).json({ error: `Un voyage avec ce nom existe déjà (${folderName}). Veuillez choisir un autre nom.` })
        return
      }

      const { rows: newRows } = await pool.query<{ id: number }>(
        `INSERT INTO voyages (folder, type, title, resume, country, locations, "startDate", "endDate", participants, picture, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [folderName, voyageData.type ?? 'voyage', voyageData.title,
         voyageData.resume ?? null, voyageData.country ?? null,
         JSON.stringify(voyageData.locations ?? []),
         voyageData.startDate ?? null, voyageData.endDate ?? null,
         JSON.stringify(voyageData.participants ?? []),
         '', null]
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

      await insertPhotosToDb(photos, folderName)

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
