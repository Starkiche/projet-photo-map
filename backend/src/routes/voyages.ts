import { deleteR2ObjectByUrl } from '../lib/storage.js'
import { queueCoverThumbs } from '../lib/coverThumbs.js'
import { gridThumbUrlOf, queueGridThumbs, scheduleAlbumThumbs, type GridThumbRow } from '../lib/gridThumbs.js'
import { parseIds } from '../lib/parseIds.js'
import { isValidPhotoDate, parseLastModified, resolvePhotoDate } from '../lib/photoDate.js'
import { CopyObjectCommand, DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { randomUUID } from 'crypto'
import exifr from 'exifr'
import type { Response } from 'express'
import fs from 'fs'
import path from 'path'
import sharp from 'sharp'
import { fileURLToPath } from 'url'
import pool from '../db.js'
import { recordPhotoDownload } from './photoStats.js'
import type { AuthRequest } from '../middleware/auth.js'
import { canMutate, currentUserId, isOwner, normalizeVisibility, resolveUserIdByUsername, visibilityScope } from '../lib/ownership.js'
import { exceedsTagLimit, MAX_ALBUM_TAGS, sanitizeInterests, sanitizePhotoTags } from '../lib/interests.js'
import { getR2ObjectStart, getUserPhotosUsageMb, r2ObjectSize, signedR2PutUrl } from '../lib/storage.js'
import { SHARP_INPUT } from '../lib/sharpInput.js'
import { scheduleStoredBytesRefresh } from '../lib/storageUsage.js'
import { checkNewAwards } from '../lib/awards.js'
import { restoreChallengePhotos, retireChallengePhotos } from '../lib/challengePhotos.js'
import { ORIGINAL_KEY_SQL, originalKeyOf } from '../lib/photoOriginal.js'
import {
  ALBUM_DOWNLOAD_TTL_SECONDS,
  copyPhotoSourceFile,
  downloadableSource,
  signedSourceUrl,
  SOURCE_KEYS_SQL,
  sourceKeysOf,
  newPhotoSourceKey,
  uploadPhotoSource,
  type PhotoSource
} from '../lib/photoSource.js'
import {
  albumPhotoCeiling,
  albumVisibilityKey,
  allowedPhotoVisibilities,
  applyAlbumVisibilityToPhotos,
  applyPhotoVisibilityToAlbums,
  canBeAlbumCover,
  clampPhotoVisibilitySql,
  isPhotoVisibility,
  publicPhotoSql,
  refreshAlbumCover,
  uploadVisibility,
  visiblePhotoSql
} from '../lib/photoVisibility.js'
import { getPlanLimits, PLAN_LIMITS, PREMIUM_CARD_STYLES } from '../lib/plans.js'
import {
  albumPhotoLimit,
  canViewAlbum,
  canViewAlbumContent,
  getMembership,
  hasMembersOrInvites,
  isContributor,
  memberIds,
  notify
} from '../lib/sharedAlbums.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataRoot = path.resolve(process.cwd())

const RESUME_MAX_LENGTH = 1000
const RESUME_MAX_LINES = 6

const MAX_COUNTRIES = 10
// Designs de carte d'album (livres), choisis album par album (cf. albumCardStyles.ts côté frontend).
// Vidéos d'album compressées dans le navigateur (720p ~2,5 Mbit/s ≈ 20 Mo pour 60 s) ; durée max
// selon l'offre (lib/plans.ts). Taille acceptée : ~0,65 Mo par seconde (2x la normale).
const MAX_VIDEO_BYTES_PER_SECOND = 0.65 * 1024 * 1024
const ALBUM_CARD_STYLES = ['classic', 'leather', 'elastic', 'antique', 'spiral', 'cloth', 'kraft', 'polaroid', 'postcard', 'travelbook', 'magazine']
const MAX_TITLE_LENGTH = 120
// Nombre maximal de photos en vitrine (photos "à la une") en offre gratuite (la limite appliquée
// dépend de l'offre : lib/plans.ts, featuredPhotos).
export const MAX_FEATURED_PHOTOS = 24

// Quota de 10 Go de photos d'albums par utilisateur (voir lib/storage.ts) — vérifié à chaque ajout
// de photo, quel que soit le point d'entrée (création d'album, ajout à un album existant, ou
// l'ancien flux `uploadPhotosAndGenerateDataPhotosJson`). Cible toujours le propriétaire réel de
// l'album (`photos.user_id` à l'insertion), pas forcément la personne qui fait la requête — un
// admin qui ajoute des photos à l'album de quelqu'un d'autre doit être plafonné par LE quota du
// propriétaire de cet album, pas par le sien.
async function checkUserStorageQuota(ownerId: number | null, newFilesBytes: number): Promise<{ error: string } | null> {
  const usedMb = await getUserPhotosUsageMb(ownerId)
  const newFilesMb = newFilesBytes / 1024 / 1024
  // Quota selon l'offre du propriétaire (lib/plans.ts : 10 Go gratuit, 50 Go premium).
  const quotaMb = (await getPlanLimits(ownerId)).storageMb
  if (usedMb + newFilesMb <= quotaMb) return null

  const usedGb = (usedMb / 1024).toFixed(2)
  const remainingGb = Math.max(0, quotaMb - usedMb) / 1024
  return {
    error: `Vous avez atteint votre quota de ${Math.round(quotaMb / 1024)} Go de photos (${usedGb} Go déjà utilisés, ${remainingGb.toFixed(2)} Go restants). Supprimez des photos existantes pour libérer de la place.`
  }
}

// Défense en profondeur : la même limite est déjà appliquée côté formulaire (BaseInputTextarea),
// mais rien n'empêche un appel direct à l'API de la contourner.
function validateResume(resume: string): string | null {
  if (resume.length > RESUME_MAX_LENGTH) {
    return `Le résumé ne peut pas dépasser ${RESUME_MAX_LENGTH} caractères`
  }
  if (resume.split('\n').length > RESUME_MAX_LINES) {
    return `Le résumé ne peut pas dépasser ${RESUME_MAX_LINES} lignes`
  }
  return null
}

console.log('[Voyages] __dirname:', __dirname)
console.log('[Voyages] dataRoot:', dataRoot)

export interface Voyage {
  id: number
  [key: string]: unknown
}

export interface VoyageRow {
  id: number
  folder: string
  title: string
  resume: string | null
  countries: string
  locations: string
  startDate: string | null
  endDate: string | null
  picture: string
  notes: string | null
  day_adresses: string | null
  spine_color: string | null
  photo_sort?: string | null
  spine_pattern: string | null
  card_style: string | null
  tags: string
  user_id: number | null
  visibility: string
  owner_username?: string | null
  photo_count?: string | number
  created_at?: string
  likesDisabled?: boolean
  commentsDisabled?: boolean
  // Album partagé (membres invités, cf. lib/sharedAlbums.ts).
  is_shared?: boolean
  // Miniature de la couverture (lib/coverThumbs.ts) et couverture dont elle provient.
  cover_thumb?: string | null
  cover_thumb_src?: string | null
}

interface PhotoData {
  id: number
  dbId?: number
  title: string
  url: string
  thumb: string
  full: string
  type: 'image' | 'video'
  latitude: number
  longitude: number
  size: number
  date: string
  // Heure de prise de vue "HH:MM:SS" (EXIF ou nom de fichier), si connue.
  takenTime?: string
  publicId?: string
  isDisplayedOnHomePage: boolean
  isMain: boolean
  cameraModel: string
  iso?: number | null
  aperture?: number | null
  shutterSpeed?: number | null
  focalLength?: number | null
  largeurPX: number
  longueurPX: number
  sizeLevel?: number
  visibility?: string
  tags: string[]
  hiddenFromFeed?: boolean
  videoUrl?: string
  duration?: number
  // Fichier d'origine conservé à l'envoi (lib/photoSource.ts).
  source?: PhotoSource | null
  // Album de la photo, quand elle est servie hors de son album (globe, vitrine, « Toutes mes photos »).
  albumFolder?: string
  albumTitle?: string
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
  takenTime?: string | null
  publicId: string | null
  isDisplayedOnHomePage: boolean
  isMain: boolean
  cameraModel: string
  iso: number | null
  aperture: number | null
  shutterSpeed: number | null
  focalLength: number | null
  largeurPX: number
  longueurPX: number
  sizeLevel: number | null
  user_id: number | null
  visibility: string
  displayedOnHomePageAt: string | null
  tags: string[]
  hiddenFromFeed: boolean
  originalPhoto: string | null
  videoUrl: string | null
  videoKey: string | null
  duration: number | null
  source_key: string | null
  source_size: string | null
  source_mime: string | null
  source_name: string | null
  edited_key: string | null
  grid_thumb_key?: string | null
  grid_thumb_src?: string | null
}

// Page « Toutes mes photos » : photos détaillées par appel au plus (getMyPhotosByIds).
const MY_PHOTOS_PAGE_MAX = 300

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

export function rowToVoyage(row: VoyageRow): Voyage {
  return {
    id: row.id,
    folder: row.folder,
    title: row.title,
    ...(row.resume !== null && { resume: row.resume }),
    countries: JSON.parse(row.countries),
    locations: JSON.parse(row.locations),
    ...(row.startDate !== null && { startDate: row.startDate }),
    ...(row.endDate !== null && { endDate: row.endDate }),
    picture: row.picture,
    // Miniature à jour de la couverture (cartes d'albums) ; sinon les cartes prennent `picture`.
    ...(row.cover_thumb && row.cover_thumb_src === row.picture && { coverThumb: row.cover_thumb }),
    ...(row.notes !== null && { notes: JSON.parse(row.notes) }),
    ...(row.day_adresses != null && { dayAdresses: JSON.parse(row.day_adresses) }),
    ...(row.spine_color !== null && { spineColor: row.spine_color }),
    // Tri des photos choisi par le créateur (le même pour tous les visiteurs).
    photoSort: row.photo_sort ?? 'date-asc',
    ...(row.spine_pattern !== null && { spinePattern: row.spine_pattern }),
    ...(row.card_style && { cardStyle: row.card_style }),
    tags: JSON.parse(row.tags),
    visibility: row.visibility,
    ...(row.owner_username && { ownerUsername: row.owner_username }),
    ...(row.photo_count !== undefined && { photoCount: Number(row.photo_count) }),
    ...(row.created_at !== undefined && { createdAt: row.created_at }),
    likesDisabled: row.likesDisabled === true,
    commentsDisabled: row.commentsDisabled === true,
    isShared: row.is_shared === true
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
    type: row.type === 'video' ? 'video' : 'image',
    latitude: row.latitude,
    longitude: row.longitude,
    size: row.size,
    date: row.date,
    ...(row.takenTime && { takenTime: row.takenTime }),
    publicId: row.publicId ?? undefined,
    isDisplayedOnHomePage: row.isDisplayedOnHomePage,
    isMain: row.isMain,
    cameraModel: row.cameraModel,
    iso: row.iso ?? undefined,
    aperture: row.aperture ?? undefined,
    shutterSpeed: row.shutterSpeed ?? undefined,
    focalLength: row.focalLength ?? undefined,
    largeurPX: row.largeurPX,
    longueurPX: row.longueurPX,
    sizeLevel: row.sizeLevel ?? undefined,
    visibility: row.visibility,
    tags: row.tags ?? [],
    ...(row.type === 'video' && row.videoUrl && { videoUrl: row.videoUrl, duration: row.duration ?? undefined }),
    hiddenFromFeed: row.hiddenFromFeed ?? false
  }
}

function decodeFilename(filename: string): string {
  return Buffer.from(filename, 'latin1').toString('utf8')
}

// Date de l'appareil de chaque fichier d'un envoi classique (multer) : champ `fileDates`, tableau JSON
// des `lastModified` du navigateur dans l'ordre des fichiers (cf. lib/photoDate.ts).
function lastModifiedAt(req: AuthRequest, index: number): number | null {
  try {
    const dates: unknown = JSON.parse(String(req.body?.fileDates ?? '[]'))
    return Array.isArray(dates) ? parseLastModified(dates[index]) : null
  } catch {
    return null
  }
}

interface ExifTags {
  latitude: number; longitude: number; model: string; date: string; time: string
  iso: number | null; aperture: number | null; shutterSpeed: number | null; focalLength: number | null
}

async function extractExifData(buffer: Buffer): Promise<ExifTags & { width: number; height: number }> {
  let width = 0, height = 0

  // Dimensions affichées : lues dans l'en-tête de l'image (`metadata()`, sans décoder les pixels) et
  // échangées quand l'orientation EXIF fait pivoter l'image d'un quart de tour (valeurs 5 à 8) —
  // exactement ce que fait `.rotate()` à l'affichage. Une photo dont les pixels sont déjà dans le
  // bon sens a Orientation=1 : rien à échanger. Avant, l'image entière était décodée pour lire ces
  // dimensions : 150 à 600 Mo de mémoire pour une photo de téléphone récent (50 à 200 Mpx), de quoi
  // faire tomber le serveur pendant un envoi.
  try {
    const meta = await sharp(buffer, SHARP_INPUT).metadata()
    const quarterTurn = (meta.orientation ?? 1) >= 5
    width = (quarterTurn ? meta.height : meta.width) ?? 0
    height = (quarterTurn ? meta.width : meta.height) ?? 0
  } catch (error) {
    console.warn('[Voyages] Could not read image dimensions:', error)
  }

  return { ...(await extractExifTags(buffer)), width, height }
}

// GPS, appareil, date et réglages de prise de vue. Le début du fichier suffit (bloc EXIF en tête) :
// pour un envoi direct vers R2, seuls les premiers Ko de l'original sont relus (directUploadRegister).
async function extractExifTags(buffer: Buffer): Promise<ExifTags> {
  let latitude = 0, longitude = 0, model = '', date = '', time = ''
  let iso: number | null = null, aperture: number | null = null
  let shutterSpeed: number | null = null, focalLength: number | null = null

  // GPS/modèle/date : exifr plutôt qu'exif-parser (abandonné depuis 2016) — support de formats
  // bien plus large (JPEG, TIFF, PNG, WebP, HEIC/HEIF si le décodage pixel est disponible...) et
  // maintenu activement. Le signe des coordonnées GPS (N/S, E/W) est calculé correctement par
  // exifr.gps(), vérifié ici contre exif-parser sur un fichier réel : résultats identiques.
  try {
    const gps = await exifr.gps(buffer)
    // Certains téléphones (observé sur Samsung) écrivent un bloc GPS EXIF même quand la
    // localisation était désactivée à la prise de vue : la structure existe mais les valeurs sont
    // absentes, et exifr.gps() renvoie alors { latitude: NaN, longitude: NaN } plutôt que null —
    // un objet "vérité" qui passait le `if (gps)` et propageait NaN jusqu'en base (silencieusement
    // sérialisé en `null` par JSON.stringify, ce qui cassait la détection "a une localisation" de
    // certains filtres frontend, ex: `photo.latitude !== 0` reste vrai quand latitude vaut `null`).
    if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)) {
      latitude = gps.latitude
      longitude = gps.longitude
    }

    const tags = await exifr.parse(buffer, {
      pick: ['Model', 'DateTimeOriginal', 'CreateDate', 'ISO', 'FNumber', 'ExposureTime', 'FocalLengthIn35mmFormat', 'FocalLength']
    })
    model = tags?.Model || 'Unknown'
    const exifDate: unknown = tags?.DateTimeOriginal ?? tags?.CreateDate
    if (exifDate instanceof Date) {
      const dd = String(exifDate.getDate()).padStart(2, '0')
      const mm = String(exifDate.getMonth() + 1).padStart(2, '0')
      const yyyy = exifDate.getFullYear()
      date = `${yyyy}-${mm}-${dd}`
      // Heure de prise de vue (heure de l'appareil) : ordre des photos d'un même jour.
      const pad = (n: number) => String(n).padStart(2, '0')
      time = `${pad(exifDate.getHours())}:${pad(exifDate.getMinutes())}:${pad(exifDate.getSeconds())}`
    }

    // Mêmes gardes anti-NaN/valeur absurde que pour le GPS ci-dessus — un tag EXIF mal formé chez
    // certains appareils peut produire NaN plutôt que d'être simplement absent.
    if (Number.isFinite(tags?.ISO)) iso = Math.round(tags.ISO)
    if (Number.isFinite(tags?.FNumber)) aperture = tags.FNumber
    if (Number.isFinite(tags?.ExposureTime)) shutterSpeed = tags.ExposureTime
    // Focale équivalente 35mm préférée à la focale brute quand disponible : comparable entre
    // appareils à capteurs de tailles différentes (un critère "grand-angle/télé" cohérent).
    if (Number.isFinite(tags?.FocalLengthIn35mmFormat)) focalLength = tags.FocalLengthIn35mmFormat
    else if (Number.isFinite(tags?.FocalLength)) focalLength = tags.FocalLength
  } catch (error) {
    console.warn('[Voyages] Could not extract EXIF data:', error)
  }

  return { latitude, longitude, model, date, time, iso, aperture, shutterSpeed, focalLength }
}

