import express from 'express'
import cors from 'cors'
import type { Application } from 'express'
import dotenv from 'dotenv'
import { v2 as cloudinary } from 'cloudinary'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import { authRoutes } from './routes/auth'
import { addressesRoutes } from './routes/addresses'
import { voyagesRoutes } from './routes/voyages'
import { cloudinaryRouter } from './routes/cloudinary'
import { verifyToken } from './middleware/auth'

dotenv.config()

interface CloudinaryResource {
  public_id: string
  format?: string
  width?: number
  height?: number
  url?: string
  type?: string
  resource_type?: string
}

// Configuration Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
})

const app: Application = express()
const PORT = process.env.PORT || 3001

// Configurer multer pour l'upload des fichiers
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB max
})

// Middleware
app.use(cors())
app.use(express.json({ limit: '50mb' }))
app.use(express.urlencoded({ limit: '50mb', extended: true }))

// Routes publiques

// Ajout de photos à un voyage existant
app.put('/api/voyages/:voyageId/photos/add', verifyToken, upload.array('photos', 100), voyagesRoutes.addPhotosToVoyage)

// Endpoint pour supprimer une photo d'un voyage
app.post('/api/auth/login', authRoutes.login)
app.post('/api/auth/register', authRoutes.register)

// Endpoint pour modifier les métadonnées d'une photo (public)
app.patch('/api/voyages/:folder/photos/:photoId/meta', voyagesRoutes.modifyPhotoMeta)

// Routes publiques
app.get('/api/addresses', addressesRoutes.getAll)
app.get('/api/addresses/:id', addressesRoutes.getById)
app.post('/api/addresses', addressesRoutes.create)

app.get('/api/voyages', voyagesRoutes.getAllVoyagesFromDataVoyages)
app.post('/api/voyages/create', upload.array('photos', 100), voyagesRoutes.createVoyage)
app.post('/api/voyages/photos', upload.array('photos', 100), voyagesRoutes.uploadPhotosAndGenerateDataPhotosJson)
app.get('/api/voyages/by-folder/:folder', voyagesRoutes.getVoyageByFolderFromDataVoyages)
app.get('/api/voyages/:id', voyagesRoutes.getVoyageByIdFromDataVoyages)
app.put('/api/voyages/:id', voyagesRoutes.modifyVoyageInDataVoyages)

// Routes Cloudinary - photos depuis un dossier voyage

// Endpoint pour charger toutes les photos depuis tous les dossiers
app.get('/api/photos/all', voyagesRoutes.loadPhotosFromAllFolders)

// Récupère le dataPhotos.json depuis le fichier local
app.get('/api/photos/:folder', async (req, res) => {
  const { folder } = req.params
  try {
    const projectRoot = path.resolve(process.cwd(), '..')
    const dataPhotosPath = path.join(projectRoot, `public/voyages/${folder}/dataPhotos.json`)
    console.log(`[Photos API] Loading from: ${dataPhotosPath}`)
    if (!fs.existsSync(dataPhotosPath)) {
      return res.status(404).json({
        error: `Photos not found for folder: ${folder}`,
        path: dataPhotosPath
      })
    }
    const data = fs.readFileSync(dataPhotosPath, 'utf-8')
    const photos = JSON.parse(data)
    console.log(`[Photos API] Returning ${photos.length} photos for ${folder}`)
    res.json(photos)
  } catch (error) {
    console.error('Error loading photos:', error)
    res.status(500).json({
      error: 'Failed to load photos',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

// Routes de debug - Inspection Cloudinary
app.get('/api/debug/cloudinary-resources/:folder', async (req, res) => {
  const { folder } = req.params

  try {
    const resources = await cloudinary.api.resources({
      type: 'upload',
      prefix: `photos/voyages/${folder}`,
      max_results: 500
    })

    res.json({
      folder,
      totalResources: resources.resources.length,
      resources: resources.resources.map((r: CloudinaryResource) => ({
        public_id: r.public_id,
        format: r.format,
        width: r.width,
        height: r.height,
        url: r.url
      }))
    })
  } catch (error) {
    console.error('Error fetching Cloudinary resources:', error)
    res.status(500).json({
      error: 'Failed to fetch resources',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

// Routes de debug - Tous les fichiers Cloudinary
app.get('/api/debug/all-cloudinary-resources', async (req, res) => {
  try {
    const resources = await cloudinary.api.resources({
      max_results: 500
    })

    res.json({
      totalResources: resources.resources.length,
      resources: resources.resources.map((r: CloudinaryResource) => ({
        public_id: r.public_id,
        type: r.type,
        resource_type: r.resource_type,
        format: r.format
      }))
    })
  } catch (error) {
    console.error('Error fetching all Cloudinary resources:', error)
    res.status(500).json({
      error: 'Failed to fetch resources',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

// Routes de debug - Vérifier les credentials
app.get('/api/debug/cloudinary-account', async (req, res) => {
  try {
    const account = await cloudinary.api.usage()

    res.json({
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      hasApiKey: !!process.env.CLOUDINARY_API_KEY,
      hasApiSecret: !!process.env.CLOUDINARY_API_SECRET,
      usage: account
    })
  } catch (error) {
    console.error('Error fetching account info:', error)
    res.status(500).json({
      error: 'Failed to fetch account info',
      details: error instanceof Error ? error.message : 'Unknown error',
      cloudName: process.env.CLOUDINARY_CLOUD_NAME
    })
  }
})

// Routes de debug - Trouver les fichiers JSON
app.get('/api/debug/find-json-files', async (req, res) => {
  try {
    const allResources = await cloudinary.api.resources({
      max_results: 500
    })

    const jsonFiles = allResources.resources.filter(
      (r: CloudinaryResource) => r.format === 'json' || r.public_id.endsWith('dataPhotos')
    )

    res.json({
      totalResources: allResources.resources.length,
      jsonFiles: jsonFiles.map((r: CloudinaryResource) => ({
        public_id: r.public_id,
        format: r.format,
        resource_type: r.resource_type,
        type: r.type
      }))
    })
  } catch (error) {
    console.error('Error fetching JSON files:', error)
    res.status(500).json({
      error: 'Failed to fetch JSON files',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

// Routes Cloudinary
app.use('/api/cloudinary', cloudinaryRouter)

// Routes protégées (nécessitent authentification)
app.post('/api/addresses', verifyToken, addressesRoutes.create)
app.put('/api/addresses/:id', verifyToken, addressesRoutes.update)
app.delete('/api/addresses/:id', verifyToken, addressesRoutes.delete)

app.post('/api/voyages/create', verifyToken, upload.array('photos', 100), voyagesRoutes.createVoyage)
app.put('/api/voyages/:id', verifyToken, voyagesRoutes.modifyVoyageInDataVoyages)
app.delete('/api/voyages/:id', verifyToken, voyagesRoutes.deleteVoyage)
app.delete('/api/voyages/:folder/photos/:photoId', voyagesRoutes.deletePhotoFromVoyage)

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`)
})
