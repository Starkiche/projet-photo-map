import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { randomUUID } from 'crypto'
import ExifParser from 'exif-parser'
import type { Request, Response } from 'express'
import fs from 'fs'
import path from 'path'
import sharp from 'sharp'
import { fileURLToPath } from 'url'
import db from '../db.js'
import { ITags } from '../interfaces/ITags'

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
  isDisplayedOnHomePage: number
  isMain: number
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
    isDisplayedOnHomePage: row.isDisplayedOnHomePage === 1,
    isMain: row.isMain === 1,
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
  if (!match) {
    return null
  }
  const [, year, month, day, hour, minute, second] = match
  return {
    date: `${day}/${month}/${year}`,
    time: `${hour}:${minute}:${second}`
  }
}

function extractExifData(buffer: Buffer): {
  latitude: number
  longitude: number
  width: number
  height: number
  model: string
  date: string
  time: string
} {
  let latitude = 0
  let longitude = 0
  let width = 0
  let height = 0
  let model = ''
  let date = ''
  let time = ''

  try {
    const parser = ExifParser.create(buffer)
    const result = parser.parse()
    const tags: ITags = result.tags

    const isPortrait = tags.Orientation === 6 || tags.Orientation === 8
    console.log('🚀 ~ extractExifData ~ tags.Orientation:', tags.Orientation)
    width = (isPortrait ? tags.ExifImageHeight : tags.ExifImageWidth) || 0
    console.log('🚀 ~ extractExifData ~  tags.ExifImageHeight:', tags.ExifImageHeight)
    height = (isPortrait ? tags.ExifImageWidth : tags.ExifImageHeight) || 0
    console.log('🚀 ~ extractExifData ~ tags.ExifImageWidth:', tags.ExifImageWidth)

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

async function resizeAndUploadToR2(
  buffer: Buffer,
  folder: string,
  filename: string
): Promise<{ key: string; url: string }> {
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
  await r2Client.send(new DeleteObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME!,
    Key: key,
  }))
}

function insertPhotosToDb(photos: PhotoData[], voyageFolder: string): void {
  const insertPhoto = db.prepare(`
    INSERT OR REPLACE INTO photos
      (voyage_folder, photo_id, title, url, thumb, full, type, latitude, longitude,
       size, date, time, publicId, isDisplayedOnHomePage, isMain,
       cameraModel, largeurPX, longueurPX, sizeLevel)
    VALUES
      (@voyage_folder, @photo_id, @title, @url, @thumb, @full, @type, @latitude, @longitude,
       @size, @date, @time, @publicId, @isDisplayedOnHomePage, @isMain,
       @cameraModel, @largeurPX, @longueurPX, @sizeLevel)
  `)
  db.transaction(() => {
    for (const p of photos) {
      insertPhoto.run({
        voyage_folder: voyageFolder,
        photo_id: p.id,
        title: p.title,
        url: p.url ?? '',
        thumb: p.thumb,
        full: p.full,
        type: p.type,
        latitude: p.latitude,
        longitude: p.longitude,
        size: p.size,
        date: p.date,
        time: p.time ?? null,
        publicId: p.publicId ?? null,
        isDisplayedOnHomePage: p.isDisplayedOnHomePage ? 1 : 0,
        isMain: p.isMain ? 1 : 0,
        cameraModel: p.cameraModel,
        largeurPX: p.largeurPX,
        longueurPX: p.longueurPX,
        sizeLevel: p.sizeLevel ?? 1
      })
    }
  })()
}

