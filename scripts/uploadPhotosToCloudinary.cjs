#!/usr/bin/env node

/**
 * Script pour uploader les photos vers Cloudinary
 * Usage: node uploadPhotosToCloudinary.cjs <chemin-dossier-photos>
 *
 * Exemple: node scripts/uploadPhotosToCloudinary.cjs "D:\Martin\projet-photo\photoMap-photos\2025-05-levant"
 *
 * Processus:
 * 1. Extrait les métadonnées EXIF de chaque photo
 * 2. Upload les photos à Cloudinary dans: photos/voyages/{folder}/
 * 3. Récupère les public_ids réels retournés par Cloudinary
 * 4. Génère dataPhotos.json avec:
 *    - Les public_ids Cloudinary réels (avec modif auto comme _my2cih)
 *    - Les URLs Cloudinary optimisées (thumb + full)
 *    - Les métadonnées extraites (EXIF, dimensions, GPS, etc.)
 * 5. Upload dataPhotos.json sur Cloudinary
 *
 * Requirements:
 *   npm install cloudinary exif-parser sharp dotenv
 */

const fs = require('fs')
const path = require('path')
const cloudinary = require('cloudinary').v2

// Couleurs pour la console
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  red: '\x1b[31m',
  cyan: '\x1b[36m'
}

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

// Charger les variables d'environnement
// backend/.env contient les bon noms (CLOUDINARY_* sans VITE_)
const backendEnv = path.resolve(__dirname, '..', 'backend', '.env')
const rootEnv = path.resolve(__dirname, '..', '.env')

// Loader depuis backend/.env en priorité (contient les bonnes variables)
let envPath = backendEnv
if (!fs.existsSync(backendEnv) && fs.existsSync(rootEnv)) {
  envPath = rootEnv
}

require('dotenv').config({ path: envPath })

// Configurer Cloudinary
if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
  log("❌ Variables d'environnement Cloudinary manquantes", 'red')
  log('Variables trouvées :', 'yellow')
  log(`  CLOUDINARY_CLOUD_NAME: ${process.env.CLOUDINARY_CLOUD_NAME ? '✓' : '✗'}`, 'yellow')
  log(`  CLOUDINARY_API_KEY: ${process.env.CLOUDINARY_API_KEY ? '✓' : '✗'}`, 'yellow')
  log(`  CLOUDINARY_API_SECRET: ${process.env.CLOUDINARY_API_SECRET ? '✓' : '✗'}`, 'yellow')
  log("\nFichier d'environnement chargé :", 'yellow')
  log(`  ${envPath}\n`, 'cyan')
  log('Assurez-vous que backend/.env contient :', 'yellow')
  log(`  CLOUDINARY_CLOUD_NAME=your-value`, 'yellow')
  log(`  CLOUDINARY_API_KEY=your-value`, 'yellow')
  log(`  CLOUDINARY_API_SECRET=your-value`, 'yellow')
  process.exit(1)
}

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
})

// Charger les librairies optionnelles
let ExifParser
let sharp

try {
  ExifParser = require('exif-parser')
} catch (e) {
  // Silencieux
}

try {
  sharp = require('sharp')
} catch (e) {
  // Silencieux
}

/**
 * Extrait les données EXIF d'une image
 */
async function getExifData(imagePath) {
  if (!ExifParser) return null

  try {
    const buffer = fs.readFileSync(imagePath)
    const parser = ExifParser.create(buffer)
    const result = parser.parse()
    const tags = result.tags

    return {
      width: tags.ImageWidth,
      height: tags.ImageHeight,
      make: tags.Make,
      model: tags.Model,
      dateTime: tags.DateTime,
      dateTimeOriginal: tags.DateTimeOriginal,
      gpsLatitude: tags.GPSLatitude,
      gpsLongitude: tags.GPSLongitude,
      orientation: tags.Orientation
    }
  } catch (e) {
    return null
  }
}

/**
 * Récupère les dimensions via Sharp
 */