// `maxSide` : grand côté maximal, selon l'offre de celui qui envoie (lib/plans.ts : 1400 / 2560 px).
async function resizeAndUploadToR2(buffer: Buffer, folder: string, filename: string, maxSide = PLAN_LIMITS.free.photoMaxSide): Promise<{ key: string; url: string }> {
  console.log(`[Voyages] 🗜️ Resize ${filename} (${(buffer.length / 1024 / 1024).toFixed(1)} MB)...`)
  // `effort: 2` (4 par défaut) : encodage nettement plus rapide sur la petite instance de prod, pour
  // des fichiers à peine plus lourds à qualité égale.
  const resized = await sharp(buffer, SHARP_INPUT)
    .rotate()
    .resize(maxSide, maxSide, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82, effort: 2 })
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

// Photo que le serveur n'a pas pu traiter (format non décodable, R2 indisponible…) : renvoyée au
// navigateur, qui le dit au lieu d'annoncer un succès. HEIC : sharp ne décode pas le HEVC.
export interface SkippedUpload {
  name: string
  reason: string
}
const isHeicUpload = (file: Express.Multer.File) => /hei[cf]/i.test(file.mimetype) || /\.hei[cf]$/i.test(file.originalname)
const skippedUpload = (file: Express.Multer.File): SkippedUpload => ({
  name: decodeFilename(file.originalname),
  reason: isHeicUpload(file) ? 'format HEIC (iPhone) non pris en charge' : 'fichier illisible ou envoi interrompu'
})
const skippedUploadsMessage = (skipped: SkippedUpload[]) =>
  `Aucune photo n'a pu être ajoutée (${[...new Set(skipped.map((s) => s.reason))].join(', ')}).`

// Photo envoyée : version d'affichage (WebP réduit) et fichier d'origine tel quel
// (lib/photoSource.ts), envoyés en même temps sur R2 (l'original ne dépend pas de la réduction). Un
// échec de l'original n'empêche pas la photo : elle sera sans original.
async function storeUploadedPhoto(file: Express.Multer.File, folder: string, maxSide: number): Promise<{ key: string; url: string; source: PhotoSource | null }> {
  const [display, source] = await Promise.allSettled([
    resizeAndUploadToR2(file.buffer, folder, file.originalname, maxSide),
    uploadPhotoSource(file.buffer, folder, decodeFilename(file.originalname), file.mimetype)
  ])
  if (display.status === 'rejected') {
    // Photo refusée : son original, envoyé en parallèle, ne doit pas rester orphelin sur R2.
    if (source.status === 'fulfilled') await deleteFromR2(source.value.key).catch(() => undefined)
    throw display.reason
  }
  if (source.status === 'rejected') console.error(`[Voyages] ⚠️ Original non conservé pour ${file.originalname}:`, source.reason)
  scheduleStoredBytesRefresh()
  return { ...display.value, source: source.status === 'fulfilled' ? source.value : null }
}

// Envoi direct navigateur → R2 (directUploadUrls puis directUploadRegister) : le navigateur réduit
// lui-même la photo et envoie la version d'affichage et l'original sur R2 avec des liens signés ; le
// serveur ne voit passer que les informations des photos. Plus rapide (pas de double transfert, pas
// de traitement d'image sur la petite instance de prod) et sans risque mémoire.
// Suppression d'un album : fichiers effacés du stockage par paquets de cette taille.
const R2_DELETE_CONCURRENCY = 8
const DIRECT_UPLOAD_MAX_FILES = 10
const DIRECT_UPLOAD_URL_TTL_SECONDS = 30 * 60
const DIRECT_UPLOAD_MAX_BYTES = 100 * 1024 * 1024 // comme la limite de multer
// Début de l'original relu pour les EXIF (bloc EXIF en tête de fichier, 64 Ko au plus en JPEG).
const DIRECT_UPLOAD_EXIF_BYTES = 256 * 1024
const DISPLAY_EXTENSIONS: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg' }
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Album auquel l'utilisateur peut ajouter des photos (créateur, membre d'un album partagé), ou null
// avec la réponse d'erreur déjà envoyée.
async function contributableAlbum(req: AuthRequest, res: Response): Promise<VoyageRow | null> {
  const voyageId = parseInt(req.params.voyageId)
  const { rows } = voyageId ? await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [voyageId]) : { rows: [] }
  if (!rows[0]) {
    res.status(404).json({ error: 'Voyage not found' })
    return null
  }
  if (!(await isContributor(rows[0], req))) {
    res.status(403).json({ error: 'Not allowed to modify this voyage' })
    return null
  }
  return rows[0]
}

// Limite de photos par album et quota de stockage de celui qui envoie, pour `count` photos de plus
// pesant `bytes` : message d'erreur, ou null si l'envoi est possible.
async function addPhotosLimitError(voyage: VoyageRow, uploaderId: number | null, count: number, bytes: number): Promise<{ error: string; reason?: string } | null> {
  const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*) AS count FROM photos WHERE voyage_folder = $1', [voyage.folder])
  const existing = Number(rows[0]?.count ?? 0)
  const limit = await albumPhotoLimit(voyage)
  if (existing + count > limit) return { error: `Maximum ${limit} photos par album (${existing} déjà présentes)` }
  const quotaError = await checkUserStorageQuota(uploaderId, bytes)
  return quotaError ? { ...quotaError, reason: 'storage_quota_exceeded' } : null
}

// Fin d'un ajout de photos à un album existant (envoi classique ou direct vers R2) : insertion en
// base, couverture si l'album n'en a pas, badges vérifiés sans bloquer la réponse. Renvoie le
// nombre total de photos de l'album.
// `requestedVisibility` : visibilité choisie avant l'envoi (facultative), ramenée à ce que l'album autorise.
async function saveAddedPhotos(voyage: VoyageRow, newPhotos: PhotoData[], uploaderId: number | null, requestedVisibility?: unknown): Promise<number> {
  await insertPhotosToDb(newPhotos, voyage.folder, uploaderId, albumVisibilityKey(voyage), requestedVisibility)

  // Album sans couverture : la première photo possible (aussi ouverte que l'album) la devient.
  if (!voyage.picture && newPhotos.length > 0) voyage.picture = await refreshAlbumCover(voyage.folder)

  const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*) AS count FROM photos WHERE voyage_folder = $1', [voyage.folder])
  // Nouveau badge (albums, photos géolocalisées) : notifié, sans bloquer la réponse
  void checkNewAwards(uploaderId)
  return Number(rows[0]?.count ?? 0)
}

// Original et version retouchée pleine résolution copiés avec la photo (copie vers un album,
// duplication). Les clés créées sont ajoutées à `copiedKeys` (supprimées si la suite échoue).
async function copySourceFiles(p: PhotoRow, targetFolder: string, copiedKeys: string[]): Promise<{ source: string | null; edited: string | null }> {
  const source = p.source_key ? await copyPhotoSourceFile(p.source_key, targetFolder) : null
  if (source) copiedKeys.push(source)
  const edited = p.edited_key ? await copyPhotoSourceFile(p.edited_key, targetFolder) : null
  if (edited) copiedKeys.push(edited)
  return { source, edited }
}

async function deleteFromR2(key: string): Promise<void> {
  await r2Client.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key }))
}

// Copie côté R2 (sans re-télécharger) d'une photo vers le dossier d'un autre album — utilisée par
// "Copier vers un autre album" : chaque copie a son propre fichier, pour que supprimer l'original
// (qui efface son objet R2, cf. deletePhotoFromVoyage) ne casse pas la copie.
// Fichiers d'une photo copiée vers un autre album (WebP, vidéo, original et version retouchée).
interface CopiedPhotoFiles {
  key: string | null
  url: string
  video?: { key: string; url: string }
  files?: { source: string | null; edited: string | null }
}

async function copyR2Photo(sourceKey: string, targetFolder: string): Promise<{ key: string; url: string }> {
  const bucket = process.env.R2_BUCKET_NAME!
  const ext = /\.(\w+)$/.exec(sourceKey)?.[1] ?? 'webp'
  const key = `photos/voyages/${targetFolder}/${randomUUID()}.${ext}`
  const encodedSource = sourceKey.split('/').map(encodeURIComponent).join('/')
  await r2Client.send(new CopyObjectCommand({ Bucket: bucket, Key: key, CopySource: `${bucket}/${encodedSource}` }))
  return { key, url: `${process.env.R2_PUBLIC_URL}/${key}` }
}

// Nouvelles photos : elles prennent la visibilité de leur album (album public → publiques, abonnés →
// abonnés, privé → privées), cf. lib/photoVisibility.ts.
async function insertPhotosToDb(
  photos: PhotoData[],
  voyageFolder: string,
  ownerId: number | null,
  albumVisibility: string,
  requestedVisibility?: unknown
): Promise<void> {
  const visibility = uploadVisibility(requestedVisibility, albumVisibility)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Les nouvelles photos s'ajoutent à la fin de l'ordre d'affichage existant (jamais au début),
    // pour ne pas bousculer un ordre déjà personnalisé par le propriétaire de l'album.
    const { rows: maxOrderRows } = await client.query<{ max: number | null }>(
      'SELECT MAX("displayOrder") AS max FROM photos WHERE voyage_folder = $1', [voyageFolder]
    )
    let nextOrder = (maxOrderRows[0]?.max ?? -1) + 1
    for (const p of photos) {
      await client.query(
        `INSERT INTO photos
          (voyage_folder, photo_id, title, url, thumb, "full", type, latitude, longitude,
           size, date, "publicId", "isDisplayedOnHomePage", "isMain",
           "cameraModel", "iso", "aperture", "shutterSpeed", "focalLength",
           "largeurPX", "longueurPX", "sizeLevel", user_id, visibility, "displayOrder", "takenTime",
           source_key, source_size, source_mime, source_name)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30)
         ON CONFLICT (voyage_folder, photo_id) DO UPDATE SET
           title = EXCLUDED.title, url = EXCLUDED.url, thumb = EXCLUDED.thumb,
           "full" = EXCLUDED."full", latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude,
           size = EXCLUDED.size, date = EXCLUDED.date,
           "publicId" = EXCLUDED."publicId", "isDisplayedOnHomePage" = EXCLUDED."isDisplayedOnHomePage",
           "isMain" = EXCLUDED."isMain", "cameraModel" = EXCLUDED."cameraModel",
           "iso" = EXCLUDED."iso", "aperture" = EXCLUDED."aperture",
           "shutterSpeed" = EXCLUDED."shutterSpeed", "focalLength" = EXCLUDED."focalLength",
           "largeurPX" = EXCLUDED."largeurPX", "longueurPX" = EXCLUDED."longueurPX",
           "sizeLevel" = EXCLUDED."sizeLevel", "takenTime" = EXCLUDED."takenTime",
           source_key = EXCLUDED.source_key, source_size = EXCLUDED.source_size,
           source_mime = EXCLUDED.source_mime, source_name = EXCLUDED.source_name`,
        [voyageFolder, p.id, p.title, p.url ?? '', p.thumb, p.full, p.type,
         p.latitude, p.longitude, p.size, p.date, p.publicId ?? null,
         p.isDisplayedOnHomePage, p.isMain,
         p.cameraModel, p.iso ?? null, p.aperture ?? null, p.shutterSpeed ?? null, p.focalLength ?? null,
         p.largeurPX, p.longueurPX, p.sizeLevel ?? 1,
         ownerId, visibility, nextOrder, p.takenTime ?? null,
         p.source?.key ?? null, p.source?.size ?? null, p.source?.mime ?? null, p.source?.name ?? null]
      )
      nextOrder++
    }
    await client.query('COMMIT')
    scheduleAlbumThumbs(voyageFolder)
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  } finally {
    client.release()
  }
}

// Albums d'un profil : les siens et les albums partagés dont il est membre, avec les règles de
// visibilité (abonnés = abonnés du créateur ou d'un membre ; membres et invités voient toujours).
async function albumListScope(req: AuthRequest, targetUserId: number | null): Promise<{ where: string; params: unknown[] }> {
  if (targetUserId === null) {
    const scope = await visibilityScope(req, null)
    return { where: scope.where.replace(/\bvisibility\b/g, 'voyages.visibility').replace(/\buser_id\b/g, 'voyages.user_id'), params: scope.params }
  }
  const memberOf = `(voyages.user_id = $1 OR voyages.id IN (SELECT voyage_id FROM voyage_members WHERE user_id = $1 AND status = 'accepted'))`
  const viewerId = currentUserId(req)
  if (viewerId === targetUserId) return { where: memberOf, params: [targetUserId] }
  return {
    where: `${memberOf} AND (
      voyages.visibility = 'public'
      OR voyages.user_id = $2
      OR voyages.id IN (SELECT voyage_id FROM voyage_members WHERE user_id = $2)
      OR (voyages.visibility = 'followers' AND (
            voyages.user_id IN (SELECT followed_id FROM follows WHERE follower_id = $2)
         OR voyages.id IN (SELECT m.voyage_id FROM voyage_members m
                             JOIN follows f ON f.followed_id = m.user_id AND f.follower_id = $2
                            WHERE m.status = 'accepted'))))`,
    params: [targetUserId, viewerId]
  }
}

// Suppression d'une photo et de tous ses fichiers R2 (version affichée, vidéo, original, source et
// retouche), retrait du défi, puis nouvelle couverture si c'était celle de l'album. Renvoie la
// couverture de l'album après suppression. Utilisée par deletePhotoFromVoyage et par la modération
// (routes/photoReports.ts) : les droits sont vérifiés par l'appelant.
async function deletePhotoAndFiles(photo: PhotoRow): Promise<string> {
  const folder = photo.voyage_folder
  if (photo.publicId) {
    try {
      await deleteFromR2(photo.publicId)
      console.log(`[Voyages] ✅ Deleted photo from R2: ${photo.publicId}`)
    } catch (error) {
      console.error(`[Voyages] ⚠️ Error deleting photo from R2: ${photo.publicId}`, error)
    }
  }
  if (photo.videoKey) await deleteFromR2(photo.videoKey).catch((e) => console.error('[Voyages] ⚠️ Error deleting video from R2:', photo.videoKey, e))
  // Photo retouchée : son original part avec elle.
  const originalKey = originalKeyOf(photo.originalPhoto)
  if (originalKey) await deleteFromR2(originalKey).catch((e) => console.error('[Voyages] ⚠️ Error deleting original from R2:', originalKey, e))
  // Fichier d'origine et version retouchée pleine résolution (lib/photoSource.ts).
  for (const key of sourceKeysOf(photo)) await deleteFromR2(key).catch((e) => console.error('[Voyages] ⚠️ Error deleting source from R2:', key, e))
  // Photo tirée pour le défi : retirée (à minuit pour le défi du jour), cf. lib/challengePhotos.ts.
  await retireChallengePhotos({ photoIds: [photo.id] })
  await pool.query('DELETE FROM photos WHERE id = $1', [photo.id])
  console.log(`[Voyages] ✅ Deleted photo ${photo.photo_id} from DB (${folder})`)
  // Couverture supprimée : la première photo restante possible la remplace (comme au déplacement).
  return refreshAlbumCover(folder)
}