export const voyagesRoutes = {
  addPhotosToVoyage: async (req: Request, res: Response): Promise<void> => {
    try {
      const { voyageId } = req.params
      const files = req.files as Express.Multer.File[] | undefined
      if (!voyageId || !files || files.length === 0) {
        console.log('[addPhotosToVoyage] Missing voyageId or files')
        res.status(400).json({ error: 'Missing voyageId or files' })
        return
      }

      const voyageRow = db.prepare('SELECT * FROM voyages WHERE id = ?').get(parseInt(voyageId)) as VoyageRow | undefined
      if (!voyageRow) {
        console.log(`[addPhotosToVoyage] Voyage not found for id: ${voyageId}`)
        res.status(404).json({ error: 'Voyage not found' })
        return
      }
      const folderName = voyageRow.folder as string

      const maxIdRow = db.prepare('SELECT MAX(photo_id) as maxId FROM photos WHERE voyage_folder = ?').get(folderName) as { maxId: number | null }
      let maxId = maxIdRow.maxId ?? 0

      const newPhotos: PhotoData[] = []

      for (const file of files) {
        const exifData = extractExifData(file.buffer)

        let photoKey = ''
        let photoUrl = ''
        try {
          const uploadResult = await resizeAndUploadToR2(file.buffer, folderName, file.originalname)
          photoKey = uploadResult.key
          photoUrl = uploadResult.url
        } catch (uploadError) {
          console.error(`[Voyages] Error uploading ${file.originalname}:`, uploadError)
          continue
        }

        const filenameDateTime = extractDateTimeFromFilename(file.originalname)
        const photoDate = filenameDateTime?.date || exifData.date || new Date().toLocaleDateString('fr-FR')
        const photoTime = filenameDateTime?.time || exifData.time || ''
        const photoData: PhotoData = {
          id: ++maxId,
          title: decodeFilename(file.originalname),
          url: photoUrl,
          thumb: '',
          full: '',
          publicId: photoKey,
          type: 'image',
          latitude: exifData.latitude,
          longitude: exifData.longitude,
          size: Math.round((file.size / 1024 / 1024) * 100) / 100,
          date: photoDate,
          time: photoTime,
          isDisplayedOnHomePage: false,
          cameraModel: exifData.model,
          largeurPX: exifData.width,
          longueurPX: exifData.height,
          isMain: false,
          sizeLevel: 3
        }
        newPhotos.push(photoData)
      }

      insertPhotosToDb(newPhotos, folderName)

      // Mettre à jour la photo principale du voyage si aucune n'est définie
      if (!voyageRow.picture && newPhotos.length > 0) {
        db.prepare('UPDATE voyages SET picture = ? WHERE id = ?').run(newPhotos[0].url, parseInt(voyageId))
      }

      const allPhotosRows = db.prepare('SELECT * FROM photos WHERE voyage_folder = ?').all(folderName) as PhotoRow[]

      res.status(201).json({
        message: 'Photos added to voyage',
        voyageId,
        photosCount: files.length,
        totalPhotos: allPhotosRows.length,
        photos: newPhotos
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
      const row = db.prepare('SELECT * FROM photos WHERE voyage_folder = ? AND photo_id = ?').get(folder, parseInt(photoId)) as PhotoRow | undefined
      if (!row) {
        console.error(`Photo not found in DB: folder=${folder}, photoId=${photoId}`)
        res.status(400).json({ error: `Photo not found: ${photoId}` })
        return
      }

      const updatedFields = req.body
      const updatedPhoto: PhotoData = {
        ...rowToPhotoData(row),
        ...updatedFields,
        latitude: Number(updatedFields.latitude),
        longitude: Number(updatedFields.longitude)
      }

      if (updatedFields.isMain === true) {
        // Remettre toutes les photos du voyage à isMain = false, puis mettre celle-ci à true
        db.transaction(() => {
          db.prepare('UPDATE photos SET isMain = 0 WHERE voyage_folder = ?').run(folder)
          db.prepare(`
            UPDATE photos SET
              title = @title, url = @url, thumb = @thumb, full = @full, latitude = @latitude, longitude = @longitude,
              size = @size, date = @date, time = @time, publicId = @publicId,
              isDisplayedOnHomePage = @isDisplayedOnHomePage, isMain = 1,
              cameraModel = @cameraModel, largeurPX = @largeurPX, longueurPX = @longueurPX, sizeLevel = @sizeLevel
            WHERE voyage_folder = @voyage_folder AND photo_id = @photo_id
          `).run({
            ...updatedPhoto,
            voyage_folder: folder,
            photo_id: row.photo_id,
            time: updatedPhoto.time ?? null,
            publicId: updatedPhoto.publicId ?? null,
            isDisplayedOnHomePage: updatedPhoto.isDisplayedOnHomePage ? 1 : 0,
            isMain: 1
          })
        })()

        // Mettre à jour la picture du voyage
        db.prepare('UPDATE voyages SET picture = ? WHERE folder = ?').run(updatedPhoto.url || updatedPhoto.full, folder)
      } else {
        db.prepare(`
          UPDATE photos SET
            title = @title, url = @url, thumb = @thumb, full = @full, latitude = @latitude, longitude = @longitude,
            size = @size, date = @date, time = @time, publicId = @publicId,
            isDisplayedOnHomePage = @isDisplayedOnHomePage, isMain = @isMain,
            cameraModel = @cameraModel, largeurPX = @largeurPX, longueurPX = @longueurPX, sizeLevel = @sizeLevel
          WHERE voyage_folder = @voyage_folder AND photo_id = @photo_id
        `).run({
          ...updatedPhoto,
          voyage_folder: folder,
          photo_id: row.photo_id,
          time: updatedPhoto.time ?? null,
          publicId: updatedPhoto.publicId ?? null,
          isDisplayedOnHomePage: updatedPhoto.isDisplayedOnHomePage ? 1 : 0,
          isMain: updatedPhoto.isMain ? 1 : 0
        })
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
      const row = db.prepare('SELECT * FROM photos WHERE voyage_folder = ? AND photo_id = ?').get(folder, parseInt(photoId)) as PhotoRow | undefined
      if (!row) {
        console.error(`Photo not found in DB: folder=${folder}, photoId=${photoId}`)
        res.status(400).json({ error: `Photo not found: ${photoId}` })
        return
      }

      if (row.publicId) {
        try {
          await deleteFromR2(row.publicId)
          console.log(`[Voyages] ✅ Deleted photo from R2: ${row.publicId}`)
        } catch (error) {
          console.error(`[Voyages] ⚠️ Error deleting photo from R2: ${row.publicId}`, error)
        }
      }

      db.prepare('DELETE FROM photos WHERE voyage_folder = ? AND photo_id = ?').run(folder, parseInt(photoId))
      console.log(`[Voyages] ✅ Deleted photo ${photoId} from DB (${folder})`)
      res.json({ success: true, message: 'Photo deleted successfully', photoId })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error deleting photo: ${errorMessage}`)
      res.status(500).json({ error: `Failed to delete photo: ${errorMessage}` })
    }
  },

  getAllVoyagesFromDataVoyages: (_req: Request, res: Response): void => {
    const rows = db.prepare('SELECT * FROM voyages').all() as VoyageRow[]
    res.json(rows.map(rowToVoyage))
  },

  loadPhotosFromAllFolders: (_req: Request, res: Response): void => {
    const rows = db.prepare('SELECT * FROM photos').all() as PhotoRow[]
    res.json(rows.map(rowToPhotoData))
  },

  getVoyageByIdFromDataVoyages: (req: Request, res: Response): void => {
    const { id } = req.params
    const row = db.prepare('SELECT * FROM voyages WHERE id = ?').get(parseInt(id)) as VoyageRow | undefined
    if (!row) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }
    res.json(rowToVoyage(row))
  },

  getVoyageByFolderFromDataVoyages: (req: Request, res: Response): void => {
    const { folder } = req.params
    const row = db.prepare('SELECT * FROM voyages WHERE folder = ?').get(folder) as VoyageRow | undefined
    if (!row) {
      res.status(404).json({ error: `Voyage not found for folder: ${folder}` })
      return
    }
    console.log(`[Voyages] Retrieved voyage by folder: ${folder} (ID: ${row.id})`)
    res.json(rowToVoyage(row))
  },

  modifyVoyageInDataVoyages: (req: Request, res: Response): void => {
    const { id } = req.params
    const row = db.prepare('SELECT * FROM voyages WHERE id = ?').get(parseInt(id)) as VoyageRow | undefined
    if (!row) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }

    const updated = { ...rowToVoyage(row), ...req.body, id: row.id }

    db.prepare(`
      UPDATE voyages SET
        folder = @folder, type = @type, title = @title, resume = @resume, country = @country,
        locations = @locations, startDate = @startDate, endDate = @endDate,
        participants = @participants, picture = @picture, notes = @notes,
        spine_color = @spine_color, spine_pattern = @spine_pattern
      WHERE id = @id
    `).run({
      id: updated.id,
      folder: updated.folder,
      type: updated.type,
      title: updated.title,
      resume: (updated.resume as string | undefined) ?? null,
      country: (updated.country as string | undefined) ?? null,
      locations: JSON.stringify(updated.locations ?? []),
      startDate: (updated.startDate as string | undefined) ?? null,
      endDate: (updated.endDate as string | undefined) ?? null,
      participants: JSON.stringify(updated.participants ?? []),
      picture: updated.picture ?? '',
      notes: updated.notes ? JSON.stringify(updated.notes) : null,
      spine_color: (updated.spineColor as string | undefined) ?? null,
      spine_pattern: (updated.spinePattern as string | undefined) ?? null
    })

    const updatedRow = db.prepare('SELECT * FROM voyages WHERE id = ?').get(parseInt(id)) as VoyageRow
    res.json(rowToVoyage(updatedRow))
  },

  deleteVoyage: async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params
      const voyageId = parseInt(id)

      const row = db.prepare('SELECT * FROM voyages WHERE id = ?').get(voyageId) as VoyageRow | undefined
      if (!row) {
        res.status(404).json({ error: 'Voyage not found' })
        return
      }
      const folder = row.folder

      // 1. Supprimer les photos de R2
      const photoRows = db.prepare('SELECT publicId FROM photos WHERE voyage_folder = ?').all(folder) as { publicId: string | null }[]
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

      // 2. Supprimer de la DB
      db.transaction(() => {
        db.prepare('DELETE FROM photos WHERE voyage_folder = ?').run(folder)
        db.prepare('DELETE FROM voyages WHERE id = ?').run(voyageId)
      })()

      // 3. Supprimer le dossier local si existant (données legacy)
      const voyageFolderPath = path.join(dataRoot, `data/voyages/${folder}`)
      if (fs.existsSync(voyageFolderPath)) {
        fs.rmSync(voyageFolderPath, { recursive: true, force: true })
        console.log(`[Voyages] ✅ Deleted local folder: ${voyageFolderPath}`)
      }

      res.json({ success: true, message: 'Voyage deleted successfully' })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      if (errorMessage === 'Voyage not found') {
        res.status(404).json({ error: 'Voyage not found' })
      } else {
        res.status(500).json({ error: errorMessage })
      }
    }
  },

  uploadPhotosAndGenerateDataPhotosJson: async (req: Request, res: Response): Promise<void> => {
    try {
      const { folder } = req.body
      const files = req.files as Express.Multer.File[] | undefined

      console.log(`[Voyages] savePhotos called with folder: ${folder}, files count: ${files?.length || 0}`)

      if (!folder || !files || files.length === 0) {
        console.error('[Voyages] Missing folder or files data')
        res.status(400).json({ error: 'Missing folder or files data' })
        return
      }

      const folderName = folder.split('/').pop() || folder

      const maxIdRow = db.prepare('SELECT MAX(photo_id) as maxId FROM photos WHERE voyage_folder = ?').get(folderName) as { maxId: number | null }
      let startIndex = (maxIdRow.maxId ?? 0)

      const photos: PhotoData[] = []

      for (let index = 0; index < files.length; index++) {
        const file = files[index]
        if (!file) {
          continue
        }

        console.log(`[Voyages] Processing file ${index + 1}/${files.length}: ${file.originalname}`)

        const exifData = extractExifData(file.buffer)

        let photoKey = ''
        let photoUrl = ''
        try {
          const uploadResult = await resizeAndUploadToR2(file.buffer, folderName, file.originalname)
          photoKey = uploadResult.key
          photoUrl = uploadResult.url
        } catch (uploadError) {
          console.error(`[Voyages] Error uploading ${file.originalname}:`, uploadError)
          continue
        }

        const filenameDateTime = extractDateTimeFromFilename(file.originalname)
        const photoDate = filenameDateTime?.date || exifData.date || new Date().toLocaleDateString('fr-FR')
        const photoTime = filenameDateTime?.time || exifData.time || ''
        const photoData: PhotoData = {
          id: ++startIndex,
          title: decodeFilename(file.originalname),
          url: photoUrl,
          thumb: '',
          full: '',
          publicId: photoKey,
          type: 'image',
          latitude: exifData.latitude,
          longitude: exifData.longitude,
          size: Math.round((file.size / 1024 / 1024) * 100) / 100,
          date: photoDate,
          time: photoTime,
          isDisplayedOnHomePage: false,
          cameraModel: exifData.model,
          largeurPX: exifData.width,
          longueurPX: exifData.height,
          isMain: index === 0,
          sizeLevel: 1
        }

        photos.push(photoData)
        console.log(`[Voyages] ✅ Processed: ${file.originalname} (lat: ${exifData.latitude}, lon: ${exifData.longitude})`)
      }

      insertPhotosToDb(photos, folderName)
      console.log(`[Voyages] ✅ Saved ${photos.length} photos to DB (folder: ${folderName})`)

      res.status(201).json({
        message: 'Photos processed and saved successfully',
        folder: folderName,
        photosCount: photos.length,
        photos
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error processing photos: ${errorMessage}`)
      res.status(500).json({ error: `Failed to process photos: ${errorMessage}` })
    }
  },

  deleteVoyageNotes: (_req: Request & { params: { id: string } }, res: Response): void => {
    const { id } = _req.params
    const row = db.prepare('SELECT id FROM voyages WHERE id = ?').get(parseInt(id))
    if (!row) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }
    db.prepare('UPDATE voyages SET notes = NULL WHERE id = ?').run(parseInt(id))
    const updatedRow = db.prepare('SELECT * FROM voyages WHERE id = ?').get(parseInt(id)) as VoyageRow
    res.json(rowToVoyage(updatedRow))
  },

  updateVoyageNotes: (req: Request, res: Response): void => {
    const { id } = req.params
    const { notes, dayAdresses } = req.body

    if (!Array.isArray(notes)) {
      res.status(400).json({ error: 'notes must be an array of strings' })
      return
    }

    const row = db.prepare('SELECT id FROM voyages WHERE id = ?').get(parseInt(id))
    if (!row) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }

    db.prepare('UPDATE voyages SET notes = ?, day_adresses = ? WHERE id = ?').run(
      JSON.stringify(notes),
      dayAdresses ? JSON.stringify(dayAdresses) : null,
      parseInt(id)
    )
    const updatedRow = db.prepare('SELECT * FROM voyages WHERE id = ?').get(parseInt(id)) as VoyageRow
    res.json(rowToVoyage(updatedRow))
  },

  createVoyage: async (req: Request, res: Response): Promise<void> => {
    try {
      let voyageData = req.body.voyageData
      if (typeof voyageData === 'string') {
        voyageData = JSON.parse(voyageData)
      }
      if (typeof voyageData?.locations === 'string') {
        voyageData.locations = JSON.parse(voyageData.locations)
      }
      if (typeof voyageData?.participants === 'string') {
        voyageData.participants = JSON.parse(voyageData.participants)
      }

      const files = req.files as Express.Multer.File[] | undefined

      console.log(`[Voyages] createVoyage called with folder: ${voyageData?.folder}, files count: ${files?.length || 0}`)

      if (!voyageData || !voyageData.folder) {
        console.error('[Voyages] Missing voyage data')
        res.status(400).json({ error: 'Missing voyage data' })
        return
      }

      const folderName = voyageData.folder.split('/').pop() || voyageData.folder

      // Vérifier les doublons dans la DB
      const existing = db.prepare('SELECT id FROM voyages WHERE folder = ?').get(folderName)
      if (existing) {
        console.error(`[Voyages] ❌ Voyage already exists in DB: ${folderName}`)
        res.status(409).json({
          error: `Un voyage avec ce nom existe déjà (${folderName}). Veuillez choisir un autre nom.`
        })
        return
      }

      // Créer le voyage en DB
      const maxIdRow = db.prepare('SELECT MAX(id) as maxId FROM voyages').get() as { maxId: number | null }
      const newId = (maxIdRow.maxId ?? 0) + 1

      db.prepare(`
        INSERT INTO voyages (id, folder, type, title, resume, country, locations, startDate, endDate, participants, picture, notes)
        VALUES (@id, @folder, @type, @title, @resume, @country, @locations, @startDate, @endDate, @participants, @picture, @notes)
      `).run({
        id: newId,
        folder: folderName,
        type: voyageData.type ?? 'voyage',
        title: voyageData.title,
        resume: voyageData.resume ?? null,
        country: voyageData.country ?? null,
        locations: JSON.stringify(voyageData.locations ?? []),
        startDate: voyageData.startDate ?? null,
        endDate: voyageData.endDate ?? null,
        participants: JSON.stringify(voyageData.participants ?? []),
        picture: '',
        notes: null
      })
      console.log(`[Voyages] ✅ Created voyage: ${newId}`)

      if (!files || files.length === 0) {
        console.log(`[Voyages] ⚠️ No files provided for voyage ${newId}`)
        const newVoyageRow = db.prepare('SELECT * FROM voyages WHERE id = ?').get(newId) as VoyageRow
        res.status(201).json({
          message: 'Voyage created successfully without pictures',
          voyage: rowToVoyage(newVoyageRow),
          photos: []
        })
        return
      }

      console.log(`[Voyages] 📸 Processing ${files.length} files for voyage ${newId}`)

      const photos: PhotoData[] = []

      for (let index = 0; index < files.length; index++) {
        const file = files[index]
        if (!file) {
          console.log(`[Voyages] ⚠️ File ${index + 1} is undefined, skipping`)
          continue
        }

        console.log(`[Voyages] 📄 File ${index + 1}/${files.length}: ${file.originalname} (size: ${file.size} bytes)`)

        const exifData = extractExifData(file.buffer)

        let photoKey = ''
        let photoUrl = ''
        try {
          console.log(`[Voyages] 🚀 Uploading to R2: ${folderName}/${file.originalname}`)
          const uploadResult = await resizeAndUploadToR2(file.buffer, folderName, file.originalname)
          photoKey = uploadResult.key
          photoUrl = uploadResult.url
          console.log(`[Voyages] ✅ Uploaded: ${photoKey}`)
        } catch (uploadError) {
          console.error(`[Voyages] 🔴 Error uploading ${file.originalname}:`, uploadError)
          continue
        }

        const filenameDateTime = extractDateTimeFromFilename(file.originalname)
        const photoDate = filenameDateTime?.date || exifData.date || new Date().toLocaleDateString('fr-FR')
        const photoTime = filenameDateTime?.time || exifData.time || ''
        const photoData: PhotoData = {
          id: index + 1,
          title: decodeFilename(file.originalname),
          url: photoUrl,
          thumb: '',
          full: '',
          publicId: photoKey,
          type: 'image',
          latitude: exifData.latitude,
          longitude: exifData.longitude,
          size: Math.round((file.size / 1024 / 1024) * 100) / 100,
          date: photoDate,
          time: photoTime,
          isDisplayedOnHomePage: false,
          cameraModel: exifData.model,
          largeurPX: exifData.width,
          longueurPX: exifData.height,
          isMain: index === 0,
          sizeLevel: 3
        }

        photos.push(photoData)
        console.log(`[Voyages] ✅ Processed: ${file.originalname} (lat: ${exifData.latitude}, lon: ${exifData.longitude})`)
      }

      insertPhotosToDb(photos, folderName)
      console.log(`[Voyages] ✅ Saved ${photos.length} photos to DB`)

      // Mettre à jour la photo principale du voyage
      if (photos.length > 0) {
        db.prepare('UPDATE voyages SET picture = ? WHERE id = ?').run(photos[0].url, newId)
      }

      const newVoyageRow = db.prepare('SELECT * FROM voyages WHERE id = ?').get(newId) as VoyageRow

      console.log(`[Voyages] 🎉 Voyage created successfully:`)
      console.log(`   - ID: ${newId}`)
      console.log(`   - Title: ${voyageData.title}`)
      console.log(`   - Photos: ${photos.length}`)

      res.status(201).json({
        message: 'Voyage created successfully with photos',
        voyage: rowToVoyage(newVoyageRow),
        photos
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error creating voyage: ${errorMessage}`)
      res.status(500).json({ error: `Failed to create voyage: ${errorMessage}` })
    }
  }
}