async function getDimensionsSharp(imagePath) {
  if (!sharp) return null

  try {
    const metadata = await sharp(imagePath).metadata()
    return {
      width: metadata.width,
      height: metadata.height
    }
  } catch (e) {
    return null
  }
}

/**
 * Récupère la taille du fichier en Mo
 */
function getFileSizeInMB(filePath) {
  const bytes = fs.statSync(filePath).size
  return parseFloat((bytes / (1024 * 1024)).toFixed(2))
}

/**
 * Récupère la date de modification du fichier
 */
function getFileModificationDate(filePath) {
  const stats = fs.statSync(filePath)
  const date = new Date(stats.mtime)
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  return `${day}-${month}-${year}`
}

/**
 * Récupère la date depuis le nom du fichier (format: YYYYMMDD_HHMMSS)
 */
function getDateFromFilename(filename) {
  try {
    const nameWithoutExt = path.parse(filename).name
    const match = nameWithoutExt.match(/^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})$/)

    if (!match) return null

    const [, year, month, day] = match
    return `${day}-${month}-${year}`
  } catch (e) {
    return null
  }
}

/**
 * Upload une photo vers Cloudinary et retourne ses infos
 */
async function uploadPhoto(filePath, publicIdPath, index, total, folderName) {
  const filename = path.basename(filePath)

  try {
    // Upload vers Cloudinary
    const result = await cloudinary.uploader.upload(filePath, {
      folder: publicIdPath,
      public_id: path.parse(filename).name, // Nom du fichier sans extension
      resource_type: 'auto',
      overwrite: true,
      invalidate: true
    })

    // Extraire les métadonnées
    const exifData = await getExifData(filePath)
    const sharpData = await getDimensionsSharp(filePath)

    // Déterminer les dimensions
    let width = 3648
    let height = 5472

    if (sharpData) {
      width = sharpData.width
      height = sharpData.height
    } else if (exifData?.width) {
      width = exifData.width
      height = exifData.height
    }

    // Appliquer l'orientation EXIF
    const orientation = exifData?.orientation
    if (orientation === 6 || orientation === 8) {
      ;[width, height] = [height, width]
    }

    // Déterminer la date
    const date = getDateFromFilename(filename) || getFileModificationDate(filePath)

    // Déterminer le modèle d'appareil
    let cameraModel = exifData?.model || ''

    // Coordonnées GPS
    let latitude = 0
    let longitude = 0
    if (exifData?.gpsLatitude && exifData?.gpsLongitude) {
      latitude = exifData.gpsLatitude
      longitude = exifData.gpsLongitude
    }

    const size = getFileSizeInMB(filePath)

    // Déterminer le type
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.JPG', '.JPEG', '.PNG']
    const fileExtension = path.extname(filename).toLowerCase()
    const type = imageExtensions.includes(fileExtension) ? 'image' : 'video'

    log(`✓ [${index}/${total}] ${filename}`, 'green')

    // Retourner les infos pour le dataPhotos.json
    return {
      filename,
      publicId: result.public_id, // Public ID réel avec modif Cloudinary
      url: result.secure_url,
      width,
      height,
      date,
      cameraModel,
      latitude,
      longitude,
      size,
      type,
      format: result.format
    }
  } catch (error) {
    log(`✗ [${index}/${total}] ${filename}: ${error.message}`, 'red')
    return null
  }
}

/**
 * Génère les URLs de transformation Cloudinary Service
 * publicId est déjà complet (ex: photos/voyages/2025-05-levant/20250508_092716_my2cih)
 * Utilise les dimensions réelles pour préserver le ratio d'aspect
 */
