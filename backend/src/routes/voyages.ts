import { v2 as cloudinary } from 'cloudinary'
import ExifParser from 'exif-parser'
import type { Request, Response } from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// Chemin depuis le répertoire courant du backend vers public/voyages/
// process.cwd() donne le répertoire courant (backend/)
const projectRoot = path.resolve(process.cwd(), '..')
const dataPath = path.join(projectRoot, 'public/voyages/dataVoyages.json')

console.log('[Voyages] __dirname:', __dirname)
console.log('[Voyages] projectRoot:', projectRoot)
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
  type: 'image' | 'video'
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
  duration?: number // en secondes pour les vidéos
}

interface CloudinaryUploadResult {
  public_id: string
  [key: string]: unknown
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
} {
  let latitude = 0
  let longitude = 0
  let width = 0
  let height = 0
  let model = ''

  try {
    const parser = ExifParser.create(buffer)
    const result = parser.parse()
    const tags = result.tags

    // Dimensions
    width = tags.ImageWidth || 0
    height = tags.ImageHeight || 0

    // Modèle de l'appareil
    model = tags.Model || 'Unknown'

    // Coordonnées GPS
    if (tags.GPSLatitude && tags.GPSLongitude) {
      latitude = tags.GPSLatitude
      longitude = tags.GPSLongitude

      // Appliquer la référence (N/S, E/W)
      if (tags.GPSLatitudeRef === 'S') {
        latitude = -latitude
      }
      if (tags.GPSLongitudeRef === 'W') {
        longitude = -longitude
      }
    }
  } catch (error) {
    console.warn('[Voyages] Could not extract EXIF data:', error)
  }

  return { latitude, longitude, width, height, model }
}

/**
 * Upload un fichier sur Cloudinary et génère les URLs optimisées
 */
async function uploadFileToCloudinary(
  buffer: Buffer,
  cloudinaryFolder: string,
  filename: string
): Promise<{ publicId: string; thumbUrl: string; fullUrl: string }> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'dpikr7x83'

  try {
    const result = await new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder: cloudinaryFolder, resource_type: 'auto' },
        (error, result) => {
          if (error) reject(error)
          else resolve(result as CloudinaryUploadResult)
        }
      )
      uploadStream.end(buffer)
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

export const voyagesRoutes = {
  getAllVoyagesFromDataVoyages: async (req: Request, res: Response): Promise<void> => {
    const voyages = loadDataVoyagesJson()
    res.json(voyages)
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

  addVoyageToDataVoyages: async (req: Request, res: Response): Promise<void> => {
    const voyages = loadDataVoyagesJson()

    const newVoyage = {
      id: Math.max(...voyages.map((v) => v.id), 0) + 1,
      ...req.body
    }

    voyages.push(newVoyage)
    saveVoyagesLocal(voyages)

    res.status(201).json(newVoyage)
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

  deleteVoyageInDataVoyages: async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params
    const voyages = loadDataVoyagesJson()
    const voyageIndex = voyages.findIndex((v) => v.id === parseInt(id))

    if (voyageIndex === -1) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }

    voyages.splice(voyageIndex, 1)
    saveVoyagesLocal(voyages)

    res.json({ message: 'Voyage deleted' })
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
      const voyagePath = path.join(projectRoot, `public/voyages/${folderName}`)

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
        const photoData: PhotoData = {
          id: index + 1,
          title: file.originalname,
          thumb: thumbUrl,
          full: fullUrl,
          publicId,
          type: file.mimetype.startsWith('image/') ? 'image' : 'video',
          latitude: exifData.latitude,
          longitude: exifData.longitude,
          size: Math.round((file.size / 1024 / 1024) * 100) / 100,
          date: new Date().toLocaleDateString('fr-FR'),
          isDisplayedOnHomePage: false,
          cameraModel: exifData.model,
          largeurPX: exifData.width,
          longueurPX: exifData.height,
          isMain: index === 0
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
  }
}

const saveVoyagesLocal = (data: Voyage[]): void => {
  try {
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2), 'utf-8')
  } catch (err) {
    console.error('Error saving voyages locally:', err)
  }
}
