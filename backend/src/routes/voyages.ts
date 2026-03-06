import { v2 as cloudinary } from 'cloudinary'
import ExifParser from 'exif-parser'
import type { Request, Response } from 'express'
import fs from 'fs'
import path from 'path'
import sharp from 'sharp'
import { fileURLToPath } from 'url'
import { ITags } from '../interfaces/ITags'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// Chemin depuis backend/ vers data/voyages/
// process.cwd() donne le répertoire courant (backend/)
const dataRoot = path.resolve(process.cwd())
const dataPath = path.join(dataRoot, 'data/voyages/dataVoyages.json')

console.log('[Voyages] __dirname:', __dirname)
console.log('[Voyages] dataRoot:', dataRoot)
console.log('[Voyages] dataPath:', dataPath)

interface Voyage {
  id: number
  [key: string]: unknown
}

interface PhotoData {
  id: number
  title: string
  thumb: string
  full: string
  type: 'image'
  latitude: number
  longitude: number
  size: number // taille en Mo
  date: string // format ISO ou "YYYY-MM-DD"
  time?: string
  publicId?: string
  isDisplayedOnHomePage: boolean
  isMain: boolean // true si c'est la photo principale du voyage
  cameraModel: string
  largeurPX: number //en pixel
  longueurPX: number
  sizeLevel?: number // 1 à 5 — détermine la largeur d'affichage
}

interface CloudinaryUploadResult {
  public_id: string
  [key: string]: unknown
}

/**
 * Extrait la date et l'heure depuis un nom de fichier de type YYYYMMDD_HHmmss
 */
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

/**
 * Extrait les données EXIF d'un buffer image
 */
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

    // Dimensions
    const isPortrait = tags.Orientation === 6 || tags.Orientation === 8
    console.log('🚀 ~ extractExifData ~ tags.Orientation:', tags.Orientation)
    width = (isPortrait ? tags.ExifImageHeight : tags.ExifImageWidth) || 0
    console.log('🚀 ~ extractExifData ~  tags.ExifImageHeight:', tags.ExifImageHeight)
    height = (isPortrait ? tags.ExifImageWidth : tags.ExifImageHeight) || 0
    console.log('🚀 ~ extractExifData ~ tags.ExifImageWidth:', tags.ExifImageWidth)

    // Modèle de l'appareil
    model = tags.Model || 'Unknown'

    // Coordonnées GPS
    // exif-parser applique déjà le signe via GPSLatitudeRef/GPSLongitudeRef (N/S, E/W)
    // GPSLatitude et GPSLongitude sont donc déjà signés (négatif pour S/W)
    if (tags.GPSLatitude !== undefined && tags.GPSLongitude !== undefined) {
      latitude = tags.GPSLatitude
      longitude = tags.GPSLongitude
    }

    // Date et heure depuis EXIF (DateTimeOriginal est un timestamp Unix en secondes)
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

const MAX_CLOUDINARY_SIZE = 9 * 1024 * 1024 // 9 MB (marge sous la limite de 10 MB)

/**
 * Compresse une image si elle dépasse la limite Cloudinary
 */
async function compressIfNeeded(buffer: Buffer, filename: string): Promise<Buffer> {
  if (buffer.length <= MAX_CLOUDINARY_SIZE) {
    return buffer
  }
  console.log(`[Voyages] 🗜️ Compression de ${filename} (${(buffer.length / 1024 / 1024).toFixed(1)} MB)...`)
  const compressed = await sharp(buffer)
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer()
  console.log(`[Voyages] ✅ Compressé: ${(compressed.length / 1024 / 1024).toFixed(1)} MB`)
  return compressed
}

/**
 * Upload un fichier sur Cloudinary et génère les URLs optimisées
 */
async function uploadFileToCloudinary(
  buffer: Buffer,
  cloudinaryFolder: string,
  filename: string
): Promise<{ publicId: string; thumbUrl: string; fullUrl: string }> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || ''

  try {
    const bufferToUpload = await compressIfNeeded(buffer, filename)
    const result = await new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder: cloudinaryFolder, resource_type: 'image' },
        (error, result) => {
          if (error) reject(error)
          else resolve(result as CloudinaryUploadResult)
        }
      )
      uploadStream.end(bufferToUpload)
    })

    const publicId = result.public_id || ''
    const thumbUrl = `https://res.cloudinary.com/${cloudName}/image/upload/w_367,h_550,c_fit,q_auto,f_auto/${publicId}`
    const fullUrl = `https://res.cloudinary.com/${cloudName}/image/upload/q_auto,f_auto/${publicId}`

    return { publicId, thumbUrl, fullUrl }
  } catch (error) {
    console.error(`[Voyages] Error uploading ${filename}:`, error)
    throw error
  }
}