function generateCloudinaryUrls(publicId, cloudName, format, width, height) {
  // Déterminer les dimensions du thumbnail en préservant le ratio d'aspect
  let thumbWidth = 400
  let thumbHeight = 400

  if (width && height) {
    // Ratio d'aspect original
    const aspectRatio = width / height

    if (aspectRatio > 1) {
      // Paysage: limiter la largeur à 550px
      thumbWidth = 550
      thumbHeight = Math.round(550 / aspectRatio)
    } else {
      // Portrait: limiter la hauteur à 550px
      thumbHeight = 550
      thumbWidth = Math.round(550 * aspectRatio)
    }
  }

  // URL thumbnail optimisée - préserver le ratio d'aspect avec 'fit'
  const thumb = `https://res.cloudinary.com/${cloudName}/image/upload/w_${thumbWidth},h_${thumbHeight},c_fit,q_auto,f_auto/${publicId}.${format}`

  // URL full optimisée - sans dimension fixe pour garder la qualité
  const full = `https://res.cloudinary.com/${cloudName}/image/upload/q_auto,f_auto/${publicId}.${format}`

  return { thumb, full }
}

/**
 * Upload le dataPhotos.json sur Cloudinary (en tant que fichier RAW)
 */
async function uploadDataPhotos(dataPhotosPath, folder, publicIdPath) {
  try {
    const result = await cloudinary.uploader.upload(dataPhotosPath, {
      folder: publicIdPath,
      public_id: 'dataPhotos',
      resource_type: 'raw',
      overwrite: true,
      invalidate: true
    })

    log(`\n✓ dataPhotos.json uploadé sur Cloudinary (RAW)`, 'green')
    log(`  Public ID: ${result.public_id}`, 'cyan')
    log(`  Resource Type: ${result.resource_type}`, 'cyan')

    return result
  } catch (error) {
    log(`\n✗ Erreur lors de l'upload de dataPhotos.json: ${error.message}`, 'red')
    throw error
  }
}

/**
 * Main function - orchestrer tout le process
 */
