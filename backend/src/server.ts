import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import type { Application } from 'express'
import multer from 'multer'
import { authRoutes } from './routes/auth.js'
import { settingsRoutes } from './routes/settings.js'
import pool from './db.js'
import { addressesRoutes } from './routes/addresses.js'
import { voyagesRoutes } from './routes/voyages.js'
import { lieuxRoutes } from './routes/lieux.js'
import { paysRoutes } from './routes/pays.js'
import { statsRoutes } from './routes/stats.js'
import { analyticsRoutes } from './routes/analytics.js'
import { verifyToken } from './middleware/auth.js'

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
app.get('/api/photos/:folder', async (req, res) => {
  const { folder } = req.params
  try {
    interface PhotoRow { voyage_folder: string; photo_id: number; title: string; url: string; thumb: string; full: string; type: string; latitude: number; longitude: number; size: number; date: string; time: string | null; publicId: string | null; isDisplayedOnHomePage: boolean; isMain: boolean; cameraModel: string; largeurPX: number; longueurPX: number; sizeLevel: number | null; linked_address_id: number | null; linked_lieu_id: number | null }
    const { rows } = await pool.query<PhotoRow>('SELECT * FROM photos WHERE voyage_folder = $1', [folder])
    if (rows.length === 0) {
      return res.status(404).json({ error: `Photos not found for folder: ${folder}` })
    }
    res.json(rows.map((r) => ({
      id: r.photo_id, title: r.title, url: r.url ?? '', thumb: r.thumb, full: r.full, type: r.type,
      latitude: r.latitude, longitude: r.longitude, size: r.size, date: r.date,
      time: r.time ?? undefined, publicId: r.publicId ?? undefined,
      isDisplayedOnHomePage: r.isDisplayedOnHomePage, isMain: r.isMain,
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
app.patch('/api/voyages/:folder/photos/:photoId/links', verifyToken, async (req, res) => {
  const { folder, photoId } = req.params
  const { linked_address_id, linked_lieu_id } = req.body
  try {
    const { rows } = await pool.query('SELECT id FROM photos WHERE voyage_folder = $1 AND photo_id = $2', [folder, Number(photoId)])
    if (!rows[0]) return res.status(404).json({ error: 'Photo not found' })
    await pool.query(
      'UPDATE photos SET linked_address_id = $1, linked_lieu_id = $2 WHERE voyage_folder = $3 AND photo_id = $4',
      [linked_address_id ?? null, linked_lieu_id ?? null, folder, Number(photoId)]
    )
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

// ─── Stats (protégées) + Analytics (public) ──────────────────────────────────
app.get('/api/stats', verifyToken, statsRoutes.getStats)
app.post('/api/analytics/visit', analyticsRoutes.trackVisit)

// ─── Health check ────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

// ─── Admin notes ─────────────────────────────────────────────────────────────
app.get('/api/admin/notes', verifyToken, settingsRoutes.getNotes)
app.put('/api/admin/notes', verifyToken, settingsRoutes.putNotes)

async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
  )`)
  await pool.query(`CREATE TABLE IF NOT EXISTS page_views (
    id SERIAL PRIMARY KEY,
    path TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`)
  await pool.query(`ALTER TABLE page_views ADD COLUMN IF NOT EXISTS country VARCHAR(100)`)
  await pool.query(`ALTER TABLE page_views ADD COLUMN IF NOT EXISTS city VARCHAR(100)`)
}

initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`)
  })
})