// Charger les données depuis le fichier
const loadDataVoyagesJson = (): Voyage[] => {
  try {
    const data = fs.readFileSync(dataPath, 'utf-8')
    return JSON.parse(data)
  } catch (err) {
    console.error('Error loading voyages from local:', err)
    return []
  }
}

/**
 * Supprime les photos correspondantes de Cloudinary
 */
async function deleteCloudinaryPhotos(voyageFolderPath: string): Promise<void> {
  try {
    const dataPhotosPath = path.join(voyageFolderPath, 'dataPhotos.json')
    let photos: PhotoData[] = []

    if (fs.existsSync(dataPhotosPath)) {
      const data = fs.readFileSync(dataPhotosPath, 'utf-8')
      photos = JSON.parse(data)
      console.log(`[Voyages] Found ${photos.length} photos to delete from Cloudinary`)
    }

    // 1. Supprimer les photos individuelles
    for (const photo of photos) {
      if (photo.publicId) {
        try {
          await cloudinary.uploader.destroy(photo.publicId)
          console.log(`[Voyages] ✅ Deleted photo from Cloudinary: ${photo.publicId}`)
        } catch (error) {
          console.error(`[Voyages] ⚠️ Error deleting photo from Cloudinary: ${photo.publicId}`, error)
        }
      }
    }

    // 2. Supprimer le dossier Cloudinary
    const folderName = path.basename(voyageFolderPath)
    const cloudinaryFolder = `photos/voyages/${folderName}`

    try {
      await cloudinary.api.delete_folder(cloudinaryFolder)
      console.log(`[Voyages] ✅ Deleted Cloudinary folder: ${cloudinaryFolder}`)
    } catch (error) {
      // Le dossier peut déjà être vide ou ne pas exister, ce n'est pas critique
      console.warn(`[Voyages] ⚠️ Could not delete empty Cloudinary folder ${cloudinaryFolder}:`, error)
    }
  } catch (error) {
    console.error(`[Voyages] ⚠️ Error deleting Cloudinary photos: ${error}`)
  }
}

/**
 * Supprime le dossier du voyage et son contenu (dataPhotos.json inclus)
 */
async function deleteVoyageFolderAndDataPhotos(voyageFolderPath: string): Promise<void> {
  try {
    if (fs.existsSync(voyageFolderPath)) {
      fs.rmSync(voyageFolderPath, { recursive: true, force: true })
      console.log(`[Voyages] ✅ Deleted voyage folder: ${voyageFolderPath}`)
    }
  } catch (error) {
    console.error(`[Voyages] ⚠️ Error deleting voyage folder: ${error}`)
  }
}

/**
 * Supprime un voyage de dataVoyages.json
 */
async function deleteVoyageInDataVoyages(voyageId: number): Promise<void> {
  const voyages = loadDataVoyagesJson()
  const voyageIndex = voyages.findIndex((v) => v.id === voyageId)

  if (voyageIndex === -1) {
    throw new Error('Voyage not found')
  }

  voyages.splice(voyageIndex, 1)
  saveVoyagesLocal(voyages)
}

