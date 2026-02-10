#!/usr/bin/env node

/**
 * Script pour ajouter le champ "type" à tous les fichiers dataPhotos.json
 */

const fs = require('fs')
const path = require('path')

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  blue: '\x1b[34m',
  yellow: '\x1b[33m'
}

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

const photosDir = path.join(__dirname, '../public/photos')

// Trouver tous les dossiers
const folders = fs.readdirSync(photosDir).filter((f) => {
  return fs.statSync(path.join(photosDir, f)).isDirectory()
})

log(`\n📁 Trouvé ${folders.length} dossiers\n`, 'blue')

let totalUpdated = 0

for (const folder of folders) {
  const dataFilePath = path.join(photosDir, folder, 'dataPhotos.json')

  if (!fs.existsSync(dataFilePath)) {
    log(`⚠️  ${folder}: dataPhotos.json n'existe pas`, 'yellow')
    continue
  }

  const data = JSON.parse(fs.readFileSync(dataFilePath, 'utf8'))
  let updated = 0

  for (const photo of data) {
    // Ajouter le champ type s'il n'existe pas
    if (!photo.type) {
      photo.type = 'image'
      updated++
    }
  }

  if (updated > 0) {
    fs.writeFileSync(dataFilePath, JSON.stringify(data, null, 2), 'utf8')
    log(`✓ ${folder}: ${updated} photo(s) mise(s) à jour`, 'green')
    totalUpdated += updated
  } else {
    log(`- ${folder}: déjà à jour`, 'reset')
  }
}

log(`\n✨ Total: ${totalUpdated} photos mises à jour\n`, 'green')
