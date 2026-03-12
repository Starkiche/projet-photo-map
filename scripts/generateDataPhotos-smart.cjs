#!/usr/bin/env node

/**
 * Script pour générer dataPhotos.json avec extraction EXIF
 * Usage: node generateDataPhotos-smart.cjs <chemin-dossier-photos>
 *
 * Exemple: node scripts/generateDataPhotos-smart.cjs "D:\Martin\projet-photo\photoMap-photos\2025-02-nice"
 *
 * Requirements optionnels:
 *   npm install exif-parser sharp
 *
 * Ce script extrait automatiquement:
 * ✓ Dimensions de l'image (EXIF ou Sharp)
 * ✓ Date de prise de vue (nom du fichier YYYYMMDD_HHMMSS → EXIF → modification)
 * ✓ Modèle de l'appareil photo (EXIF)
 * ✓ Coordonnées GPS (EXIF si présentes)
 * ✓ Taille du fichier
 */

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

// Couleurs pour la console
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  red: '\x1b[31m'
}

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

// Essayer d'importer les librairies optionnelles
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
 * Parse une date EXIF (format: YYYY:MM:DD HH:MM:SS)
 */
function parseExifDate(exifDate) {
  if (!exifDate) return null

  try {
    const [datePart, timePart] = exifDate.split(' ')
    const [year, month, day] = datePart.split(':')
    return `${day}-${month}-${year}`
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
 * Essaie de récupérer la date depuis le nom du fichier (format: YYYYMMDD_HHMMSS)
 * Retourne null si le format ne correspond pas
 */
function getDateFromFilename(filename) {
  try {
    // Format attendu: YYYYMMDD_HHMMSS (avant l'extension)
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
 * Génère le fichier dataPhotos.json
 */
async function generateDataPhotos(folderPath) {
  // Vérifier que le dossier existe
  if (!fs.existsSync(folderPath)) {
    log(`❌ Dossier n'existe pas: ${folderPath}`, 'red')
    process.exit(1)
  }

  const folderName = path.basename(folderPath)
  log(`\n📁 Scanning dossier: ${folderName}`, 'blue')

  // Lister les fichiers images et vidéos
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

  // Générer le tableau JSON
  const photos = []

  for (let index = 0; index < mediaFiles.length; index++) {
    const file = mediaFiles[index]
    const filePath = path.join(folderPath, file)
    const relativePath = `/photos/${folderName}/${file}`

    process.stdout.write(`[${index + 1}/${mediaFiles.length}] ${file}... `)

    // Extraire les données EXIF
    const exifData = await getExifData(filePath)
    const sharpData = await getDimensionsSharp(filePath)

    // Déterminer les dimensions
    // Priorité 1: Sharp (applique l'orientation EXIF correctement)
    // Priorité 2: EXIF brut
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
    // Orientation 6 ou 8 = image tournée à 90° → inverser width/height
    const orientation = exifData?.orientation
    if (orientation === 6 || orientation === 8) {
      ;[width, height] = [height, width]
    }

    // Déterminer la date (priorité: nom du fichier → date de modification)
    const date = getDateFromFilename(file) || getFileModificationDate(filePath)

    // Déterminer le modèle d'appareil
    let cameraModel = ''
    if (exifData?.model) {
      cameraModel = exifData.model
    }

    // Déterminer les coordonnées GPS
    let latitude = 0
    let longitude = 0
    if (exifData?.gpsLatitude && exifData?.gpsLongitude) {
      latitude = exifData.gpsLatitude
      longitude = exifData.gpsLongitude
    }

    const size = getFileSizeInMB(filePath)

    // Déterminer le type de fichier
    const fileExtension = path.extname(file).toLowerCase()
    const type = imageExtensions.map((ext) => ext.toLowerCase()).includes(fileExtension) ? 'image' : 'video'

    const photo = {
      id: index + 1,
      title: `${folderName} - Photo ${index + 1}`,
      thumb: relativePath,
      full: relativePath,
      type: type,
      latitude: latitude,
      longitude: longitude,
      size: size,
      date: date,
      isDisplayedOnHomePage: false,
      cameraModel: cameraModel,
      largeurPX: width,
      longueurPX: height,
      isMain: index === 0
    }

    photos.push(photo)
    log(`✓`, 'green')
  }

  // Trier les photos par date (croissante) et mettre les photos sans date à la fin
  const parseDate = (dateStr) => {
    if (!dateStr) return null
    const [day, month, year] = dateStr.split('-').map(Number)
    return new Date(year, month - 1, day).getTime()
  }

  photos.sort((a, b) => {
    const dateA = parseDate(a.date)
    const dateB = parseDate(b.date)

    // Si les deux ont des dates valides, comparer
    if (dateA !== null && dateB !== null) {
      return dateA - dateB
    }

    // Si A a une date et B non, A avant B
    if (dateA !== null) return -1

    // Si B a une date et A non, B avant A
    if (dateB !== null) return 1

    // Si aucune des deux n'a de date, conserver l'ordre original
    return 0
  })

  // Générer le fichier JSON
  const outputPath = path.join(folderPath, 'dataPhotos.json')
  fs.writeFileSync(outputPath, JSON.stringify(photos, null, 2), 'utf8')

  log(`\n📄 Fichier généré: ${outputPath}`, 'bright')
  log(`\n✨ Données extraites automatiquement:`, 'green')
  log(`   ✓ Dimensions (pixels)`)
  log(`   ✓ Date de prise de vue`)
  log(`   ✓ Modèle d'appareil`)
  log(`   ✓ Coordonnées GPS (si présentes)`)
  log(`   ✓ Taille du fichier`)

  log(`\n⚠️  À COMPLÉTER MANUELLEMENT:`, 'yellow')
  log(`   - title: Donner un vrai titre à chaque photo`)
  log(`   - isDisplayedOnHomePage: Cocher celles pour la homepage\n`)

  // Stats
  const withGPS = photos.filter((p) => p.latitude !== 0 && p.longitude !== 0).length
  log(`📊 Stats:`, 'blue')
  log(`   - ${photos.length} photos`)
  log(`   - ${withGPS} photos avec coordonnées GPS\n`)
}

// Main
const folderArg = process.argv[2]

if (!folderArg) {
  log('Usage: node generateDataPhotos-smart.cjs <chemin-dossier>', 'yellow')
  log('\nExemple:', 'blue')
  log('  node scripts/generateDataPhotos-smart.cjs "D:\\Martin\\projet-photo\\photoMap-photos\\2025-02-nice"')
  log('\nInstallation optionnelle des librairies pour plus de fonctionnalités:', 'blue')
  log('  npm install exif-parser sharp')
  process.exit(1)
}

generateDataPhotos(folderArg).catch((err) => {
  log(`❌ Erreur: ${err.message}`, 'red')
  process.exit(1)
})