export const voyagesRoutes = {
  /**
   * Ajoute des photos à un voyage existant (upload Cloudinary + update dataVoyages/dataPhotos)
   */
  addPhotosToVoyage: async (req: Request, res: Response): Promise<void> => {
    try {
      const { voyageId } = req.params
      const files = req.files as Express.Multer.File[] | undefined
      if (!voyageId || !files || files.length === 0) {
        console.log('[addPhotosToVoyage] Missing voyageId or files')
        res.status(400).json({ error: 'Missing voyageId or files' })
        return
      }

      // Charger le voyage existant
      const voyages = loadDataVoyagesJson()
      const voyageIndex = voyages.findIndex((v) => v.id === parseInt(voyageId))
      if (voyageIndex === -1) {
        console.log(`[addPhotosToVoyage] Voyage not found for id: ${voyageId}`)
        res.status(404).json({ error: 'Voyage not found' })
        return
      }
      const voyage = voyages[voyageIndex]
      const folderName = voyage.folder || voyage.title || `voyage-${voyageId}`
      const voyagePath = path.join(dataRoot, `data/voyages/${folderName}`)
      const dataPhotosPath = path.join(voyagePath, 'dataPhotos.json')

      // Charger les photos existantes
      let photos: PhotoData[] = []
      if (fs.existsSync(dataPhotosPath)) {
        try {
          const data = fs.readFileSync(dataPhotosPath, 'utf-8')
          photos = JSON.parse(data)
        } catch (err) {
          console.warn(`[Voyages] Could not read dataPhotos.json:`, err)
        }
      }

      const cloudinaryFolder = `photos/voyages/${folderName}`
      let maxId = photos.length > 0 ? Math.max(...photos.map((p) => p.id)) : 0

      // Traiter chaque fichier
      for (let index = 0; index < files.length; index++) {
        const file = files[index]
        if (!file) {
          continue
        }

        // Extraire EXIF
        const exifData = extractExifData(file.buffer)

        // Upload Cloudinary
        let publicId = ''
        let thumbUrl = ''
        let fullUrl = ''
        try {
          const uploadResult = await uploadFileToCloudinary(file.buffer, cloudinaryFolder, file.originalname)
          publicId = uploadResult.publicId
          thumbUrl = uploadResult.thumbUrl
          fullUrl = uploadResult.fullUrl
        } catch (uploadError) {
          console.error(`[Voyages] Error uploading ${file.originalname}:`, uploadError)
          continue
        }

        // Créer l'objet PhotoData
        const filenameDateTime = extractDateTimeFromFilename(file.originalname)
        const photoDate = filenameDateTime?.date || exifData.date || new Date().toLocaleDateString('fr-FR')
        const photoTime = filenameDateTime?.time || exifData.time || ''
        const photoData: PhotoData = {
          id: ++maxId,
          title: file.originalname,
          thumb: thumbUrl,
          full: fullUrl,
          publicId,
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
          sizeLevel: 1
        }
        photos.push(photoData)
      }

      // Sauvegarder dataPhotos.json
      fs.writeFileSync(dataPhotosPath, JSON.stringify(photos, null, 2), 'utf-8')

      // Mettre à jour la photo principale du voyage si aucune n'est définie
      if (!voyage.picture && photos.length > 0) {
        voyage.picture = photos[0].full
        voyages[voyageIndex] = voyage
        saveVoyagesLocal(voyages)
      }

      res.status(201).json({
        message: 'Photos added to voyage',
        voyageId,
        photosCount: files.length,
        totalPhotos: photos.length,
        photos
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error adding photos to voyage: ${errorMessage}`)
      res.status(500).json({ error: `Failed to add photos: ${errorMessage}` })
    }
  },
  /**
   * Modifie les métadonnées d'une photo dans dataPhotos.json
   */
  modifyPhotoMeta: async (req: Request, res: Response): Promise<void> => {
    const { folder, photoId } = req.params
    const dataPhotosPath = path.join(dataRoot, `data/voyages/${folder}/dataPhotos.json`)
    try {
      if (!fs.existsSync(dataPhotosPath)) {
        console.error(`dataPhotos.json not found: ${dataPhotosPath}`)
        res.status(400).json({ error: `dataPhotos.json not found: ${dataPhotosPath}` })
        return
      }
      const data = fs.readFileSync(dataPhotosPath, 'utf-8')
      let photos: PhotoData[] = JSON.parse(data)
      const photoIndex = photos.findIndex((p) => p.id === Number(photoId))
      if (photoIndex === -1) {
        console.error(`Photo not found in dataPhotos ${photoId}`)
        res.status(400).json({ error: `Photo not found in dataPhotos ${photoId}` })
        return
      }
      // Mettre à jour les métadonnées
      const updatedFields = req.body
      // Forcer latitude/longitude à être des nombres si présents
      const updatedPhoto = {
        ...photos[photoIndex],
        ...updatedFields,
        latitude: Number(updatedFields.latitude),
        longitude: Number(updatedFields.longitude)
      }

      // Si isMain est true, mettre tous les autres à false
      let mainPhotoUrl: string | null = null
      if (updatedFields.isMain === true) {
        photos = photos.map((photo, idx) => {
          if (idx === photoIndex) {
            mainPhotoUrl = updatedPhoto.full
            return { ...updatedPhoto, isMain: true }
          } else {
            return { ...photo, isMain: false }
          }
        })
      } else {
        photos[photoIndex] = updatedPhoto
      }

      fs.writeFileSync(dataPhotosPath, JSON.stringify(photos, null, 2), 'utf-8')
      // Mettre à jour la picture du voyage dans dataVoyages.json si isMain
      if (mainPhotoUrl) {
        const voyages = loadDataVoyagesJson()
        const voyage = voyages.find((v) => v.folder === folder)
        if (voyage) {
          voyage.picture = mainPhotoUrl
          saveVoyagesLocal(voyages)
        }
      }
      console.log(`[Voyages] ✅ Modified photo ${photoId} in dataPhotos.json (${folder})`)
      res.json({ success: true, message: 'Photo metadata updated successfully', photoId })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error modifying photo: ${errorMessage}`)
      res.status(500).json({ error: `Failed to modify photo: ${errorMessage}` })
    }
  },
  /**
   * Supprime une photo d'un voyage (Cloudinary + dataPhotos.json)
   */
  deletePhotoFromVoyage: async (req: Request, res: Response): Promise<void> => {
    const { folder, photoId } = req.params
    const dataPhotosPath = path.join(dataRoot, `data/voyages/${folder}/dataPhotos.json`)
    try {
      if (!fs.existsSync(dataPhotosPath)) {
        console.error(`dataPhotos.json not found: ${dataPhotosPath}`)
        res.status(400).json({ error: `dataPhotos.json not found:  ${dataPhotosPath}` })
        return
      }
      const data = fs.readFileSync(dataPhotosPath, 'utf-8')
      const photos: PhotoData[] = JSON.parse(data)
      const photoIndex = photos.findIndex((p) => p.id === Number(photoId))
      if (photoIndex === -1) {
        console.error(`Photo not found in dataPhotos  ${photoId}`)
        res.status(400).json({ error: `Photo not found in dataPhotos  ${photoId}` })
        return
      }
      const photo = photos[photoIndex]
      // Suppression Cloudinary
      if (photo.publicId) {
        try {
          await cloudinary.uploader.destroy(photo.publicId)
          console.log(`[Voyages] ✅ Deleted photo from Cloudinary: ${photo.publicId}`)
        } catch (error) {
          console.error(`[Voyages] ⚠️ Error deleting photo from Cloudinary: ${photo.publicId}`, error)
        }
      }
      // Suppression du tableau
      photos.splice(photoIndex, 1)
      fs.writeFileSync(dataPhotosPath, JSON.stringify(photos, null, 2), 'utf-8')
      console.log(`[Voyages] ✅ Deleted photo ${photoId} from dataPhotos.json (${folder})`)
      res.json({ success: true, message: 'Photo deleted successfully', photoId })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error deleting photo: ${errorMessage}`)
      res.status(500).json({ error: `Failed to delete photo: ${errorMessage}` })
    }
  },
  getAllVoyagesFromDataVoyages: async (req: Request, res: Response): Promise<void> => {
    const voyages = loadDataVoyagesJson()
    res.json(voyages)
  },

  loadPhotosFromAllFolders: async (req: Request, res: Response): Promise<void> => {
    try {
      const voyagesDir = path.join(dataRoot, 'data/voyages')
      const folders = fs.readdirSync(voyagesDir).filter((f) => {
        const fullPath = path.join(voyagesDir, f)
        return fs.statSync(fullPath).isDirectory()
      })
      let allPhotos: PhotoData[] = []
      for (const folder of folders) {
        const dataPhotosPath = path.join(voyagesDir, folder, 'dataPhotos.json')
        if (fs.existsSync(dataPhotosPath)) {
          try {
            const data = fs.readFileSync(dataPhotosPath, 'utf-8')
            const photos: PhotoData[] = JSON.parse(data)
            allPhotos = allPhotos.concat(photos)
          } catch (err) {
            console.warn(`[Voyages] Could not read dataPhotos.json in ${folder}:`, err)
          }
        }
      }
      res.json(allPhotos)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error loading all photos: ${errorMessage}`)
      res.status(500).json({ error: `Failed to load all photos: ${errorMessage}` })
    }
  },

  getVoyageByIdFromDataVoyages: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params
    const voyages = loadDataVoyagesJson()
    const voyage = voyages.find((v) => v.id === parseInt(id))

    if (!voyage) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }

    res.json(voyage)
  },

  getVoyageByFolderFromDataVoyages: async (req: Request, res: Response): Promise<void> => {
    const { folder } = req.params
    const voyages = loadDataVoyagesJson()
    const voyage = voyages.find((v) => v.folder === folder)

    if (!voyage) {
      res.status(404).json({ error: `Voyage not found for folder: ${folder}` })
      return
    }

    console.log(`[Voyages] Retrieved voyage by folder: ${folder} (ID: ${voyage.id})`)
    res.json(voyage)
  },

  modifyVoyageInDataVoyages: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params
    const voyages = loadDataVoyagesJson()
    const voyageIndex = voyages.findIndex((v) => v.id === parseInt(id))

    if (voyageIndex === -1) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }

    voyages[voyageIndex] = { ...voyages[voyageIndex], ...req.body }
    saveVoyagesLocal(voyages)

    res.json(voyages[voyageIndex])
  },

  deleteVoyage: async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params
      const voyageId = parseInt(id)

      // Récupérer le voyage pour accéder au dossier
      const voyages = loadDataVoyagesJson()
      const voyage = voyages.find((v) => v.id === voyageId)

      if (!voyage) {
        res.status(404).json({ error: 'Voyage not found' })
        return
      }

      const voyageFolderPath = path.join(dataRoot, `data/voyages/${voyage.folder}`)

      // Appeler les 3 fonctions dans l'ordre
      await deleteCloudinaryPhotos(voyageFolderPath)
      await deleteVoyageFolderAndDataPhotos(voyageFolderPath)
      await deleteVoyageInDataVoyages(voyageId)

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

      // Extraire juste le nom du dossier
      const folderName = folder.split('/').pop() || folder

      // Chemin où sauvegarder le JSON
      const voyagePath = path.join(dataRoot, `data/voyages/${folderName}`)

      console.log(`[Voyages] Creating directory: ${voyagePath}`)

      if (!fs.existsSync(voyagePath)) {
        fs.mkdirSync(voyagePath, { recursive: true })
        console.log(`[Voyages] ✅ Created local directory: ${voyagePath}`)
      }

      // Traiter chaque fichier
      const photos: PhotoData[] = []
      const cloudinaryFolder = `photos/voyages/${folderName}`

      for (let index = 0; index < files.length; index++) {
        const file = files[index]
        if (!file) {
          continue
        }

        console.log(`[Voyages] Processing file ${index + 1}/${files.length}: ${file.originalname}`)

        // 1. Extraire les EXIF
        const exifData = extractExifData(file.buffer)

        // 2. Upload sur Cloudinary et générer les URLs
        let publicId = ''
        let thumbUrl = ''
        let fullUrl = ''

        try {
          const uploadResult = await uploadFileToCloudinary(file.buffer, cloudinaryFolder, file.originalname)
          publicId = uploadResult.publicId
          thumbUrl = uploadResult.thumbUrl
          fullUrl = uploadResult.fullUrl
        } catch (uploadError) {
          console.error(`[Voyages] Error uploading ${file.originalname}:`, uploadError)
          continue
        }

        // 3. Créer l'objet PhotoData
        const filenameDateTime = extractDateTimeFromFilename(file.originalname)
        const photoDate = filenameDateTime?.date || exifData.date || new Date().toLocaleDateString('fr-FR')
        const photoTime = filenameDateTime?.time || exifData.time || ''
        const photoData: PhotoData = {
          id: index + 1,
          title: file.originalname,
          thumb: thumbUrl,
          full: fullUrl,
          publicId,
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
        console.log(
          `[Voyages] ✅ Processed: ${file.originalname} (lat: ${exifData.latitude}, lon: ${exifData.longitude})`
        )
      }

      // 4. Sauvegarder le dataPhotos.json
      const dataPhotosPath = path.join(voyagePath, 'dataPhotos.json')
      fs.writeFileSync(dataPhotosPath, JSON.stringify(photos, null, 2), 'utf-8')

      console.log(`[Voyages] ✅ Saved photos metadata: ${dataPhotosPath}`)

      res.status(201).json({
        message: 'Photos processed and saved successfully',
        path: dataPhotosPath,
        folder: folderName,
        photosCount: photos.length,
        photos: photos
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error processing photos: ${errorMessage}`)
      res.status(500).json({ error: `Failed to process photos: ${errorMessage}` })
    }
  },

  deleteVoyageNotes: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params
    const voyages = loadDataVoyagesJson()
    const voyageIndex = voyages.findIndex((v) => v.id === parseInt(id))

    if (voyageIndex === -1) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }

    const voyage = { ...voyages[voyageIndex] } as Record<string, unknown>
    delete voyage['notes']
    voyages[voyageIndex] = voyage as Voyage
    saveVoyagesLocal(voyages)

    res.json(voyages[voyageIndex])
  },

  updateVoyageNotes: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params
    const { notes } = req.body

    if (!Array.isArray(notes)) {
      res.status(400).json({ error: 'notes must be an array of strings' })
      return
    }

    const voyages = loadDataVoyagesJson()
    const voyageIndex = voyages.findIndex((v) => v.id === parseInt(id))

    if (voyageIndex === -1) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }

    voyages[voyageIndex] = { ...voyages[voyageIndex], notes }
    saveVoyagesLocal(voyages)

    res.json(voyages[voyageIndex])
  },

  createVoyage: async (req: Request, res: Response): Promise<void> => {
    try {
      let voyageData = req.body.voyageData

      // Parse voyageData si c'est une string JSON (venant de FormData)
      if (typeof voyageData === 'string') {
        voyageData = JSON.parse(voyageData)
      }

      // Parse les champs imbriqués qui sont aussi des strings JSON
      if (typeof voyageData?.locations === 'string') {
        voyageData.locations = JSON.parse(voyageData.locations)
      }
      if (typeof voyageData?.participants === 'string') {
        voyageData.participants = JSON.parse(voyageData.participants)
      }

      const files = req.files as Express.Multer.File[] | undefined

      console.log(
        `[Voyages] createVoyage called with folder: ${voyageData?.folder}, files count: ${files?.length || 0}`
      )

      if (!voyageData || !voyageData.folder) {
        console.error('[Voyages] Missing voyage data')
        res.status(400).json({ error: 'Missing voyage data' })
        return
      }

      // Vérifier si le dossier Cloudinary existe déjà
      const folderName = voyageData.folder.split('/').pop() || voyageData.folder
      const cloudinaryFolder = `photos/voyages/${folderName}`
      const voyagePath = path.join(dataRoot, `data/voyages/${folderName}`)

      // Vérifier localement d'abord
      if (fs.existsSync(voyagePath)) {
        console.error(`[Voyages] ❌ Local folder already exists: ${voyagePath}`)
        res.status(409).json({
          error: `Un voyage avec ce nom existe déjà en local (${folderName}). Veuillez choisir un autre nom.`
        })
        return
      }

      try {
        const existingResources = await cloudinary.api.resources({
          type: 'upload',
          prefix: cloudinaryFolder,
          max_results: 1
        })

        if (existingResources.resources && existingResources.resources.length > 0) {
          console.error(`[Voyages] ❌ Cloudinary folder already exists: ${cloudinaryFolder}`)
          res.status(409).json({
            error: `Un voyage avec ce nom existe déjà sur Cloudinary (${cloudinaryFolder}). Veuillez choisir un autre nom.`
          })
          return
        }
      } catch (error) {
        console.error(`[Voyages] Error checking Cloudinary folder:`, error)
        // On continue même si la vérification échoue
      }

      // 1. Créer le voyage
      const voyages = loadDataVoyagesJson()
      const newVoyage: Voyage = {
        id: Math.max(...voyages.map((v) => v.id), 0) + 1,
        ...voyageData,
        picture: '' // À mettre à jour avec la première photo
      }
      voyages.push(newVoyage)
      saveVoyagesLocal(voyages)
      console.log(`[Voyages] ✅ Created voyage: ${newVoyage.id}`)

      // 2. Si pas de fichiers, retourner le voyage
      if (!files || files.length === 0) {
        console.log(`[Voyages] ⚠️ No files provided for voyage ${newVoyage.id}`)
        res.status(201).json({
          message: 'Voyage created successfully without pictures',
          voyage: newVoyage,
          photos: []
        })
        return
      }

      console.log(`[Voyages] 📸 Processing ${files.length} files for voyage ${newVoyage.id}`)

      // 3. Créer le dossier local pour le voyage
      fs.mkdirSync(voyagePath, { recursive: true })
      console.log(`[Voyages] ✅ Created local directory: ${voyagePath}`)

      const photos: PhotoData[] = []

      for (let index = 0; index < files.length; index++) {
        const file = files[index]
        if (!file) {
          console.log(`[Voyages] ⚠️ File ${index + 1} is undefined, skipping`)
          continue
        }

        console.log(`[Voyages] 📄 File ${index + 1}/${files.length}: ${file.originalname} (size: ${file.size} bytes)`)

        // Extraire les EXIF
        const exifData = extractExifData(file.buffer)

        // Upload sur Cloudinary
        let publicId = ''
        let thumbUrl = ''
        let fullUrl = ''

        try {
          console.log(`[Voyages] 🚀 Uploading to Cloudinary: ${cloudinaryFolder}/${file.originalname}`)
          const uploadResult = await uploadFileToCloudinary(file.buffer, cloudinaryFolder, file.originalname)
          publicId = uploadResult.publicId
          thumbUrl = uploadResult.thumbUrl
          fullUrl = uploadResult.fullUrl
          console.log(`[Voyages] ✅ Uploaded: ${publicId}`)
        } catch (uploadError) {
          console.error(`[Voyages] 🔴 Error uploading ${file.originalname}:`, uploadError)
          continue
        }

        // Créer l'objet PhotoData
        const filenameDateTime = extractDateTimeFromFilename(file.originalname)
        const photoDate = filenameDateTime?.date || exifData.date || new Date().toLocaleDateString('fr-FR')
        const photoTime = filenameDateTime?.time || exifData.time || ''
        const photoData: PhotoData = {
          id: index + 1,
          title: file.originalname,
          thumb: thumbUrl,
          full: fullUrl,
          publicId,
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
        console.log(
          `[Voyages] ✅ Processed: ${file.originalname} (lat: ${exifData.latitude}, lon: ${exifData.longitude})`
        )
      }

      // 4. Sauvegarder le dataPhotos.json
      const dataPhotosPath = path.join(voyagePath, 'dataPhotos.json')
      fs.writeFileSync(dataPhotosPath, JSON.stringify(photos, null, 2), 'utf-8')
      console.log(`[Voyages] ✅ Saved ${photos.length} photos metadata to: ${dataPhotosPath}`)

      // 5. Mettre à jour la photo principale du voyage
      if (photos.length > 0) {
        const updatedVoyage: Voyage = {
          ...newVoyage,
          picture: photos[0].full
        }
        const updatedVoyages = loadDataVoyagesJson()
        const index = updatedVoyages.findIndex((v) => v.id === newVoyage.id)
        if (index !== -1) {
          updatedVoyages[index] = updatedVoyage
          saveVoyagesLocal(updatedVoyages)
          console.log(`[Voyages] ✅ Updated voyage main photo`)
        }
      }

      console.log(`[Voyages] 🎉 Voyage created successfully:`)
      console.log(`   - ID: ${newVoyage.id}`)
      console.log(`   - Title: ${newVoyage.title}`)
      console.log(`   - Photos: ${photos.length}`)
      console.log(`   - Folder: ${voyagePath}`)

      res.status(201).json({
        message: 'Voyage created successfully with photos',
        voyage: { ...newVoyage, picture: photos.length > 0 ? photos[0].full : '' },
        photos: photos
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error creating voyage: ${errorMessage}`)
      res.status(500).json({ error: `Failed to create voyage: ${errorMessage}` })
    }
  }
}

const saveVoyagesLocal = (data: Voyage[]): void => {
  try {
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2), 'utf-8')
  } catch (err) {
    console.error('Error saving voyages locally:', err)
  }
}
