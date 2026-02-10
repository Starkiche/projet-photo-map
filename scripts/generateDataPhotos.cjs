#!/usr/bin/env node

/**
 * Script pour générer dataPhotos.json
 * Usage: node generateDataPhotos.js <chemin-dossier-photos>
 *
 * Exemple: node scripts/generateDataPhotos.js "D:\Martin\projet-photo\photoMap-photos\2025-02-nice"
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

function getImageDimensions(imagePath) {
  try {
    // Utilise identify (ImageMagick) s'il est disponible
    // Sinon retourne des valeurs par défaut
    const output = execSync(`identify -format "%w %h" "${imagePath}" 2>/dev/null`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'ignore']
    })
    const [width, height] = output.trim().split(' ').map(Number)
    return { width, height }
  } catch (e) {
    // Valeurs par défaut si ImageMagick n'est pas installé
    return { width: 3648, height: 5472 }
  }
}

function getFileSizeInMB(filePath) {
  const bytes = fs.statSync(filePath).size
  return parseFloat((bytes / (1024 * 1024)).toFixed(2))
}

function getFileModificationDate(filePath) {
  const stats = fs.statSync(filePath)
  const date = new Date(stats.mtime)
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  return `${day}-${month}-${year}`
}

function generateDataPhotos(folderPath) {
  // Vérifier que le dossier existe
  if (!fs.existsSync(folderPath)) {
    log(`❌ Dossier n'existe pas: ${folderPath}`, 'red')
    process.exit(1)
  }

  const folderName = path.basename(folderPath)
  log(`\n📁 Scanning dossier: ${folderName}`, 'blue')

  // Lister les fichiers images
  const files = fs.readdirSync(folderPath)
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.JPG', '.JPEG', '.PNG']
  const imageFiles = files.filter((file) => imageExtensions.includes(path.extname(file))).sort()

  if (imageFiles.length === 0) {
    log(`⚠️  Aucune image trouvée dans ${folderPath}`, 'yellow')
    return
  }

  log(`✅ Trouvé ${imageFiles.length} images\n`, 'green')

  // Générer le tableau JSON
  const photos = imageFiles.map((file, index) => {
    const filePath = path.join(folderPath, file)
    const relativePath = `/photos/${folderName}/${file}`
    const { width, height } = getImageDimensions(filePath)
    const size = getFileSizeInMB(filePath)
    const date = getFileModificationDate(filePath)

    process.stdout.write(`[${index + 1}/${imageFiles.length}] ${file}... `)

    const photo = {
      id: index + 1,
      title: `${folderName} - ${index + 1}`, // Titre par défaut
      thumb: relativePath,
      full: relativePath,
      latitude: 0, // À remplir manuellement
      longitude: 0, // À remplir manuellement
      size: size,
      date: date,
      isDisplayedOnHomePage: false,
      cameraModel: 'À remplir',
      largeurPX: width,
      longueurPX: height
    }

    log(`✓`, 'green')
    return photo
  })

  // Générer le fichier JSON
  const outputPath = path.join(folderPath, 'dataPhotos.json')
  fs.writeFileSync(outputPath, JSON.stringify(photos, null, 2), 'utf8')

  log(`\n📄 Fichier généré: ${outputPath}`, 'bright')
  log(`\n⚠️  À COMPLÉTER MANUELLEMENT:`, 'yellow')
  log(`   - title: Donner un vrai titre à chaque photo`)
  log(`   - latitude/longitude: Ajouter les coordonnées GPS`)
  log(`   - cameraModel: Modèle de l'appareil photo`)
  log(`   - isDisplayedOnHomePage: Cocher celles pour la homepage (true/false)\n`)
}

// Main
const folderArg = process.argv[2]

if (!folderArg) {
  log('Usage: node generateDataPhotos.js <chemin-dossier>', 'yellow')
  log('\nExemple:', 'blue')
  log('  node scripts/generateDataPhotos.js "D:\\Martin\\projet-photo\\photoMap-photos\\2025-02-nice"')
  process.exit(1)
}

generateDataPhotos(folderArg)