async function uploadPhotosToCloudinary(folderPath) {
  // Vérifier que le dossier existe
  if (!fs.existsSync(folderPath)) {
    log(`❌ Dossier n'existe pas: ${folderPath}`, 'red')
    process.exit(1)
  }

  log(`\n✓ Fichier d'environnement chargé: ${envPath}\n`, 'cyan')

  const folderName = path.basename(folderPath)
  log(`\n📁 Scanning dossier: ${folderName}`, 'blue')

  // Lister les fichiers média
  const files = fs.readdirSync(folderPath)
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.JPG', '.JPEG', '.PNG']
  const videoExtensions = ['.mp4', '.MP4', '.webm', '.WEBM', '.mov', '.MOV', '.avi', '.AVI']
  const allExtensions = [...imageExtensions, ...videoExtensions]
  const mediaFiles = files.filter((file) => allExtensions.includes(path.extname(file))).sort()

  if (mediaFiles.length === 0) {
    log(`⚠️  Aucun fichier média trouvé dans ${folderPath}`, 'yellow')
    return
  }

  log(`✅ Trouvé ${mediaFiles.length} fichiers média\n`, 'green')

  // Afficher les capacités disponibles
  if (ExifParser) {
    log(`✓ Extraction EXIF activée`, 'green')
  } else {
    log(`⚠️  exif-parser non installé (npm install exif-parser)`, 'yellow')
  }

  if (sharp) {
    log(`✓ Sharp disponible pour les dimensions\n`, 'green')
  } else {
    log(`⚠️  sharp non installé (npm install sharp)\n`, 'yellow')
  }

  // Public ID path pour Cloudinary
  const publicIdPath = `photos/voyages/${folderName}`
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME

  log(`☁️  Cloudinary destination: ${publicIdPath}\n`, 'cyan')

  // Upload les photos
  log(`⬆️  Uploading photos...`, 'blue')
  const uploadedPhotos = []

  for (let index = 0; index < mediaFiles.length; index++) {
    const file = mediaFiles[index]
    const filePath = path.join(folderPath, file)
    const photoInfo = await uploadPhoto(filePath, publicIdPath, index + 1, mediaFiles.length, folderName)

    if (photoInfo) {
      uploadedPhotos.push(photoInfo)
    }
  }

  if (uploadedPhotos.length === 0) {
    log(`\n❌ Aucune photo uploadée avec succès`, 'red')
    process.exit(1)
  }

  // Générer le dataPhotos.json
  log(`\n📝 Génération du dataPhotos.json...`, 'blue')

  // Trier par date
  const parseDate = (dateStr) => {
    if (!dateStr) return null
    const [day, month, year] = dateStr.split('-').map(Number)
    return new Date(year, month - 1, day).getTime()
  }

  uploadedPhotos.sort((a, b) => {
    const dateA = parseDate(a.date)
    const dateB = parseDate(b.date)

    if (dateA !== null && dateB !== null) {
      return dateA - dateB
    }

    if (dateA !== null) return -1
    if (dateB !== null) return 1

    return 0
  })

  // Construire le JSON avec les URLs Cloudinary
  const dataPhotos = uploadedPhotos.map((photo, idx) => {
    const urls = generateCloudinaryUrls(photo.publicId, cloudName, photo.format, photo.width, photo.height)

    return {
      id: idx + 1,
      title: `${folderName} - Photo ${idx + 1}`,
      thumb: urls.thumb,
      full: urls.full,
      publicId: photo.publicId, // Le public ID réel avec modif Cloudinary!
      type: photo.type,
      latitude: photo.latitude,
      longitude: photo.longitude,
      size: photo.size,
      date: photo.date,
      isDisplayedOnHomePage: false,
      isMain: idx === 0, // true pour la première photo, false pour les autres
      cameraModel: photo.cameraModel,
      largeurPX: photo.width,
      longueurPX: photo.height
    }
  })

  log(`✓ ${dataPhotos.length} photos prêtes pour le JSON`, 'green')

  // Sauvegarder localement pour référence
  const outputPath = path.join(folderPath, 'dataPhotos.json')
  fs.writeFileSync(outputPath, JSON.stringify(dataPhotos, null, 2), 'utf8')
  log(`✓ Sauvegardé localement: ${outputPath}`, 'green')

  // Upload le dataPhotos.json sur Cloudinary
  log(`\n⬆️  Upload du dataPhotos.json sur Cloudinary...`, 'blue')
  await uploadDataPhotos(outputPath, folderName, publicIdPath)

  // Récapitulatif
  log(`\n${colors.bright}✨ SUCCESS!${colors.reset}`, 'green')
  log(`\n📊 Résumé:`, 'blue')
  log(`   - ${dataPhotos.length} photos uploadées`, 'cyan')
  log(`   - Destination: ${publicIdPath}`, 'cyan')
  log(`   - dataPhotos.json synchronisé`, 'cyan')

  const withGPS = dataPhotos.filter((p) => p.latitude !== 0 && p.longitude !== 0).length
  log(`   - ${withGPS} photos avec coordonnées GPS`, 'cyan')

  log(`\n🔗 URL Cloudinary:`, 'blue')
  log(`   https://res.cloudinary.com/${cloudName}/raw/upload/photos/voyages/${folderName}/dataPhotos.json`, 'cyan')

  log(`\n⚠️  NEXT STEP:`, 'yellow')
  log(`   - Vérifier les URLs générées`, 'yellow')
  log(`   - Compléter manuellement les titres dans dataPhotos.json si besoin`, 'yellow')
  log(`   - Cocher isDisplayedOnHomePage pour les photos à afficher\n`, 'yellow')
}

// Main
const folderArg = process.argv[2]

if (!folderArg) {
  log('Usage: node uploadPhotosToCloudinary.cjs <chemin-dossier>', 'yellow')
  log('\nExemple:', 'blue')
  log('  node scripts/uploadPhotosToCloudinary.cjs "D:\\Martin\\projet-photo\\photoMap-photos\\2025-05-levant"')
  log('\nInstallation des librairies requises:', 'blue')
  log('  npm install cloudinary exif-parser sharp dotenv')
  process.exit(1)
}

uploadPhotosToCloudinary(folderArg).catch((err) => {
  log(`\n❌ Erreur: ${err.message}`, 'red')
  console.error(err)
  process.exit(1)
})