// Suppression par id technique (modération admin), sans contrôle de droits. `null` : photo introuvable.
export async function deletePhotoById(id: number): Promise<{ folder: string; picture: string } | null> {
  const { rows } = await pool.query<PhotoRow>('SELECT * FROM photos WHERE id = $1', [id])
  if (!rows[0]) return null
  const picture = await deletePhotoAndFiles(rows[0])
  return { folder: rows[0].voyage_folder, picture }
}

export const voyagesRoutes = {
  // Originaux d'un album, pour le ZIP construit par le navigateur (useAlbumZipDownload.ts) : nom,
  // taille et lien de téléchargement direct (R2) de chacun, dans l'ordre de l'album. Réservé au
  // créateur et aux membres d'un album partagé. Vidéos exclues ; photos privées des autres membres
  // exclues (seul leur auteur les voit) ; photos sans original (envoyées avant leur conservation) :
  // seulement comptées (`missing`).
  albumOriginals: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { rows } = await pool.query<{ id: number; folder: string; title: string; user_id: number | null; visibility: string; is_shared: boolean }>(
        'SELECT id, folder, title, user_id, visibility, is_shared FROM voyages WHERE folder = $1',
        [req.params.folder]
      )
      if (!rows[0] || !(await isContributor(rows[0], req))) {
        res.status(404).json({ error: 'Album introuvable' })
        return
      }
      const { rows: photos } = await pool.query<{
        title: string | null
        source_key: string | null
        source_name: string | null
        source_size: string | null
        edited_key: string | null
      }>(
        `SELECT title, source_key, source_name, source_size, edited_key FROM photos
          WHERE voyage_folder = $1 AND type = 'image' AND (visibility IN ('public', 'followers') OR user_id = $2)
          ORDER BY "displayOrder" ASC, id ASC`,
        [rows[0].folder, currentUserId(req)]
      )
      const files: { name: string; size: number | null; url: string }[] = []
      let missing = 0
      for (const photo of photos) {
        const source = downloadableSource(photo)
        if (!source) {
          missing++
          continue
        }
        files.push({ name: source.fileName, size: source.size, url: await signedSourceUrl(source.key, source.fileName, ALBUM_DOWNLOAD_TTL_SECONDS) })
      }
      res.json({ title: rows[0].title, files, missing })
    } catch (error) {
      res.status(500).json({ error: 'Impossible de préparer le téléchargement', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Lien de téléchargement direct de l'original d'une photo (bouton « Télécharger » du visualiseur),
  // mêmes droits que l'affichage. `url: null` : pas d'original (photo plus ancienne, vidéo) — le
  // téléchargement passe alors par downloadPhoto.
  photoDownloadLink: async (req: AuthRequest, res: Response): Promise<void> => {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid photo id' })
      return
    }
    try {
      const { rows } = await pool.query<{
        title: string | null
        type: string
        source_key: string | null
        source_name: string | null
        source_size: string | null
        edited_key: string | null
      }>('SELECT title, type, source_key, source_name, source_size, edited_key FROM photos WHERE id = $1', [id])
      const row = rows[0]
      if (!row || !(await canViewAlbumContent('photo', id, req))) {
        res.status(404).json({ error: 'Photo not found' })
        return
      }
      // Clic sur « Télécharger » (downloadPhotoFile passe toujours par ici) : compté, hors propriétaire.
      await recordPhotoDownload(id, currentUserId(req))
      const source = row.type === 'image' ? downloadableSource(row) : null
      if (!source) {
        res.json({ url: null })
        return
      }
      res.json({ url: await signedSourceUrl(source.key, source.fileName), fileName: source.fileName })
    } catch (error) {
      res.status(500).json({ error: 'Failed to prepare download', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Téléchargement d'une photo (bouton "Télécharger" du visualiseur). Les images sont servies par
  // R2 sans en-têtes CORS : le navigateur ne peut ni les récupérer pour en faire un fichier, ni
  // honorer un lien `download` vers une autre origine (il ouvrirait juste l'image). Cette route les
  // relaie en pièce jointe, avec la même règle de visibilité que l'affichage (canView).
  downloadPhoto: async (req: AuthRequest, res: Response): Promise<void> => {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid photo id' })
      return
    }
    try {
      const { rows } = await pool.query<{
        url: string | null
        full: string | null
        title: string | null
        visibility: string
        user_id: number | null
        type: string
        videoUrl: string | null
        source_key: string | null
        source_name: string | null
        source_size: string | null
        edited_key: string | null
      }>('SELECT url, "full", title, visibility, user_id, type, "videoUrl", source_key, source_name, source_size, edited_key FROM photos WHERE id = $1', [id])
      const row = rows[0]
      // 404 aussi quand la photo existe mais n'est pas visible : ne pas révéler son existence.
      // Album ET photo (visibilité photo par photo), jamais la seule ligne de la photo.
      if (!row || !(await canViewAlbumContent('photo', id, req))) {
        res.status(404).json({ error: 'Photo not found' })
        return
      }
      // Vidéo : le MP4 tel quel (déjà compressé, lisible partout).
      if (row.type === 'video' && row.videoUrl) {
        const upstreamVideo = await fetch(row.videoUrl)
        if (!upstreamVideo.ok) {
          res.status(502).json({ error: 'Failed to fetch video' })
          return
        }
        const videoName = `${(row.title || `video-${id}`).replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120) || `video-${id}`}.mp4`
        res.setHeader('Content-Type', 'video/mp4')
        res.setHeader('Content-Disposition', `attachment; filename="${videoName.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(videoName)}`)
        res.send(Buffer.from(await upstreamVideo.arrayBuffer()))
        return
      }
      // `?quality=source` (photo reprise pour une couverture / photo de profil, à recadrer) : l'original
      // (ou sa version retouchée) plutôt que la version d'affichage (1400 px en gratuit), plafonné à
      // 3200 px. Sans original, ou s'il est illisible : la version d'affichage, comme d'habitude.
      let jpeg: Buffer | null = null
      const original = req.query.quality === 'source' && row.type === 'image' ? downloadableSource(row) : null
      if (original) {
        try {
          const upstreamSource = await fetch(await signedSourceUrl(original.key, original.fileName))
          if (upstreamSource.ok) {
            jpeg = await sharp(Buffer.from(await upstreamSource.arrayBuffer()), SHARP_INPUT)
              .rotate()
              .resize(3200, 3200, { fit: 'inside', withoutEnlargement: true })
              .jpeg({ quality: 90, mozjpeg: true })
              .toBuffer()
          }
        } catch (sourceError) {
          console.warn('[Voyages] Original illisible, version d\'affichage servie :', sourceError)
        }
      }
      if (!jpeg) {
        const sourceUrl = row.url || row.full
        if (!sourceUrl) {
          res.status(404).json({ error: 'Photo not found' })
          return
        }
        const upstream = await fetch(sourceUrl)
        if (!upstream.ok) {
          res.status(502).json({ error: 'Failed to fetch photo' })
          return
        }
        // Stockée en WebP (format web, mal géré par certaines galeries/logiciels photo) : convertie
        // à la volée en JPEG, le format photo universel. Même résolution que la version stockée.
        jpeg = await sharp(Buffer.from(await upstream.arrayBuffer()), SHARP_INPUT)
          .jpeg({ quality: 92, mozjpeg: true })
          .toBuffer()
      }
      // Nom lisible tiré du titre (souvent le nom du fichier d'origine), extension .jpg.
      const baseName = (row.title || `photo-${id}`).replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120) || `photo-${id}`
      const fileName = `${baseName}.jpg`
      const asciiName = fileName.replace(/[^\x20-\x7e]/g, '_')
      res.setHeader('Content-Type', 'image/jpeg')
      res.setHeader('Content-Disposition', `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`)
      res.send(jpeg)
    } catch (error) {
      res.status(500).json({ error: 'Failed to download photo', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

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
      // Ajouter des photos reste réservé au propriétaire (et aux membres d'un album partagé), même pour
      // un admin — contrairement aux suppressions (canMutate), ouvertes à la modération admin.
      if (!(await isContributor(voyageRows[0], req))) {
        res.status(403).json({ error: 'Not allowed to modify this voyage' })
        return
      }
      const folderName = voyageRows[0].folder

      // Limite de photos par album (300), vérifiée sur l'album entier, pas seulement sur ce lot. Pas
      // de limite de taille par album : seul compte le quota de stockage de l'utilisateur (10 Go).
      const { rows: statsRows } = await pool.query<{ count: string }>(
        'SELECT COUNT(*) as count FROM photos WHERE voyage_folder = $1',
        [folderName]
      )
      const existingPhotosCount = parseInt(statsRows[0]!.count, 10)

      const photoLimit = await albumPhotoLimit(voyageRows[0])
      if (existingPhotosCount + files.length > photoLimit) {
        res.status(400).json({ error: `Maximum ${photoLimit} photos par album (${existingPhotosCount} déjà présentes)` })
        return
      }
      const newFilesSizeBytes = files.reduce((sum, f) => sum + f.size, 0)
      // Les photos appartiennent à celui qui les ajoute (membre d'un album partagé compris) : son quota.
      const uploaderId = currentUserId(req)
      const quotaError = await checkUserStorageQuota(uploaderId, newFilesSizeBytes)
      if (quotaError) {
        res.status(400).json({ ...quotaError, reason: 'storage_quota_exceeded' })
        return
      }

      const { rows: maxIdRows } = await pool.query<{ maxid: number | null }>(
        'SELECT MAX(photo_id) as maxid FROM photos WHERE voyage_folder = $1', [folderName]
      )
      let maxId = maxIdRows[0].maxid ?? 0
      // Taille d'affichage selon l'offre : lue une fois pour tout le lot.
      const maxSide = (await getPlanLimits(uploaderId)).photoMaxSide

      const newPhotos: PhotoData[] = []
      const skipped: SkippedUpload[] = []
      for (const file of files) {
        const exifData = await extractExifData(file.buffer)
        let photoKey = '', photoUrl = ''
        let photoSource: PhotoSource | null = null
        try {
          const uploadResult = await storeUploadedPhoto(file, folderName, maxSide)
          photoKey = uploadResult.key
          photoUrl = uploadResult.url
          photoSource = uploadResult.source
        } catch (uploadError) {
          console.error(`[Voyages] Error uploading ${file.originalname}:`, uploadError)
          skipped.push(skippedUpload(file))
          continue
        }
        const photoDate = resolvePhotoDate(exifData, decodeFilename(file.originalname), lastModifiedAt(req, files.indexOf(file)))
        newPhotos.push({
          id: ++maxId,
          title: decodeFilename(file.originalname),
          url: photoUrl, thumb: '', full: '', publicId: photoKey, source: photoSource, type: 'image',
          latitude: exifData.latitude, longitude: exifData.longitude,
          size: Math.round((file.size / 1024 / 1024) * 100) / 100,
          date: photoDate.date,
          takenTime: photoDate.takenTime,
          isDisplayedOnHomePage: false, tags: [],
          cameraModel: exifData.model, largeurPX: exifData.width, longueurPX: exifData.height,
          iso: exifData.iso, aperture: exifData.aperture,
          shutterSpeed: exifData.shutterSpeed, focalLength: exifData.focalLength,
          isMain: false, sizeLevel: 3
        })
      }

      if (newPhotos.length === 0) {
        res.status(422).json({ error: skippedUploadsMessage(skipped), skipped })
        return
      }
      const totalPhotos = await saveAddedPhotos(voyageRows[0], newPhotos, uploaderId, req.body?.visibility)
      res.status(201).json({
        message: 'Photos added to voyage', voyageId,
        photosCount: newPhotos.length, totalPhotos, photos: newPhotos, skipped
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error adding photos to voyage: ${errorMessage}`)
      res.status(500).json({ error: `Failed to add photos: ${errorMessage}` })
    }
  },

  // Envoi direct, étape 1 : liens d'envoi signés (version d'affichage + original) pour un lot de
  // photos déjà réduites par le navigateur. Limite de l'album et quota vérifiés dès maintenant, sur la
  // taille des originaux annoncée, pour ne rien envoyer inutilement (revérifiés à l'enregistrement).
  directUploadUrls: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const files = Array.isArray(req.body?.files) ? (req.body.files as unknown[]) : []
      if (files.length === 0 || files.length > DIRECT_UPLOAD_MAX_FILES) {
        res.status(400).json({ error: `Entre 1 et ${DIRECT_UPLOAD_MAX_FILES} photos par envoi` })
        return
      }
      const parsed: { name: string; size: number; mime: string; displayType: string }[] = []
      for (const raw of files) {
        const f = raw as Record<string, unknown>
        const size = Number(f?.size)
        if (
          typeof f?.name !== 'string' || !f.name || f.name.length > 255 ||
          !Number.isFinite(size) || size <= 0 || size > DIRECT_UPLOAD_MAX_BYTES ||
          typeof f.displayType !== 'string' || !DISPLAY_EXTENSIONS[f.displayType]
        ) {
          res.status(400).json({ error: 'Photo invalide' })
          return
        }
        const mime = typeof f.mime === 'string' && /^[\w.+-]+\/[\w.+-]+$/.test(f.mime) ? f.mime : 'application/octet-stream'
        parsed.push({ name: f.name, size, mime, displayType: f.displayType })
      }

      const voyage = await contributableAlbum(req, res)
      if (!voyage) return
      const uploaderId = currentUserId(req)
      const limitError = await addPhotosLimitError(voyage, uploaderId, parsed.length, parsed.reduce((sum, f) => sum + f.size, 0))
      if (limitError) {
        res.status(400).json(limitError)
        return
      }

      const uploads = await Promise.all(
        parsed.map(async (f) => {
          const displayKey = `photos/voyages/${voyage.folder}/${randomUUID()}.${DISPLAY_EXTENSIONS[f.displayType]}`
          const sourceKey = newPhotoSourceKey(voyage.folder, f.name, f.mime)
          return {
            displayKey,
            displayUploadUrl: await signedR2PutUrl(displayKey, f.displayType, DIRECT_UPLOAD_URL_TTL_SECONDS),
            sourceKey,
            sourceContentType: f.mime,
            sourceUploadUrl: await signedR2PutUrl(sourceKey, f.mime, DIRECT_UPLOAD_URL_TTL_SECONDS)
          }
        })
      )
      res.json({ uploads })
    } catch (error) {
      res.status(500).json({ error: 'Failed to prepare upload', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  },

  // Envoi direct, étape 2 : enregistre les photos dont les fichiers sont bien arrivés sur R2. Les
  // clés doivent être celles d'un envoi vers cet album (préfixe du dossier), jamais déjà utilisées.
  // Tailles réelles lues sur R2 (quota), EXIF lus au début de l'original, dimensions fournies par le
  // navigateur (celles de l'image qu'il a réduite, orientation appliquée).
  directUploadRegister: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const items = Array.isArray(req.body?.photos) ? (req.body.photos as Record<string, unknown>[]) : []
      if (items.length === 0 || items.length > DIRECT_UPLOAD_MAX_FILES) {
        res.status(400).json({ error: `Entre 1 et ${DIRECT_UPLOAD_MAX_FILES} photos par envoi` })
        return
      }
      const voyage = await contributableAlbum(req, res)
      if (!voyage) return
      const uploaderId = currentUserId(req)
      const prefix = `photos/voyages/${escapeRegExp(voyage.folder)}/`
      const displayRe = new RegExp(`^${prefix}[0-9a-f-]{36}\\.(webp|jpg)$`)
      const sourceRe = new RegExp(`^${prefix}originals/[0-9a-f-]{36}\\.[a-z0-9]{2,5}$`)
      const isDim = (v: unknown) => Number.isInteger(v) && (v as number) > 0 && (v as number) <= 30000

      const skipped: (SkippedUpload & { displayKey?: string })[] = []
      const valid = items.filter((it) => {
        const ok =
          typeof it.displayKey === 'string' && displayRe.test(it.displayKey) &&
          (it.sourceKey == null || (typeof it.sourceKey === 'string' && sourceRe.test(it.sourceKey))) &&
          typeof it.name === 'string' && !!it.name && isDim(it.width) && isDim(it.height)
        if (!ok) skipped.push({ name: typeof it.name === 'string' ? it.name : '?', reason: 'envoi invalide' })
        return ok
      }) as { displayKey: string; sourceKey?: string | null; name: string; mime?: string; width: number; height: number; lastModified?: unknown }[]

      // Une clé déjà rattachée à une photo ne peut pas être réenregistrée (photo d'un autre membre…).
      const { rows: used } = await pool.query<{ key: string }>(
        `SELECT "publicId" AS key FROM photos WHERE "publicId" = ANY($1) UNION SELECT source_key FROM photos WHERE source_key = ANY($2)`,
        [valid.map((v) => v.displayKey), valid.map((v) => v.sourceKey).filter(Boolean)]
      )
      const usedKeys = new Set(used.map((u) => u.key))

      // Fichiers réellement arrivés sur R2 (et leur taille).
      const checked = await Promise.all(
        valid.map(async (it) => {
          if (usedKeys.has(it.displayKey) || (it.sourceKey && usedKeys.has(it.sourceKey))) return { it, displaySize: null, sourceSize: null }
          const [displaySize, sourceSize] = await Promise.all([r2ObjectSize(it.displayKey), it.sourceKey ? r2ObjectSize(it.sourceKey) : null])
          return { it, displaySize, sourceSize }
        })
      )
      const arrived = checked.filter((c) => {
        if (c.displaySize === null) skipped.push({ name: c.it.name, reason: 'fichier illisible ou envoi interrompu', displayKey: c.it.displayKey })
        return c.displaySize !== null
      })
      if (arrived.length === 0) {
        res.status(422).json({ error: skippedUploadsMessage(skipped), skipped })
        return
      }

      const bytes = arrived.reduce((sum, c) => sum + (c.sourceSize ?? c.displaySize ?? 0), 0)
      const limitError = await addPhotosLimitError(voyage, uploaderId, arrived.length, bytes)
      if (limitError) {
        // Refusé : les fichiers déjà envoyés ne doivent pas rester orphelins sur R2.
        await Promise.all(arrived.flatMap((c) => [c.it.displayKey, c.it.sourceKey ?? '']).filter(Boolean).map((key) => deleteFromR2(key).catch(() => undefined)))
        res.status(400).json(limitError)
        return
      }

      const exifs = await Promise.all(
        arrived.map(async (c) =>
          c.it.sourceKey && c.sourceSize
            ? extractExifTags(await getR2ObjectStart(c.it.sourceKey, Math.min(DIRECT_UPLOAD_EXIF_BYTES, c.sourceSize)).catch(() => Buffer.alloc(0)))
            : extractExifTags(Buffer.alloc(0))
        )
      )

      const { rows: maxIdRows } = await pool.query<{ maxid: number | null }>('SELECT MAX(photo_id) as maxid FROM photos WHERE voyage_folder = $1', [voyage.folder])
      let maxId = maxIdRows[0]?.maxid ?? 0
      const newPhotos: PhotoData[] = arrived.map((c, i) => {
        const exif = exifs[i]!
        const photoDate = resolvePhotoDate(exif, c.it.name, parseLastModified(c.it.lastModified))
        const originalBytes = c.sourceSize ?? c.displaySize ?? 0
        return {
          id: ++maxId,
          title: c.it.name.slice(0, 255),
          url: `${process.env.R2_PUBLIC_URL}/${c.it.displayKey}`,
          thumb: '', full: '', publicId: c.it.displayKey, type: 'image',
          source: c.it.sourceKey && c.sourceSize !== null
            ? { key: c.it.sourceKey, size: c.sourceSize, mime: typeof c.it.mime === 'string' ? c.it.mime : 'application/octet-stream', name: c.it.name }
            : null,
          latitude: exif.latitude, longitude: exif.longitude,
          size: Math.round((originalBytes / 1024 / 1024) * 100) / 100,
          date: photoDate.date,
          takenTime: photoDate.takenTime,
          isDisplayedOnHomePage: false, tags: [],
          cameraModel: exif.model, largeurPX: c.it.width, longueurPX: c.it.height,
          iso: exif.iso, aperture: exif.aperture, shutterSpeed: exif.shutterSpeed, focalLength: exif.focalLength,
          isMain: false, sizeLevel: 3
        }
      })

      const totalPhotos = await saveAddedPhotos(voyage, newPhotos, uploaderId, req.body?.visibility)
      scheduleStoredBytesRefresh()
      res.status(201).json({ message: 'Photos added to voyage', photosCount: newPhotos.length, totalPhotos, photos: newPhotos, skipped })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error registering direct upload: ${errorMessage}`)
      res.status(500).json({ error: `Failed to add photos: ${errorMessage}` })
    }
  },

  // Vidéo d'album : déjà compressée dans le navigateur (MP4 H.264 720p, 60 s max, cf.
  // videoCompression.ts côté frontend) + son image d'aperçu. Mêmes règles que l'ajout de photos
  // (contributeur de l'album, 300 éléments par album, quota de l'utilisateur). Le fichier vidéo est
  // stocké tel quel ; l'aperçu est traité comme une photo (1400px, WebP).
  addVideoToVoyage: async (req: AuthRequest, res: Response): Promise<void> => {
    const uploadedKeys: string[] = []
    try {
      const voyageId = parseInt(req.params.voyageId)
      const files = req.files as Record<string, Express.Multer.File[]> | undefined
      const video = files?.video?.[0]
      const poster = files?.poster?.[0]
      if (!voyageId || !video || !poster) {
        res.status(400).json({ error: 'Vidéo ou aperçu manquant' })
        return
      }
      // Durée maximale selon l'offre de celui qui envoie (lib/plans.ts : 60 s / 3 min).
      const maxVideoSeconds = (await getPlanLimits(currentUserId(req))).videoMaxSeconds
      // MP4 (signature « ftyp ») de taille raisonnable pour cette durée en 720p (~2,6 Mbit/s + marge).
      if (video.size > maxVideoSeconds * MAX_VIDEO_BYTES_PER_SECOND || video.buffer.subarray(4, 8).toString('latin1') !== 'ftyp') {
        res.status(400).json({ error: 'Vidéo invalide ou trop lourde' })
        return
      }
      const duration = Number(req.body?.duration)
      if (!Number.isFinite(duration) || duration <= 0 || duration > maxVideoSeconds + 1) {
        res.status(400).json({ error: `Une vidéo ne peut pas dépasser ${maxVideoSeconds >= 120 ? `${maxVideoSeconds / 60} minutes` : `${maxVideoSeconds} secondes`}` })
        return
      }

      const { rows: voyageRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [voyageId])
      if (!voyageRows[0]) {
        res.status(404).json({ error: 'Voyage not found' })
        return
      }
      if (!(await isContributor(voyageRows[0], req))) {
        res.status(403).json({ error: 'Not allowed to modify this voyage' })
        return
      }
      const folderName = voyageRows[0].folder
      const { rows: statsRows } = await pool.query<{ count: string }>('SELECT COUNT(*) as count FROM photos WHERE voyage_folder = $1', [folderName])
      const existingCount = parseInt(statsRows[0]!.count, 10)
      const limit = await albumPhotoLimit(voyageRows[0])
      if (existingCount + 1 > limit) {
        res.status(400).json({ error: `Maximum ${limit} photos et vidéos par album (${existingCount} déjà présentes)` })
        return
      }
      const uploaderId = currentUserId(req)
      const quotaError = await checkUserStorageQuota(uploaderId, video.size)
      if (quotaError) {
        res.status(400).json({ ...quotaError, reason: 'storage_quota_exceeded' })
        return
      }

      const posterUpload = await resizeAndUploadToR2(poster.buffer, folderName, `${video.originalname}-apercu`)
      uploadedKeys.push(posterUpload.key)
      const videoKey = `photos/voyages/${folderName}/${randomUUID()}.mp4`
      await r2Client.send(new PutObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: videoKey, Body: video.buffer, ContentType: 'video/mp4' }))
      uploadedKeys.push(videoKey)
      const videoUrl = `${process.env.R2_PUBLIC_URL}/${videoKey}`

      const num = (v: unknown) => (v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))
      const latitude = num(req.body?.latitude)
      const longitude = num(req.body?.longitude)
      const validCoords = latitude !== null && longitude !== null && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
      const title = decodeFilename(String(req.body?.title || video.originalname || 'Vidéo')).slice(0, 200)
      // Date lue dans la vidéo par le navigateur, sinon nom du fichier d'origine (VID-…-WA…), sinon date
      // du fichier sur l'appareil (cf. lib/photoDate.ts).
      const { date } = resolvePhotoDate(
        { date: typeof req.body?.date === 'string' ? req.body.date : '' },
        title,
        parseLastModified(req.body?.lastModified)
      )

      const client = await pool.connect()
      let inserted: PhotoRow
      try {
        await client.query('BEGIN')
        const { rows: maxRows } = await client.query<{ maxid: number | null; maxorder: number | null }>(
          'SELECT MAX(photo_id) AS maxid, MAX("displayOrder") AS maxorder FROM photos WHERE voyage_folder = $1',
          [folderName]
        )
        const { rows } = await client.query<PhotoRow>(
          `INSERT INTO photos
             (voyage_folder, photo_id, title, url, thumb, "full", type, latitude, longitude, size, date, "publicId",
              "isDisplayedOnHomePage", "isMain", "cameraModel", "largeurPX", "longueurPX", "sizeLevel", user_id, visibility,
              "displayOrder", "videoUrl", "videoKey", duration)
           VALUES ($1, $2, $3, $4, '', '', 'video', $5, $6, $7, $8, $9, FALSE, FALSE, $18, $10, $11, 3, $12, $13, $14, $15, $16, $17)
           RETURNING *`,
          [folderName, (maxRows[0]?.maxid ?? 0) + 1, title, posterUpload.url,
           validCoords ? latitude : 0, validCoords ? longitude : 0,
           Math.round((video.size / 1024 / 1024) * 100) / 100, date, posterUpload.key,
           Math.round(num(req.body?.width) ?? 0), Math.round(num(req.body?.height) ?? 0),
           uploaderId, uploadVisibility(req.body?.visibility, albumVisibilityKey(voyageRows[0])), (maxRows[0]?.maxorder ?? -1) + 1, videoUrl, videoKey, duration,
           String(req.body?.cameraModel ?? '').slice(0, 100)]
        )
        inserted = rows[0]!
        await client.query('COMMIT')
      } catch (e) {
        await client.query('ROLLBACK')
        throw e
      } finally {
        client.release()
      }
      uploadedKeys.length = 0
      scheduleAlbumThumbs(folderName)
      res.status(201).json(rowToPhotoData(inserted))
    } catch (error) {
      // Fichiers déjà envoyés sur R2 mais pas enregistrés en base : supprimés.
      for (const key of uploadedKeys) await deleteFromR2(key).catch(() => {})
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error adding video: ${errorMessage}`)
      res.status(500).json({ error: `Failed to add video: ${errorMessage}` })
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
      // Créateur de l'album : peut choisir n'importe quelle photo comme couverture (album partagé,
      // photo d'un membre). La couverture reste réservée au créateur.
      const { rows: albumOwnerRows } = await pool.query<{ user_id: number | null }>(
        'SELECT user_id FROM voyages WHERE folder = $1', [folder]
      )
      const isAlbumOwner = !!albumOwnerRows[0] && isOwner(albumOwnerRows[0], req)
      const isCoverOnly = Object.keys(req.body ?? {}).every((k) => k === 'isMain') && req.body?.isMain === true
      if (!isOwner(rows[0], req) && !(isCoverOnly && isAlbumOwner)) {
        res.status(403).json({ error: 'Not allowed to modify this photo' })
        return
      }
      if (rows[0].type === 'video' && (req.body?.isMain === true || req.body?.isDisplayedOnHomePage === true)) {
        res.status(400).json({ error: 'Une vidéo ne peut pas être la couverture de l\'album ni être affichée sur le profil' })
        return
      }
      if (req.body?.isMain === true && rows[0].isMain !== true && !isAlbumOwner) {
        res.status(403).json({ error: 'Seul le créateur de l\'album choisit sa couverture' })
        return
      }
      // Couverture aussi ouverte que l'album (cf. canBeAlbumCover) : photo publique pour un album public.
      if (req.body?.isMain === true && rows[0].isMain !== true) {
        const { rows: albumRows } = await pool.query<{ visibility: string; is_shared: boolean | null }>(
          'SELECT visibility, is_shared FROM voyages WHERE folder = $1', [folder]
        )
        const albumKey = albumRows[0] ? albumVisibilityKey(albumRows[0]) : 'private'
        if (!canBeAlbumCover(rows[0].visibility, albumKey)) {
          res.status(400).json({
            error: albumPhotoCeiling(albumKey) === 'public'
              ? 'Seule une photo publique peut être la couverture d\'un album public'
              : 'Une photo privée ne peut pas être la couverture d\'un album réservé aux abonnés',
            reason: 'cover_visibility'
          })
          return
        }
      }

      // Champs liés au fichier stocké : gérés uniquement par le serveur (envoi, retouche via
      // routes/photoEdit.ts), jamais repris du client. Un client resté sur une ancienne version de la
      // photo écraserait sinon une retouche, et un publicId arbitraire désignerait un fichier qui
      // n'est pas le sien (supprimé ensuite avec la photo).
      const updatedFields = { ...req.body }
      for (const field of ['url', 'thumb', 'full', 'publicId', 'size', 'largeurPX', 'longueurPX']) {
        delete updatedFields[field]
      }

      // Une photo d'un album privé ou abonnés seulement (pas visible par tout le monde) ne peut
      // pas être marquée "affichée sur la page d'accueil" (photos "à la une", visibles par tous)
      // — garde-fou en écriture, la cascade lors du passage d'un album en privé/abonnés seulement
      // (modifyVoyageInDataVoyages) gère déjà le cas inverse (photo déjà marquée avant le changement
      // de visibilité de l'album).
      if (updatedFields.isDisplayedOnHomePage === true) {
        const { rows: voyageRows } = await pool.query<{ visibility: string }>(
          'SELECT visibility FROM voyages WHERE folder = $1', [folder]
        )
        if (voyageRows[0]?.visibility === 'private' || voyageRows[0]?.visibility === 'followers') {
          res.status(400).json({ error: 'Impossible d\'afficher sur la page d\'accueil une photo d\'un album privé ou abonnés seulement' })
          return
        }
        // Même règle pour la photo elle-même (visibilité photo par photo)
        if (rows[0].visibility !== 'public') {
          res.status(400).json({ error: 'Impossible de mettre à la une une photo privée ou réservée aux abonnés' })
          return
        }
        // Vitrine du profil plafonnée à MAX_FEATURED_PHOTOS : seulement sur une vraie mise en
        // vitrine (photo qui n'y était pas encore), pas sur un ré-enregistrement d'une photo déjà
        // en vitrine (ex : modifier ses tags).
        if (rows[0].isDisplayedOnHomePage !== true) {
          const { rows: countRows } = await pool.query<{ count: string }>(
            'SELECT COUNT(*) FROM photos WHERE user_id = $1 AND "isDisplayedOnHomePage" = TRUE',
            [rows[0].user_id]
          )
          const maxFeatured = (await getPlanLimits(rows[0].user_id)).featuredPhotos
          if (Number(countRows[0]?.count ?? 0) >= maxFeatured) {
            res.status(400).json({
              error: `Votre vitrine est pleine (${maxFeatured} photos maximum). Retirez-en une pour en ajouter une autre.`,
              reason: 'featured_limit_reached'
            })
            return
          }
        }
      }
      // Un appel partiel (ex: ModalPhotoTags.vue n'envoie que { tags, isDisplayedOnHomePage }, le
      // bouton "Définir comme couverture" seulement { isMain: true }) ne doit pas écraser les
      // coordonnées existantes : Number(undefined) vaut NaN, qui passait auparavant tel quel dans
      // l'UPDATE ci-dessous (bug réel trouvé en testant — la mise en avant d'une photo lui faisait
      // perdre ses coordonnées GPS). On ne recalcule latitude/longitude que si le body en fournit
      // explicitement, sinon on garde la valeur déjà en base.
      const existingPhoto = rowToPhotoData(rows[0])
      // Tags libres : nettoyés et plafonnés (cf. sanitizePhotoTags).
      if (updatedFields.tags !== undefined) {
        const sanitized = sanitizePhotoTags(updatedFields.tags, existingPhoto.tags)
        if ('error' in sanitized) {
          res.status(400).json({ error: sanitized.error })
          return
        }
        updatedFields.tags = sanitized.tags
      }
      const updatedPhoto: PhotoData = {
        ...existingPhoto,
        ...updatedFields,
        latitude: updatedFields.latitude !== undefined ? Number(updatedFields.latitude) : existingPhoto.latitude,
        longitude: updatedFields.longitude !== undefined ? Number(updatedFields.longitude) : existingPhoto.longitude
      }

      // Une photo "à la une" doit toujours porter au moins un tag — imposé à la mise en avant
      // initiale et maintenu ensuite (une édition qui viderait les tags d'une photo déjà à la une
      // est refusée elle aussi), pour que le fil d'actualité et la future recherche par thème
      // puissent toujours s'appuyer dessus.
      if (updatedPhoto.isDisplayedOnHomePage === true && (!Array.isArray(updatedPhoto.tags) || updatedPhoto.tags.length === 0)) {
        res.status(400).json({ error: 'Au moins un tag est requis pour une photo à la une' })
        return
      }

      // Horodatage utilisé par le fil d'actualité (feed.ts) pour trier les "photos à la une" par
      // récence — ne se met à jour que sur une vraie transition false -> true, jamais sur un simple
      // ré-enregistrement d'une photo déjà affichée (édition du titre, des coordonnées...). Calculé
      // en SQL via CASE (colonne réaffectée à elle-même dans le cas "pas de transition") plutôt
      // qu'en relisant la valeur JS puis en la repassant en paramètre : "displayedOnHomePageAt" est
      // un TIMESTAMP sans fuseau (comme tout ce schéma) — un aller-retour via un objet Date JS le
      // fait dériver de l'offset du fuseau local à chaque ré-enregistrement (pg sérialise un Date en
      // heure locale à l'écriture mais le lit tel quel, sans conversion, à la lecture).
      const newlyDisplayedOnHomePage = updatedPhoto.isDisplayedOnHomePage === true && rows[0].isDisplayedOnHomePage !== true

      if (updatedFields.isMain === true) {
        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          await client.query('UPDATE photos SET "isMain" = FALSE WHERE voyage_folder = $1', [folder])
          await client.query(
            `UPDATE photos SET
               title=$1, url=$2, thumb=$3, "full"=$4, latitude=$5, longitude=$6,
               size=$7, date=$8, "publicId"=$9,
               "isDisplayedOnHomePage"=$10, "isMain"=TRUE,
               "cameraModel"=$11, "largeurPX"=$12, "longueurPX"=$13, "sizeLevel"=$14,
               "displayedOnHomePageAt"=CASE WHEN $15 THEN NOW() ELSE "displayedOnHomePageAt" END,
               tags=$16, "hiddenFromFeed"=$17
             WHERE voyage_folder=$18 AND photo_id=$19`,
            [updatedPhoto.title, updatedPhoto.url, updatedPhoto.thumb, updatedPhoto.full,
             updatedPhoto.latitude, updatedPhoto.longitude, updatedPhoto.size, updatedPhoto.date,
             updatedPhoto.publicId ?? null,
             updatedPhoto.isDisplayedOnHomePage, updatedPhoto.cameraModel,
             updatedPhoto.largeurPX, updatedPhoto.longueurPX, updatedPhoto.sizeLevel ?? null,
             newlyDisplayedOnHomePage, JSON.stringify(updatedPhoto.tags ?? []),
             updatedPhoto.hiddenFromFeed ?? false,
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
             size=$7, date=$8, "publicId"=$9,
             "isDisplayedOnHomePage"=$10, "isMain"=$11,
             "cameraModel"=$12, "largeurPX"=$13, "longueurPX"=$14, "sizeLevel"=$15,
             "displayedOnHomePageAt"=CASE WHEN $16 THEN NOW() ELSE "displayedOnHomePageAt" END,
             tags=$17, "hiddenFromFeed"=$18
           WHERE voyage_folder=$19 AND photo_id=$20`,
          [updatedPhoto.title, updatedPhoto.url, updatedPhoto.thumb, updatedPhoto.full,
           updatedPhoto.latitude, updatedPhoto.longitude, updatedPhoto.size, updatedPhoto.date,
           updatedPhoto.publicId ?? null,
           updatedPhoto.isDisplayedOnHomePage, updatedPhoto.isMain,
           updatedPhoto.cameraModel, updatedPhoto.largeurPX, updatedPhoto.longueurPX,
           updatedPhoto.sizeLevel ?? null, newlyDisplayedOnHomePage, JSON.stringify(updatedPhoto.tags ?? []),
           updatedPhoto.hiddenFromFeed ?? false,
           folder, rows[0].photo_id]
        )
      }

      console.log(`[Voyages] ✅ Modified photo ${photoId} (${folder})`)
      // Nouveau badge (albums, photos géolocalisées) : notifié, sans bloquer la réponse
      void checkNewAwards(currentUserId(req))
      res.json({ success: true, message: 'Photo metadata updated successfully', photoId })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error modifying photo: ${errorMessage}`)
      res.status(500).json({ error: `Failed to modify photo: ${errorMessage}` })
    }
  },

  // Tags les plus utilisés parmi les photos publiques (plus seulement celles à la une, depuis
  // l'ouverture du tag à toute photo) — suggestions proposées à la saisie (voir ModalPhotoTags.vue)
  // pour limiter la fragmentation (ex: "mer" vs "la mer" vs "sea") sans imposer de liste fermée.
  // Endpoint public/non authentifié : filtré sur `visibility = 'public'` (pas sur
  // isDisplayedOnHomePage) pour ne jamais faire fuiter un mot de tag d'une photo privée ou
  // abonnés-seulement dans une liste de suggestions vue par n'importe qui.
  getPopularPhotoTags: async (_req: AuthRequest, res: Response): Promise<void> => {
    // Photo publique d'un album public (cf. publicPhotoSql)
    const { rows } = await pool.query<{ tag: string }>(
      `SELECT tag, COUNT(*) AS cnt
       FROM photos p JOIN voyages v ON v.folder = p.voyage_folder, jsonb_array_elements_text(p.tags) AS tag
       WHERE ${publicPhotoSql('p', 'v')}
       GROUP BY tag
       ORDER BY cnt DESC
       LIMIT 30`
    )
    res.json(rows.map((r) => r.tag))
  },

  // Réordonnancement manuel des photos d'un album par son propriétaire (mode "Réorganiser" côté
  // frontend) — `order` est le tableau des `photo_id` dans le nouvel ordre voulu, `"displayOrder"`
  // devient simplement son index dans ce tableau.
  // Déplacer ou copier des photos vers un autre album du même propriétaire (bouton "Déplacer /
  // Copier" de la sélection et de la visionneuse). Réservé au propriétaire des DEUX albums, même
  // pour un admin (isOwner, comme l'ajout de photos).
  //  - move : la ligne change d'album (même photos.id → likes, commentaires et notifications
  //    suivent), le fichier R2 ne bouge pas (supprimé par son publicId, pas par dossier).
  //  - copy : nouvelle ligne + copie du fichier R2 ; compte dans le quota, sans likes/commentaires,
  //    jamais couverture ni "à la une".
  // Dans les deux cas la photo garde sa propre visibilité, ramenée à ce qu'autorise l'album cible
  // (abonnés : plus de public ; privé : privée, cf. lib/photoVisibility.ts) et, si l'album cible
  // n'est pas public, perd "à la une" (même règle que modifyVoyageInDataVoyages). Elle s'ajoute à la
  // fin de l'album cible.
  transferPhotos: async (req: AuthRequest, res: Response): Promise<void> => {
    const { folder } = req.params
    const body = (req.body ?? {}) as { mode?: unknown; targetVoyageId?: unknown; photoIds?: unknown }
    const mode = body.mode === 'move' || body.mode === 'copy' ? body.mode : null
    const targetVoyageId = Number(body.targetVoyageId)
    const photoIds = Array.isArray(body.photoIds)
      ? [...new Set(body.photoIds.map(Number).filter((n) => Number.isInteger(n)))]
      : []
    if (!mode || !Number.isInteger(targetVoyageId) || !photoIds.length || photoIds.length > PLAN_LIMITS.premium.photosPerAlbum) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }

    const copiedKeys: string[] = []
    try {
      const { rows: sourceRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE folder = $1', [folder])
      const { rows: targetRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [targetVoyageId])
      const source = sourceRows[0]
      const target = targetRows[0]
      if (!source || !target) {
        res.status(404).json({ error: 'Album introuvable' })
        return
      }
      // Album d'origine : le sien ou un album partagé dont on est membre (seulement ses propres photos,
      // vérifié plus bas) ; album cible : le sien.
      if (!(await isContributor(source, req)) || !isOwner(target, req)) {
        res.status(403).json({ error: 'Not allowed to modify this voyage' })
        return
      }
      if (target.folder === source.folder) {
        res.status(400).json({ error: 'Les photos sont déjà dans cet album' })
        return
      }

      const { rows: photoRows } = await pool.query<PhotoRow>(
        'SELECT * FROM photos WHERE voyage_folder = $1 AND photo_id = ANY($2::int[]) ORDER BY "displayOrder" ASC, id ASC',
        [source.folder, photoIds]
      )
      if (photoRows.length !== photoIds.length) {
        res.status(404).json({ error: 'Photo introuvable' })
        return
      }
      if (photoRows.some((p) => p.user_id !== currentUserId(req))) {
        res.status(403).json({ error: 'Vous ne pouvez déplacer ou copier que vos propres photos' })
        return
      }

      // Mêmes limites que l'ajout de photos (300 photos par album, quota de stockage pour une copie).
      const { rows: statsRows } = await pool.query<{ count: string }>(
        'SELECT COUNT(*) as count FROM photos WHERE voyage_folder = $1',
        [target.folder]
      )
      const targetCount = parseInt(statsRows[0]!.count, 10)
      const targetLimit = await albumPhotoLimit(target)
      if (targetCount + photoRows.length > targetLimit) {
        const room = Math.max(0, targetLimit - targetCount)
        res.status(400).json({
          error: `L'album « ${target.title} » ne peut contenir que ${targetLimit} photos (${targetCount} déjà présentes, encore ${room} possible${room > 1 ? 's' : ''})`
        })
        return
      }
      const transferredBytes = photoRows.reduce((sum, p) => sum + (Number(p.size) || 0), 0) * 1024 * 1024
      if (mode === 'copy') {
        const quotaError = await checkUserStorageQuota(target.user_id, transferredBytes)
        if (quotaError) {
          res.status(400).json({ ...quotaError, reason: 'storage_quota_exceeded' })
          return
        }
      }

      // Copie des fichiers avant la transaction (les objets créés sont supprimés si elle échoue).
      const copies = new Map<number, CopiedPhotoFiles>()
      if (mode === 'copy') {
        for (const p of photoRows) {
          if (p.publicId) {
            const copied: CopiedPhotoFiles = await copyR2Photo(p.publicId, target.folder)
            copiedKeys.push(copied.key!)
            if (p.videoKey) {
              copied.video = await copyR2Photo(p.videoKey, target.folder)
              copiedKeys.push(copied.video.key)
            }
            copied.files = await copySourceFiles(p, target.folder, copiedKeys)
            copies.set(p.id, copied)
          } else {
            // Photo historique sans objet R2 propre (jamais supprimée de R2) : l'URL peut être partagée.
            copies.set(p.id, { key: null, url: p.url })
          }
        }
      }

      const transferredUrls: string[] = []
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const { rows: maxRows } = await client.query<{ maxid: number | null; maxorder: number | null }>(
          'SELECT MAX(photo_id) AS maxid, MAX("displayOrder") AS maxorder FROM photos WHERE voyage_folder = $1',
          [target.folder]
        )
        let nextId = (maxRows[0]?.maxid ?? 0) + 1
        let nextOrder = (maxRows[0]?.maxorder ?? -1) + 1

        for (const p of photoRows) {
          if (mode === 'move') {
            await client.query(
              `UPDATE photos SET voyage_folder = $1, photo_id = $2, "displayOrder" = $3, "isMain" = FALSE,
                 user_id = $5, visibility = ${clampPhotoVisibilitySql('visibility', '$4::text')},
                 "isDisplayedOnHomePage" = CASE WHEN $7 <> 'public' THEN FALSE ELSE "isDisplayedOnHomePage" END
               WHERE id = $6`,
              [target.folder, nextId, nextOrder, albumVisibilityKey(target), target.user_id, p.id, target.visibility]
            )
            transferredUrls.push(p.url)
          } else {
            const copy = copies.get(p.id)!
            await client.query(
              `INSERT INTO photos
                 (voyage_folder, photo_id, title, url, thumb, "full", type, latitude, longitude, size, date,
                  "publicId", "isDisplayedOnHomePage", "isMain", "cameraModel", "iso", "aperture",
                  "shutterSpeed", "focalLength", "largeurPX", "longueurPX", "sizeLevel", linked_address_id,
                  user_id, visibility, "displayOrder", tags, copied_from, "videoUrl", "videoKey", duration, "takenTime",
                  source_key, source_size, source_mime, source_name, edited_key)
               SELECT $1, $2, title, $3, thumb, "full", type, latitude, longitude, size, date,
                  $4, FALSE, FALSE, "cameraModel", "iso", "aperture",
                  "shutterSpeed", "focalLength", "largeurPX", "longueurPX", "sizeLevel", linked_address_id,
                  $5, ${clampPhotoVisibilitySql('visibility', '$10::text')}, $6, tags, COALESCE(copied_from, id), $8, $9, duration, "takenTime",
                  $11, source_size, source_mime, source_name, $12
               FROM photos WHERE id = $7`,
              [target.folder, nextId, copy.url, copy.key, target.user_id, nextOrder, p.id, copy.video?.url ?? null, copy.video?.key ?? null, albumVisibilityKey(target),
               copy.files?.source ?? null, copy.files?.edited ?? null]
            )
            transferredUrls.push(copy.url)
          }
          nextId++
          nextOrder++
        }

        // Album d'origine : si sa couverture est partie, la première photo restante possible la remplace.
        if (mode === 'move' && photoRows.some((p) => p.isMain || (!!source.picture && p.url === source.picture))) {
          await refreshAlbumCover(source.folder, client)
        }
        // Album cible sans couverture : la première photo possible la devient (comme à l'ajout).
        if (!target.picture && transferredUrls[0]) await refreshAlbumCover(target.folder, client)
        await client.query('COMMIT')
      } catch (e) {
        await client.query('ROLLBACK')
        throw e
      } finally {
        client.release()
      }

      if (mode === 'copy') scheduleAlbumThumbs(target.folder)

      // Déplacées vers un album non public : retirées du défi (même règle qu'un changement de visibilité).
      if (mode === 'move') {
        const challengeTarget = { photoIds: photoRows.map((p) => p.id) }
        if (target.visibility === 'public') await restoreChallengePhotos(challengeTarget)
        else await retireChallengePhotos(challengeTarget)
      }

      // Nouveau badge (albums, photos géolocalisées) : notifié, sans bloquer la réponse
      void checkNewAwards(currentUserId(req))
      res.json({
        success: true,
        mode,
        count: photoRows.length,
        target: { id: target.id, folder: target.folder, title: target.title }
      })
    } catch (error) {
      await Promise.all(copiedKeys.map((key) => deleteFromR2(key).catch(() => undefined)))
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error transferring photos: ${errorMessage}`)
      res.status(500).json({ error: `Failed to transfer photos: ${errorMessage}` })
    }
  },

  // Dupliquer un de ses albums (propriétaire uniquement, comme toute création) : nouvel album avec
  // les mêmes infos (résumé, pays, lieux, dates, notes, adresses par jour, tags, tranche,
  // visibilité, réglages likes/commentaires) et une copie de chaque photo (fichier R2 compris, pour
  // que supprimer l'un des deux albums ne touche pas l'autre). Ni likes, ni commentaires, ni photos
  // "à la une" ; pas de notification aux abonnés (ce n'est pas un nouveau contenu). Compte dans le
  // quota de stockage.
  duplicateVoyage: async (req: AuthRequest, res: Response): Promise<void> => {
    const sourceId = parseInt(req.params.id)
    const copiedKeys: string[] = []
    let newVoyageId: number | null = null
    try {
      const { rows: sourceRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [sourceId])
      const source = sourceRows[0]
      if (!source) {
        res.status(404).json({ error: 'Album introuvable' })
        return
      }
      if (!isOwner(source, req)) {
        res.status(403).json({ error: 'Not allowed to duplicate this voyage' })
        return
      }
      if (source.is_shared) {
        res.status(400).json({ error: 'Un album partagé ne peut pas être dupliqué' })
        return
      }
      const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : ''
      const title = rawTitle || `${source.title} - copie`
      if (title.length > MAX_TITLE_LENGTH) {
        res.status(400).json({ error: `Le titre ne peut pas dépasser ${MAX_TITLE_LENGTH} caractères` })
        return
      }

      const { rows: photoRows } = await pool.query<PhotoRow>(
        'SELECT * FROM photos WHERE voyage_folder = $1 ORDER BY "displayOrder" ASC, id ASC', [source.folder]
      )
      const totalBytes = photoRows.reduce((sum, p) => sum + (Number(p.size) || 0), 0) * 1024 * 1024
      const quotaError = await checkUserStorageQuota(source.user_id, totalBytes)
      if (quotaError) {
        res.status(400).json({ ...quotaError, reason: 'storage_quota_exceeded' })
        return
      }

      const folder = await generateAlbumFolder(title)

      // Copie des fichiers par petits lots (avant d'écrire en base ; effacés si la suite échoue).
      const copies = new Map<number, CopiedPhotoFiles>()
      for (let i = 0; i < photoRows.length; i += 8) {
        await Promise.all(photoRows.slice(i, i + 8).map(async (p) => {
          if (!p.publicId) {
            copies.set(p.id, { key: null, url: p.url })
            return
          }
          const copied: CopiedPhotoFiles = await copyR2Photo(p.publicId, folder)
          copiedKeys.push(copied.key!)
          if (p.videoKey) {
            copied.video = await copyR2Photo(p.videoKey, folder)
            copiedKeys.push(copied.video.key)
          }
          copied.files = await copySourceFiles(p, folder, copiedKeys)
          copies.set(p.id, copied)
        }))
      }

      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const { rows: newRows } = await client.query<{ id: number }>(
          `INSERT INTO voyages (folder, title, resume, countries, locations, "startDate", "endDate", picture, notes,
             day_adresses, spine_color, spine_pattern, card_style, tags, user_id, visibility, "hiddenFromFeed",
             "likesDisabled", "commentsDisabled")
           SELECT $1, $2, resume, countries, locations, "startDate", "endDate", '', notes,
             day_adresses, spine_color, spine_pattern, card_style, tags, user_id, visibility, "hiddenFromFeed",
             "likesDisabled", "commentsDisabled"
             FROM voyages WHERE id = $3
           RETURNING id`,
          [folder, title, source.id]
        )
        newVoyageId = newRows[0]!.id

        let coverUrl = ''
        for (const p of photoRows) {
          const copy = copies.get(p.id)!
          await client.query(
            `INSERT INTO photos
               (voyage_folder, photo_id, title, url, thumb, "full", type, latitude, longitude, size, date,
                "publicId", "isDisplayedOnHomePage", "isMain", "cameraModel", "iso", "aperture",
                "shutterSpeed", "focalLength", "largeurPX", "longueurPX", "sizeLevel", linked_address_id,
                user_id, visibility, "displayOrder", tags, copied_from, "videoUrl", "videoKey", duration, "takenTime",
                source_key, source_size, source_mime, source_name, edited_key)
             SELECT $1, photo_id, title, $2, thumb, "full", type, latitude, longitude, size, date,
                $3, FALSE, "isMain", "cameraModel", "iso", "aperture",
                "shutterSpeed", "focalLength", "largeurPX", "longueurPX", "sizeLevel", linked_address_id,
                user_id, visibility, "displayOrder", tags, COALESCE(copied_from, id), $5, $6, duration, "takenTime",
                $7, source_size, source_mime, source_name, $8
             FROM photos WHERE id = $4`,
            [folder, copy.url, copy.key, p.id, copy.video?.url ?? null, copy.video?.key ?? null, copy.files?.source ?? null, copy.files?.edited ?? null]
          )
          // Même couverture que l'album d'origine (sa copie), sinon la photo marquée couverture.
          if ((source.picture && p.url === source.picture) || (!coverUrl && p.isMain)) coverUrl = copy.url
        }
        if (!coverUrl && photoRows[0]) coverUrl = copies.get(photoRows[0].id)!.url
        await client.query('UPDATE voyages SET picture = $1 WHERE id = $2', [coverUrl, newVoyageId])
        await client.query('COMMIT')
      } catch (e) {
        await client.query('ROLLBACK')
        newVoyageId = null
        throw e
      } finally {
        client.release()
      }

      const { rows: created } = await pool.query<VoyageRow>(
        `SELECT *, (SELECT COUNT(*) FROM photos WHERE photos.voyage_folder = voyages.folder) AS photo_count
           FROM voyages WHERE id = $1`,
        [newVoyageId]
      )
      // Nouveau badge (albums, photos géolocalisées) : notifié, sans bloquer la réponse
      void checkNewAwards(currentUserId(req))
      scheduleAlbumThumbs(folder)
      res.status(201).json({ voyage: rowToVoyage(created[0]!) })
    } catch (error) {
      await Promise.all(copiedKeys.map((key) => deleteFromR2(key).catch(() => undefined)))
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error duplicating voyage: ${errorMessage}`)
      res.status(500).json({ error: `La duplication de l'album a échoué : ${errorMessage}` })
    }
  },

  // Visibilité d'une ou plusieurs photos d'un album ('public' | 'followers' | 'private', cf.
  // lib/photoVisibility.ts) : par leur auteur, ou par le créateur de l'album (album partagé). Une
  // photo qui n'est plus publique quitte « à la une » et le défi ; redevenue publique dans un album
  // public, elle retrouve le défi (si elle y avait été tirée).
  setPhotosVisibility: async (req: AuthRequest, res: Response): Promise<void> => {
    const { folder } = req.params
    const body = (req.body ?? {}) as { photoIds?: unknown; visibility?: unknown }
    const photoIds = Array.isArray(body.photoIds)
      ? [...new Set(body.photoIds.map(Number).filter((n) => Number.isInteger(n)))]
      : []
    if (!isPhotoVisibility(body.visibility) || !photoIds.length || photoIds.length > PLAN_LIMITS.premium.photosPerAlbum) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    const visibility = body.visibility
    try {
      const { rows: albumRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE folder = $1', [folder])
      const album = albumRows[0]
      if (!album) {
        res.status(404).json({ error: 'Album introuvable' })
        return
      }
      const { rows: photoRows } = await pool.query<{ id: number; user_id: number | null }>(
        'SELECT id, user_id FROM photos WHERE voyage_folder = $1 AND photo_id = ANY($2::int[])',
        [folder, photoIds]
      )
      if (photoRows.length !== photoIds.length) {
        res.status(404).json({ error: 'Photo introuvable' })
        return
      }
      if (!isOwner(album, req) && photoRows.some((p) => !isOwner(p, req))) {
        res.status(403).json({ error: 'Vous ne pouvez changer la visibilité que de vos propres photos' })
        return
      }
      // Album partagé : photos toujours publiques, visibilité non modifiable
      if (album.is_shared) {
        res.status(400).json({
          error: "Dans un album partagé, toutes les photos sont visibles par ceux qui voient l'album",
          reason: 'shared_album'
        })
        return
      }
      // L'album contraint les choix possibles (abonnés : pas de public ; privé : privé seulement)
      if (!allowedPhotoVisibilities(album.visibility).includes(visibility)) {
        res.status(400).json({
          error:
            albumPhotoCeiling(album.visibility) === 'private'
              ? "L'album est privé : ses photos le sont aussi"
              : "L'album est réservé à vos abonnés : ses photos ne peuvent pas être publiques",
          reason: 'album_visibility'
        })
        return
      }
      const ids = photoRows.map((p) => p.id)
      await pool.query(
        `UPDATE photos SET visibility = $1,
           "isDisplayedOnHomePage" = CASE WHEN $1 = 'public' THEN "isDisplayedOnHomePage" ELSE FALSE END
         WHERE id = ANY($2::int[])`,
        [visibility, ids]
      )
      if (visibility !== 'public') await retireChallengePhotos({ photoIds: ids })
      else if (album.visibility === 'public') await restoreChallengePhotos({ photoIds: ids })
      // Couverture devenue moins ouverte que l'album : remplacée par la première photo possible.
      const picture = await refreshAlbumCover(folder)
      res.json({ success: true, updated: ids.length, visibility, picture })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error setting photos visibility: ${errorMessage}`)
      res.status(500).json({ error: `Failed to set photos visibility: ${errorMessage}` })
    }
  },

  // « Changer la date » d'une ou plusieurs photos d'un album (sélection multiple) : photos sans date
  // utilisable (reçues par Messenger…). Mêmes droits que la visibilité : créateur de l'album (toutes)
  // ou auteur des photos. L'heure de prise de vue est gardée (ordre des photos d'une même journée).
  setPhotosDate: async (req: AuthRequest, res: Response): Promise<void> => {
    const { folder } = req.params
    const body = (req.body ?? {}) as { photoIds?: unknown; date?: unknown }
    const photoIds = Array.isArray(body.photoIds)
      ? [...new Set(body.photoIds.map(Number).filter((n) => Number.isInteger(n)))]
      : []
    const date = typeof body.date === 'string' ? body.date : ''
    if (!isValidPhotoDate(date) || !photoIds.length || photoIds.length > PLAN_LIMITS.premium.photosPerAlbum) {
      res.status(400).json({ error: 'Paramètres invalides' })
      return
    }
    try {
      const { rows: albumRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE folder = $1', [folder])
      const album = albumRows[0]
      if (!album) {
        res.status(404).json({ error: 'Album introuvable' })
        return
      }
      const { rows: photoRows } = await pool.query<{ id: number; user_id: number | null }>(
        'SELECT id, user_id FROM photos WHERE voyage_folder = $1 AND photo_id = ANY($2::int[])',
        [folder, photoIds]
      )
      if (photoRows.length !== photoIds.length) {
        res.status(404).json({ error: 'Photo introuvable' })
        return
      }
      if (!isOwner(album, req) && photoRows.some((p) => !isOwner(p, req))) {
        res.status(403).json({ error: 'Vous ne pouvez changer la date que de vos propres photos' })
        return
      }
      const ids = photoRows.map((p) => p.id)
      await pool.query('UPDATE photos SET date = $1 WHERE id = ANY($2::int[])', [date, ids])
      res.json({ success: true, updated: ids.length, date })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error setting photos date: ${errorMessage}`)
      res.status(500).json({ error: `Failed to set photos date: ${errorMessage}` })
    }
  },

  reorderPhotos: async (req: AuthRequest, res: Response): Promise<void> => {
    const { folder } = req.params
    const { order } = req.body as { order?: unknown }
    if (!Array.isArray(order) || order.some((id) => typeof id !== 'number')) {
      res.status(400).json({ error: 'Invalid order payload' })
      return
    }
    try {
      const { rows } = await pool.query<PhotoRow>('SELECT * FROM photos WHERE voyage_folder = $1', [folder])
      if (!rows[0]) {
        res.status(404).json({ error: `No photos found for folder: ${folder}` })
        return
      }
      if (!isOwner(rows[0], req)) {
        res.status(403).json({ error: 'Not allowed to reorder photos in this album' })
        return
      }
      // L'ensemble reçu doit correspondre exactement aux photos existantes de l'album — un payload
      // client périmé (photo ajoutée/supprimée entretemps ailleurs) est rejeté plutôt qu'appliqué
      // en partie.
      const existingIds = new Set(rows.map((r) => r.photo_id))
      const receivedIds = order as number[]
      if (receivedIds.length !== existingIds.size || !receivedIds.every((id) => existingIds.has(id))) {
        res.status(409).json({ error: "L'ordre reçu ne correspond plus aux photos actuelles de l'album" })
        return
      }
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        for (let i = 0; i < receivedIds.length; i++) {
          await client.query(
            'UPDATE photos SET "displayOrder" = $1 WHERE voyage_folder = $2 AND photo_id = $3',
            [i, folder, receivedIds[i]]
          )
        }
        await client.query('COMMIT')
      } catch (e) {
        await client.query('ROLLBACK')
        throw e
      } finally {
        client.release()
      }
      res.json({ success: true })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      res.status(500).json({ error: `Failed to reorder photos: ${errorMessage}` })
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
      // Auteur de la photo, admin, ou créateur de l'album (retirer la photo d'un membre).
      const { rows: albumOwnerRows } = await pool.query<{ user_id: number | null }>(
        'SELECT user_id FROM voyages WHERE folder = $1', [folder]
      )
      if (!canMutate(rows[0], req) && !(albumOwnerRows[0] && isOwner(albumOwnerRows[0], req))) {
        res.status(403).json({ error: 'Not allowed to delete this photo' })
        return
      }
      const picture = await deletePhotoAndFiles(rows[0])
      res.json({ success: true, message: 'Photo deleted successfully', photoId, picture })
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
    const { where, params } = await albumListScope(req, targetUserId)
    const { rows } = await pool.query<VoyageRow>(
      `SELECT voyages.*, u.username AS owner_username,
              (SELECT COUNT(*) FROM photos WHERE photos.voyage_folder = voyages.folder) AS photo_count
       FROM voyages LEFT JOIN users u ON u.id = voyages.user_id WHERE ${where}`,
      params
    )
    // Miniatures manquantes ou périmées : générées en arrière-plan (prêtes au prochain affichage).
    queueCoverThumbs(rows)
    // Nombre de photos et couverture limités à ce que le visiteur peut voir (photos masquées)
    await applyPhotoVisibilityToAlbums(rows, req)
    res.json(rows.map(rowToVoyage))
  },

  loadPhotosFromAllFolders: async (req: AuthRequest, res: Response): Promise<void> => {
    const targetUsername = typeof req.query.username === 'string' ? req.query.username : undefined
    const targetUserId = targetUsername ? await resolveUserIdByUsername(targetUsername) : null
    if (targetUsername && targetUserId === null) {
      res.json([])
      return
    }
    // Photos d'un profil (ou, sans profil ciblé, du visiteur) : visibles par le visiteur au niveau de
    // leur album ET d'elles-mêmes (cf. lib/photoVisibility.ts) — la visibilité de la seule ligne
    // photo ne dit rien de celle de son album.
    const viewerId = currentUserId(req)
    const ownerId = targetUserId ?? viewerId
    if (ownerId === null) {
      res.json([])
      return
    }
    const params: unknown[] = [ownerId]
    let where = 'p.user_id = $1'
    if (viewerId !== ownerId) {
      if (viewerId !== null) params.push(viewerId)
      where += ` AND ${visiblePhotoSql('p', 'v', viewerId !== null ? '$2' : null)}`
    }
    // `onHomePage=true` restreint aux photos épinglées (`isDisplayedOnHomePage`) : n'importe quel
    // profil peut avoir des centaines/milliers de photos, mais la page d'accueil n'en affiche
    // qu'une poignée — évite de faire transiter toute la photothèque juste pour un filtre côté
    // client (voir useGetHomePagePhotos.ts, seul appelant à passer ce paramètre).
    if (req.query.onHomePage === 'true') where += ' AND p."isDisplayedOnHomePage" = true'
    // Globe d'un profil, 1er temps (`points=1`) : position et miniature de chaque photo géolocalisée,
    // rien d'autre (toute la photothèque en détail pesait 2 Mo pour 2900 photos).
    if (req.query.points === '1') {
      const { rows: points } = await pool.query<GridThumbRow & { latitude: number; longitude: number }>(
        `SELECT p.id, p.voyage_folder, p.url, p.grid_thumb_key, p.grid_thumb_src, p.latitude, p.longitude
           FROM photos p JOIN voyages v ON v.folder = p.voyage_folder
          WHERE ${where} AND p.type IS DISTINCT FROM 'video' AND p.latitude <> 0 AND p.longitude <> 0
          ORDER BY p."featuredOrder" ASC, p.id ASC`,
        params
      )
      queueGridThumbs(points)
      res.json(points.map((p) => ({ dbId: p.id, latitude: p.latitude, longitude: p.longitude, imageUrl: gridThumbUrlOf(p) ?? p.url })))
      return
    }
    // 2e temps (`ids=…`) : détail des photos ouvertes, avec les mêmes règles de visibilité.
    if (typeof req.query.ids === 'string') {
      params.push(parseIds(req.query.ids))
      where += ` AND p.id = ANY($${params.length}::int[])`
    }
    // `ORDER BY` explicite : sans lui Postgres ne garantit aucun ordre stable d'un chargement à
    // l'autre. "featuredOrder" (réordonnancement manuel, voir PUT /api/users/me/featured-photos/order)
    // n'a de sens que pour le sous-ensemble "à la une", mais rester triés dessus ne change rien
    // pour le reste (valeur par défaut 0 partout, id prend alors le relais).
    const { rows } = await pool.query<PhotoRow & { album_title: string }>(
      `SELECT p.*, v.title AS album_title FROM photos p JOIN voyages v ON v.folder = p.voyage_folder
        WHERE ${where} ORDER BY p."featuredOrder" ASC, p.id ASC`,
      params
    )
    res.json(rows.map((r) => {
      const gridThumb = gridThumbUrlOf(r)
      return { ...rowToPhotoData(r), ...(gridThumb && { gridThumb }), albumFolder: r.voyage_folder, albumTitle: r.album_title }
    }))
  },

  // Page « Toutes mes photos » (MyPhotosPage.vue), 1er temps : la liste légère de TOUTES les photos
  // que le compte connecté a lui-même ajoutées (pas celles des autres membres de ses albums
  // partagés), triées par date, plus récentes d'abord, photos sans date à la fin. Juste l'id et la
  // date (~20 octets par photo) : de quoi dessiner toute la grille (cases grises) et la barre de
  // défilement rapide sans rien charger d'autre. Lance aussi la génération des miniatures manquantes.
  getMyPhotosIndex: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    if (userId === null) {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }
    // Filtre par tag (`?tag=plage`) ou photos sans aucun tag (`?untagged=1`), cf. page « Mes tags ».
    const params: unknown[] = [userId]
    let tagFilter = ''
    const tag = typeof req.query.tag === 'string' ? req.query.tag.trim().replace(/\s+/g, ' ').toLowerCase() : ''
    if (tag) {
      params.push(JSON.stringify([tag]))
      tagFilter = ` AND jsonb_typeof(p.tags) = 'array' AND p.tags @> $2::jsonb`
    } else if (req.query.untagged === '1') {
      tagFilter = ` AND (p.tags IS NULL OR jsonb_typeof(p.tags) <> 'array' OR p.tags = '[]'::jsonb)`
    }
    // Photos où une de ses personnes est reconnue (`?person=12`, routes/faces.ts), avec ou sans tag.
    const personId = Number(req.query.person)
    if (Number.isInteger(personId) && personId > 0) {
      params.push(personId)
      tagFilter += ` AND EXISTS (SELECT 1 FROM photo_faces f WHERE f.photo_id = p.id AND f.user_id = $1
                       AND f.person_id = $${params.length} AND f.status IN ('auto', 'confirmed'))`
    }
    // Date ramenée à YYYY-MM-DD (`iso_date`, '' = sans date) : les anciennes photos ont été
    // enregistrées en JJ/MM/AAAA ou JJ-MM-AAAA (cf. parsePhotoDateFlexible côté front) — sans cette
    // conversion, elles tombaient toutes dans « Sans date » alors qu'elles en ont une.
    const { rows } = await pool.query<{ id: number; iso_date: string; voyage_folder: string; url: string; grid_thumb_key: string | null; grid_thumb_src: string | null }>(
      `SELECT * FROM (
         SELECT p.id, p.voyage_folder, p.url, p.grid_thumb_key, p.grid_thumb_src, p."takenTime",
                CASE
                  WHEN p.date ~ '^[0-9]{4}-[0-9]{2}' THEN left(p.date, 10)
                  WHEN p.date ~ '^[0-9]{1,2}[-/][0-9]{1,2}[-/][0-9]{4}$' THEN
                    split_part(translate(p.date, '-', '/'), '/', 3) || '-' ||
                    lpad(split_part(translate(p.date, '-', '/'), '/', 2), 2, '0') || '-' ||
                    lpad(split_part(translate(p.date, '-', '/'), '/', 1), 2, '0')
                  ELSE ''
                END AS iso_date
           FROM photos p JOIN voyages v ON v.folder = p.voyage_folder
          WHERE p.user_id = $1${tagFilter}
       ) d
       ORDER BY (d.iso_date <> '') DESC, d.iso_date DESC, d."takenTime" DESC NULLS LAST, d.id DESC`,
      params
    )
    queueGridThumbs(rows)
    res.json({
      ids: rows.map((r) => r.id),
      dates: rows.map((r) => r.iso_date)
    })
  },

  // 2e temps : le détail des photos affichées à l'écran (`?ids=1,2,3`, 300 max), avec leur
  // miniature de grille si elle est prête. Seulement les photos du compte connecté.
  getMyPhotosByIds: async (req: AuthRequest, res: Response): Promise<void> => {
    const userId = currentUserId(req)
    if (userId === null) {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }
    const ids = String(req.query.ids ?? '')
      .split(',')
      .map((s) => Number(s))
      .filter((n) => Number.isInteger(n) && n > 0)
      .slice(0, MY_PHOTOS_PAGE_MAX)
    if (!ids.length) {
      res.json([])
      return
    }
    const { rows } = await pool.query<PhotoRow & { album_visibility: string; album_shared: boolean; album_title: string }>(
      `SELECT p.*, v.visibility AS album_visibility, v.is_shared AS album_shared, v.title AS album_title
         FROM photos p JOIN voyages v ON v.folder = p.voyage_folder
        WHERE p.user_id = $1 AND p.id = ANY($2::int[])`,
      [userId, ids]
    )
    queueGridThumbs(rows, true)
    res.json(
      rows.map((r) => {
        const gridThumb = gridThumbUrlOf(r)
        return {
          ...rowToPhotoData(r),
          ...(gridThumb && { gridThumb }),
          albumFolder: r.voyage_folder,
          albumTitle: r.album_title,
          albumVisibility: r.album_visibility,
          ...(r.album_shared && { albumShared: true })
        }
      })
    )
  },

  getVoyageByIdFromDataVoyages: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const voyageId = parseInt(id)
    if (!Number.isFinite(voyageId)) {
      res.status(400).json({ error: 'Invalid voyage id' })
      return
    }
    const { rows } = await pool.query<VoyageRow>(
      `SELECT *, (SELECT COUNT(*) FROM photos WHERE photos.voyage_folder = voyages.folder) AS photo_count
       FROM voyages WHERE id = $1`,
      [voyageId]
    )
    if (!rows[0] || !(await canViewAlbum(rows[0], req))) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }
    await applyPhotoVisibilityToAlbums(rows, req)
    res.json(rowToVoyage(rows[0]))
  },

  getVoyageByFolderFromDataVoyages: async (req: AuthRequest, res: Response): Promise<void> => {
    const { folder } = req.params
    // Le nom d'utilisateur du propriétaire est inclus pour permettre au frontend de savoir si le
    // visiteur consulte son propre album (ex: pour autoriser la suppression des commentaires
    // d'autrui sur ses propres albums) — pas une donnée sensible, déjà visible ailleurs (URL du profil).
    const { rows } = await pool.query<VoyageRow>(
      `SELECT v.*, u.username AS owner_username,
              (SELECT COUNT(*) FROM photos WHERE photos.voyage_folder = v.folder) AS photo_count
       FROM voyages v LEFT JOIN users u ON u.id = v.user_id WHERE v.folder = $1`,
      [folder]
    )
    if (!rows[0] || !(await canViewAlbum(rows[0], req))) {
      res.status(404).json({ error: `Voyage not found for folder: ${folder}` })
      return
    }
    console.log(`[Voyages] Retrieved voyage by folder: ${folder} (ID: ${rows[0].id})`)
    await applyPhotoVisibilityToAlbums(rows, req)
    // Invitation / adhésion du visiteur à cet album (bandeau d'invitation, même avant qu'il soit partagé).
    const myMembership = await getMembership(rows[0].id, currentUserId(req))
    // Limite d'éléments selon l'offre du créateur de l'album (ajout de photos par un membre compris).
    res.json({ ...rowToVoyage(rows[0]), photoLimit: await albumPhotoLimit(rows[0]), ...(myMembership && { myMembership }) })
  },

  modifyVoyageInDataVoyages: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }
    if (!isOwner(rows[0], req)) {
      res.status(403).json({ error: 'Not allowed to modify this voyage' })
      return
    }

    // `folder` est immuable après création : sert de clé de jointure avec `photos.voyage_folder`
    // et de préfixe de stockage R2, donc jamais accepté depuis le client, quoi qu'il envoie.
    const updated = { ...rowToVoyage(rows[0]), ...req.body, id: rows[0].id, folder: rows[0].folder }
    const visibility = normalizeVisibility(updated.visibility)
    // Album partagé, ou invitations en attente : jamais privé.
    if (visibility !== 'public' && visibility !== 'followers' && (rows[0].is_shared || (await hasMembersOrInvites(rows[0].id)))) {
      res.status(400).json({ error: 'Un album partagé ne peut être que public ou réservé aux abonnés' })
      return
    }
    const tags = sanitizeInterests(updated.tags)
    if (tags === null) {
      res.status(400).json({ error: 'Tags invalides' })
      return
    }
    if (exceedsTagLimit(tags, JSON.parse(rows[0].tags ?? '[]'), MAX_ALBUM_TAGS)) {
      res.status(400).json({ error: `${MAX_ALBUM_TAGS} thèmes maximum par album` })
      return
    }
    // Résumé facultatif : limites vérifiées seulement s'il y en a un.
    const resumeError = validateResume(((updated.resume as string | undefined) ?? '').trim())
    if (resumeError) {
      res.status(400).json({ error: resumeError })
      return
    }
    if (!Array.isArray(updated.countries) || updated.countries.length === 0) {
      res.status(400).json({ error: 'Au moins un pays est requis' })
      return
    }
    if (updated.countries.length > MAX_COUNTRIES) {
      res.status(400).json({ error: `Maximum ${MAX_COUNTRIES} pays par album` })
      return
    }

    // Design de la carte : « autres styles » réservés au premium (changement refusé sinon ; un design
    // premium déjà en place et inchangé reste accepté, cf. fin de premium dans lib/plans.ts).
    const requestedStyle = ALBUM_CARD_STYLES.includes(updated.cardStyle as string) && updated.cardStyle !== 'classic' ? (updated.cardStyle as string) : null
    if (requestedStyle && PREMIUM_CARD_STYLES.includes(requestedStyle) && requestedStyle !== rows[0].card_style && !(await getPlanLimits(currentUserId(req))).premiumCardStyles) {
      res.status(403).json({ error: 'Ce design est réservé à l\'offre Premium', reason: 'premium_required' })
      return
    }
    const cardStyleToStore = requestedStyle
    await pool.query(
      `UPDATE voyages SET
         title=$1, resume=$2, countries=$3,
         locations=$4, "startDate"=$5, "endDate"=$6,
         picture=$7, notes=$8,
         spine_color=$9, spine_pattern=$10, tags=$11, visibility=$12,
         "likesDisabled"=$13, "commentsDisabled"=$14, card_style=$15
       WHERE id=$16`,
      [updated.title,
       ((updated.resume as string | undefined) ?? '').trim() || null,
       JSON.stringify(updated.countries ?? []),
       JSON.stringify(updated.locations ?? []),
       (updated.startDate as string | undefined) ?? null,
       (updated.endDate as string | undefined) ?? null,
       updated.picture ?? '',
       updated.notes ? JSON.stringify(updated.notes) : null,
       (updated.spineColor as string | undefined) ?? null,
       (updated.spinePattern as string | undefined) ?? null,
       JSON.stringify(tags),
       visibility,
       updated.likesDisabled === true,
       updated.commentsDisabled === true,
       cardStyleToStore,
       updated.id]
    )
    // Un album privé ou abonnés seulement (pas visible par tout le monde) ne peut avoir de photo
    // affichée sur la page d'accueil (photos "à la une", visibles par tous) — décoche
    // automatiquement celles déjà marquées.
    if (visibility !== 'public') {
      await pool.query('UPDATE photos SET "isDisplayedOnHomePage" = FALSE WHERE voyage_folder = $1', [updated.folder])
    }
    // L'album contraint la visibilité de ses photos (cf. lib/photoVisibility.ts) : passé en privé,
    // toutes privées ; en abonnés, les publiques passent en abonnés. Ouvert (privé → abonnés / public,
    // abonnés → public) : ses photos ne s'ouvrent que sur demande (`openPhotos`).
    // Album partagé : ses photos restent publiques quelle que soit la visibilité de l'album
    await applyAlbumVisibilityToPhotos(
      updated.folder,
      albumVisibilityKey(rows[0]),
      rows[0].is_shared ? 'shared' : visibility,
      req.body?.openPhotos === true
    )
    // Couverture moins ouverte que l'album (album rendu public…) : remplacée par la première photo possible.
    await refreshAlbumCover(updated.folder)
    // Album plus public : ses photos tirées pour le défi en sont retirées (à minuit pour le défi du
    // jour) ; repassé en public avant minuit : le retrait est annulé, pour ses seules photos publiques.
    const { rows: albumPhotoIds } = await pool.query<{ id: number; visibility: string }>(
      'SELECT id, visibility FROM photos WHERE voyage_folder = $1',
      [updated.folder]
    )
    if (visibility === 'public') {
      await restoreChallengePhotos({ photoIds: albumPhotoIds.filter((p) => p.visibility === 'public').map((p) => p.id) })
    } else {
      await retireChallengePhotos({ photoIds: albumPhotoIds.map((p) => p.id) })
    }

    // Même forme que le détail d'un album (propriétaire, nombre de photos) : la page de l'album
    // remplace ses infos par cette réponse.
    const { rows: updatedRows } = await pool.query<VoyageRow>(
      `SELECT v.*, u.username AS owner_username,
              (SELECT COUNT(*) FROM photos WHERE photos.voyage_folder = v.folder) AS photo_count
         FROM voyages v LEFT JOIN users u ON u.id = v.user_id WHERE v.id = $1`,
      [parseInt(id)]
    )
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

      const { rows: photoRows } = await pool.query<{ id: number; publicId: string | null; original_key: string | null; videoKey: string | null; source_key: string | null; edited_key: string | null }>(
        `SELECT id, "publicId", ${ORIGINAL_KEY_SQL} AS original_key, "videoKey", ${SOURCE_KEYS_SQL} FROM photos WHERE voyage_folder = $1`, [folder]
      )
      await retireChallengePhotos({ photoIds: photoRows.map((p) => p.id) })
      // Album partagé : ses membres sont prévenus (leurs photos partent avec l'album) ; les
      // invitations en attente sont retirées.
      if (rows[0].is_shared) {
        for (const memberId of await memberIds(voyageId)) {
          await notify({ recipientId: memberId, actorId: currentUserId(req), type: 'shared_album_deleted', meta: { title: rows[0].title } })
        }
        await pool.query("DELETE FROM notifications WHERE type = 'album_invite' AND target_id = $1", [voyageId])
      }
      // 1. La base d'abord : si la suppression échoue (connexion coupée…), rien n'est perdu et l'album
      //    reste entier. Avant, les fichiers étaient effacés du stockage en premier : un échec ensuite
      //    laissait un album toujours en base, mais sans ses images.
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

      // 2. Puis les fichiers sur le stockage, après la réponse (album de 300 photos : plus d'un millier
      //    de fichiers, plusieurs minutes). Un échec ne laisse qu'un fichier orphelin, signalé dans les logs.
      const keys = photoRows.flatMap((p) => [p.original_key, ...sourceKeysOf(p), p.videoKey, p.publicId]).filter((k): k is string => !!k)
      void (async () => {
        for (let i = 0; i < keys.length; i += R2_DELETE_CONCURRENCY) {
          await Promise.all(
            keys.slice(i, i + R2_DELETE_CONCURRENCY).map((key) =>
              deleteFromR2(key).catch((e) => console.error('[Voyages] ⚠️ Error deleting file from R2:', key, e))
            )
          )
        }
        await deleteR2ObjectByUrl(rows[0].cover_thumb).catch(() => undefined)
        console.log(`[Voyages] ✅ Deleted ${keys.length} file(s) from R2 for album ${folder}`)
      })()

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
      if (!isOwner(voyageRows[0], req)) {
        res.status(403).json({ error: 'Not allowed to modify this voyage' })
        return
      }
      const quotaError = await checkUserStorageQuota(voyageRows[0].user_id, files.reduce((sum, f) => sum + f.size, 0))
      if (quotaError) {
        res.status(400).json({ ...quotaError, reason: 'storage_quota_exceeded' })
        return
      }

      const { rows: maxIdRows } = await pool.query<{ maxid: number | null }>(
        'SELECT MAX(photo_id) as maxid FROM photos WHERE voyage_folder = $1', [folderName]
      )
      let startIndex = maxIdRows[0].maxid ?? 0
      // Taille d'affichage selon l'offre : lue une fois pour tout le lot.
      const maxSide = (await getPlanLimits(currentUserId(req))).photoMaxSide

      const photos: PhotoData[] = []
      for (let index = 0; index < files.length; index++) {
        const file = files[index]
        if (!file) continue

        console.log(`[Voyages] Processing file ${index + 1}/${files.length}: ${file.originalname}`)
        const exifData = await extractExifData(file.buffer)

        let photoKey = '', photoUrl = ''
        let photoSource: PhotoSource | null = null
        try {
          const uploadResult = await storeUploadedPhoto(file, folderName, maxSide)
          photoKey = uploadResult.key
          photoUrl = uploadResult.url
          photoSource = uploadResult.source
        } catch (uploadError) {
          console.error(`[Voyages] Error uploading ${file.originalname}:`, uploadError)
          continue
        }

        const photoDate = resolvePhotoDate(exifData, decodeFilename(file.originalname), lastModifiedAt(req, files.indexOf(file)))
        photos.push({
          id: ++startIndex,
          title: decodeFilename(file.originalname),
          url: photoUrl, thumb: '', full: '', publicId: photoKey, source: photoSource, type: 'image',
          latitude: exifData.latitude, longitude: exifData.longitude,
          size: Math.round((file.size / 1024 / 1024) * 100) / 100,
          date: photoDate.date,
          takenTime: photoDate.takenTime,
          isDisplayedOnHomePage: false, tags: [],
          cameraModel: exifData.model, largeurPX: exifData.width, longueurPX: exifData.height,
          iso: exifData.iso, aperture: exifData.aperture,
          shutterSpeed: exifData.shutterSpeed, focalLength: exifData.focalLength,
          isMain: index === 0, sizeLevel: 1
        })
      }

      await insertPhotosToDb(photos, folderName, voyageRows[0].user_id, albumVisibilityKey(voyageRows[0]))
      console.log(`[Voyages] ✅ Saved ${photos.length} photos to DB (folder: ${folderName})`)
      // Nouveau badge (albums, photos géolocalisées) : notifié, sans bloquer la réponse
      void checkNewAwards(currentUserId(req))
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
    if (!isOwner(rows[0], req)) {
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

  // Masque le post de cet album dans le fil d'actualité — l'album lui-même (visibilité, contenu...)
  // n'est pas modifié, il disparaît juste de /api/feed pour tout le monde. Symétrique de
  // modifyPhotoMeta's "hiddenFromFeed" pour les photos à la une.
  // Tri des photos de l'album : créateur seulement, appliqué à tous les visiteurs.
  setVoyagePhotoSort: async (req: AuthRequest, res: Response): Promise<void> => {
    const id = parseInt(req.params.id!)
    const { sort } = req.body as { sort?: unknown }
    if (sort !== 'date-desc' && sort !== 'date-asc' && sort !== 'custom') {
      res.status(400).json({ error: 'Tri invalide' })
      return
    }
    const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [id])
    if (!rows[0]) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }
    if (!isOwner(rows[0], req)) {
      res.status(403).json({ error: "Seul le créateur de l'album choisit le tri des photos" })
      return
    }
    await pool.query('UPDATE voyages SET photo_sort = $1 WHERE id = $2', [sort, id])
    res.json({ photoSort: sort })
  },

  setVoyageHiddenFromFeed: async (req: AuthRequest, res: Response): Promise<void> => {
    const { id } = req.params
    const { hidden } = req.body as { hidden?: unknown }
    if (typeof hidden !== 'boolean') {
      res.status(400).json({ error: 'hidden must be a boolean' })
      return
    }
    const { rows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [parseInt(id)])
    if (!rows[0]) {
      res.status(404).json({ error: 'Voyage not found' })
      return
    }
    // Masquer de son propre fil est une préférence perso, jamais exposée aux admins côté frontend
    // (cf. ExploreFeedAlbumCard.vue, `v-if="isOwn"` sans bypass admin) — isOwner() aligne le backend
    // sur ce que l'UI supposait déjà.
    if (!isOwner(rows[0], req)) {
      res.status(403).json({ error: 'Not allowed to modify this voyage' })
      return
    }
    await pool.query('UPDATE voyages SET "hiddenFromFeed" = $1 WHERE id = $2', [hidden, parseInt(id)])
    res.json({ success: true })
  },

  createVoyage: async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      let voyageData = req.body.voyageData
      if (typeof voyageData === 'string') voyageData = JSON.parse(voyageData)
      if (typeof voyageData?.locations === 'string') voyageData.locations = JSON.parse(voyageData.locations)
      if (typeof voyageData?.countries === 'string') voyageData.countries = JSON.parse(voyageData.countries)
      if (typeof voyageData?.tags === 'string') voyageData.tags = JSON.parse(voyageData.tags)

      const files = req.files as Express.Multer.File[] | undefined

      if (!voyageData || !voyageData.title) {
        res.status(400).json({ error: 'Missing voyage data' })
        return
      }
      // Résumé facultatif : limites vérifiées seulement s'il y en a un.
      const resumeError = validateResume(((voyageData.resume as string | undefined) ?? '').trim())
      if (resumeError) {
        res.status(400).json({ error: resumeError })
        return
      }
      if (!Array.isArray(voyageData.countries) || voyageData.countries.length === 0) {
        res.status(400).json({ error: 'Au moins un pays est requis' })
        return
      }
      if (voyageData.countries.length > MAX_COUNTRIES) {
        res.status(400).json({ error: `Maximum ${MAX_COUNTRIES} pays par album` })
        return
      }
      // Pas de limite de taille par album : seul le quota de stockage de l'utilisateur (10 Go) compte.
      const newFilesSizeBytes = files ? files.reduce((sum, f) => sum + f.size, 0) : 0
      const ownerId = currentUserId(req)
      const quotaError = await checkUserStorageQuota(ownerId, newFilesSizeBytes)
      if (quotaError) {
        res.status(400).json({ ...quotaError, reason: 'storage_quota_exceeded' })
        return
      }

      // Le "folder" (clé de jointure avec les photos, préfixe de stockage R2, segment d'URL de
      // l'album) n'est plus saisi par l'utilisateur : généré ici, jamais accepté depuis le client.
      const folderName = await generateAlbumFolder(voyageData.title)

      const visibility = normalizeVisibility(voyageData.visibility)
      const tags = sanitizeInterests(voyageData.tags ?? [])
      if (tags === null) {
        res.status(400).json({ error: 'Tags invalides' })
        return
      }
      if (tags.length > MAX_ALBUM_TAGS) {
        res.status(400).json({ error: `${MAX_ALBUM_TAGS} thèmes maximum par album` })
        return
      }

      const { rows: newRows } = await pool.query<{ id: number }>(
        `INSERT INTO voyages (folder, title, resume, countries, locations, "startDate", "endDate", picture, notes, tags, user_id, visibility)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
        [folderName, voyageData.title,
         ((voyageData.resume as string | undefined) ?? '').trim() || null, JSON.stringify(voyageData.countries ?? []),
         JSON.stringify(voyageData.locations ?? []),
         voyageData.startDate ?? null, voyageData.endDate ?? null,
         '', null, JSON.stringify(tags), ownerId, visibility]
      )

      const newId = newRows[0].id
      console.log(`[Voyages] ✅ Created voyage: ${newId}`)

      if (!files || files.length === 0) {
        const { rows: newVoyageRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [newId])
        // Nouveau badge (albums, photos géolocalisées) : notifié, sans bloquer la réponse
        void checkNewAwards(currentUserId(req))
        res.status(201).json({ message: 'Voyage created successfully without pictures', voyage: rowToVoyage(newVoyageRows[0]), photos: [] })
        return
      }

      // Taille d'affichage selon l'offre : lue une fois pour tout le lot.
      const maxSide = (await getPlanLimits(currentUserId(req))).photoMaxSide
      const photos: PhotoData[] = []
      const skipped: SkippedUpload[] = []
      for (let index = 0; index < files.length; index++) {
        const file = files[index]
        if (!file) continue

        const exifData = await extractExifData(file.buffer)
        let photoKey = '', photoUrl = ''
        let photoSource: PhotoSource | null = null
        try {
          const uploadResult = await storeUploadedPhoto(file, folderName, maxSide)
          photoKey = uploadResult.key
          photoUrl = uploadResult.url
          photoSource = uploadResult.source
        } catch (uploadError) {
          console.error(`[Voyages] 🔴 Error uploading ${file.originalname}:`, uploadError)
          skipped.push(skippedUpload(file))
          continue
        }

        const photoDate = resolvePhotoDate(exifData, decodeFilename(file.originalname), lastModifiedAt(req, files.indexOf(file)))
        photos.push({
          id: index + 1,
          title: decodeFilename(file.originalname),
          url: photoUrl, thumb: '', full: '', publicId: photoKey, source: photoSource, type: 'image',
          latitude: exifData.latitude, longitude: exifData.longitude,
          size: Math.round((file.size / 1024 / 1024) * 100) / 100,
          date: photoDate.date,
          takenTime: photoDate.takenTime,
          isDisplayedOnHomePage: false, tags: [],
          cameraModel: exifData.model, largeurPX: exifData.width, longueurPX: exifData.height,
          iso: exifData.iso, aperture: exifData.aperture,
          shutterSpeed: exifData.shutterSpeed, focalLength: exifData.focalLength,
          isMain: index === 0, sizeLevel: 3
        })
      }

      // Des photos avaient été sélectionnées mais aucune n'a pu être traitée (échec de resize/upload
      // pour chacune) : plutôt que de laisser un album fantôme vide et répondre un faux succès,
      // on annule sa création et on renvoie une erreur pour que l'utilisateur puisse réessayer.
      if (files.length > 0 && photos.length === 0) {
        await pool.query('DELETE FROM voyages WHERE id = $1', [newId])
        console.error(`[Voyages] ❌ Toutes les photos ont échoué pour l'album ${newId} (${folderName}), suppression`)
        res.status(422).json({ error: skippedUploadsMessage(skipped), skipped })
        return
      }

      await insertPhotosToDb(photos, folderName, ownerId, visibility)

      if (photos.length > 0) {
        await pool.query('UPDATE voyages SET picture = $1 WHERE id = $2', [photos[0].url, newId])
      }

      const { rows: newVoyageRows } = await pool.query<VoyageRow>('SELECT * FROM voyages WHERE id = $1', [newId])
      // Nouveau badge (albums, photos géolocalisées) : notifié, sans bloquer la réponse
      void checkNewAwards(currentUserId(req))
      res.status(201).json({ message: 'Voyage created successfully with photos', voyage: rowToVoyage(newVoyageRows[0]), photos, skipped })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error(`[Voyages] ❌ Error creating voyage: ${errorMessage}`)
      res.status(500).json({ error: `Failed to create voyage: ${errorMessage}` })
    }
  }
}
