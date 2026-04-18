import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import type { Application } from 'express'
import multer from 'multer'
import { authRoutes } from './routes/auth'
import db from './db'
import { addressesRoutes } from './routes/addresses'
import { voyagesRoutes } from './routes/voyages'
import { lieuxRoutes } from './routes/lieux'
import { paysRoutes } from './routes/pays'
import { verifyToken } from './middleware/auth'

const app: Application = express()
const PORT = process.env.PORT || 3001

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB max
})

app.use(cors())
app.use(express.json({ limit: '50mb' }))
app.use(express.urlencoded({ limit: '50mb', extended: true }))

// ─── Auth ────────────────────────────────────────────────────────────────────
app.post('/api/auth/login', authRoutes.login)

// ─── Adresses (lecture publique, écriture protégée) ──────────────────────────
app.get('/api/addresses', addressesRoutes.getAll)
app.get('/api/addresses/:id', addressesRoutes.getById)
app.post('/api/addresses', verifyToken, upload.fields([{ name: 'mainPic', maxCount: 1 }, { name: 'additionalPics', maxCount: 20 }]), addressesRoutes.create)
app.put('/api/addresses/:id', verifyToken, upload.fields([{ name: 'newMainPic', maxCount: 1 }, { name: 'newAdditionalPics', maxCount: 20 }]), addressesRoutes.update)
app.delete('/api/addresses/:id', verifyToken, addressesRoutes.delete)

// ─── Voyages (lecture publique, écriture protégée) ───────────────────────────
app.get('/api/voyages', voyagesRoutes.getAllVoyagesFromDataVoyages)
app.get('/api/voyages/by-folder/:folder', voyagesRoutes.getVoyageByFolderFromDataVoyages)
app.get('/api/voyages/:id', voyagesRoutes.getVoyageByIdFromDataVoyages)
app.post('/api/voyages/create', verifyToken, upload.array('photos', 100), voyagesRoutes.createVoyage)
app.post('/api/voyages/photos', verifyToken, upload.array('photos', 100), voyagesRoutes.uploadPhotosAndGenerateDataPhotosJson)
app.delete('/api/voyages/:id/notes', verifyToken, voyagesRoutes.deleteVoyageNotes)
app.patch('/api/voyages/:id/notes', verifyToken, voyagesRoutes.updateVoyageNotes)
app.put('/api/voyages/:id', verifyToken, voyagesRoutes.modifyVoyageInDataVoyages)
app.delete('/api/voyages/:id', verifyToken, voyagesRoutes.deleteVoyage)

// ─── Photos ──────────────────────────────────────────────────────────────────
app.get('/api/photos/all', voyagesRoutes.loadPhotosFromAllFolders)
app.get('/api/photos/:folder', (req, res) => {
  const { folder } = req.params
  try {
    interface PhotoRow { voyage_folder: string; photo_id: number; title: string; url: string; thumb: string; full: string; type: string; latitude: number; longitude: number; size: number; date: string; time: string | null; publicId: string | null; isDisplayedOnHomePage: number; isMain: number; cameraModel: string; largeurPX: number; longueurPX: number; sizeLevel: number | null; linked_address_id: number | null; linked_lieu_id: number | null }
    const rows = db.prepare('SELECT * FROM photos WHERE voyage_folder = ?').all(folder) as PhotoRow[]
    if (rows.length === 0) {
      return res.status(404).json({ error: `Photos not found for folder: ${folder}` })
    }
    res.json(rows.map((r) => ({
      id: r.photo_id, title: r.title, url: r.url ?? '', thumb: r.thumb, full: r.full, type: r.type,
      latitude: r.latitude, longitude: r.longitude, size: r.size, date: r.date,
      time: r.time ?? undefined, publicId: r.publicId ?? undefined,
      isDisplayedOnHomePage: r.isDisplayedOnHomePage === 1, isMain: r.isMain === 1,
      cameraModel: r.cameraModel, largeurPX: r.largeurPX, longueurPX: r.longueurPX,
      sizeLevel: r.sizeLevel ?? undefined,
      linked_address_id: r.linked_address_id ?? undefined,
      linked_lieu_id: r.linked_lieu_id ?? undefined,
    })))
  } catch (error) {
    res.status(500).json({ error: 'Failed to load photos', details: error instanceof Error ? error.message : 'Unknown error' })
  }
})
app.put('/api/voyages/:voyageId/photos/add', verifyToken, upload.array('photos', 100), voyagesRoutes.addPhotosToVoyage)
app.patch('/api/voyages/:folder/photos/:photoId/meta', verifyToken, voyagesRoutes.modifyPhotoMeta)
app.patch('/api/voyages/:folder/photos/:photoId/links', verifyToken, (req, res) => {
  const { folder, photoId } = req.params
  const { linked_address_id, linked_lieu_id } = req.body
  try {
    const photo = db.prepare('SELECT id FROM photos WHERE voyage_folder = ? AND photo_id = ?').get(folder, Number(photoId))
    if (!photo) return res.status(404).json({ error: 'Photo not found' })
    db.prepare('UPDATE photos SET linked_address_id = ?, linked_lieu_id = ? WHERE voyage_folder = ? AND photo_id = ?')
      .run(linked_address_id ?? null, linked_lieu_id ?? null, folder, Number(photoId))
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: 'Failed to update links', details: error instanceof Error ? error.message : 'Unknown error' })
  }
})
app.delete('/api/voyages/:folder/photos/:photoId', verifyToken, voyagesRoutes.deletePhotoFromVoyage)

// ─── Pays (lecture publique, écriture protégée) ──────────────────────────────
app.get('/api/pays', paysRoutes.getAll)
app.get('/api/pays/:nom', paysRoutes.getByNom)
app.post('/api/pays', verifyToken, paysRoutes.create)
app.put('/api/pays/:id', verifyToken, paysRoutes.update)
app.delete('/api/pays/:id', verifyToken, paysRoutes.delete)

// ─── Lieux (lecture publique, écriture protégée) ─────────────────────────────
app.get('/api/lieux', lieuxRoutes.getAll)
app.get('/api/lieux/:nom', lieuxRoutes.getByNom)
app.post('/api/lieux', verifyToken, upload.fields([{ name: 'mainPic', maxCount: 1 }, { name: 'additionalPics', maxCount: 20 }]), lieuxRoutes.create)
app.put('/api/lieux/:id', verifyToken, upload.fields([{ name: 'newMainPic', maxCount: 1 }, { name: 'newAdditionalPics', maxCount: 20 }]), lieuxRoutes.update)
app.delete('/api/lieux/:id', verifyToken, lieuxRoutes.delete)

// ─── Health check ────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`)
})
