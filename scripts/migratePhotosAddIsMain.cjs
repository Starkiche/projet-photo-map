#!/usr/bin/env node

/**
 * Script de migration: Ajoute le paramètre isMain à tous les dataPhotos.json sur Cloudinary
 *
 * Usage: node scripts/migratePhotosAddIsMain.cjs
 *
 * Processus:
 * 1. Récupère tous les fichiers dataPhotos.json sur Cloudinary
 * 2. Pour chaque fichier, ajoute isMain=true à la première photo, false aux autres
 * 3. Re-upload les fichiers modifiés avec overwrite
 */

const fs = require('fs')
const path = require('path')
const cloudinary = require('cloudinary').v2
const https = require('https')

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
const backendEnv = path.resolve(__dirname, '..', 'backend', '.env')
const rootEnv = path.resolve(__dirname, '..', '.env')

let envPath = backendEnv
if (!fs.existsSync(backendEnv) && fs.existsSync(rootEnv)) {
  envPath = rootEnv
}

require('dotenv').config({ path: envPath })

// Configurer Cloudinary
if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
  log("❌ Variables d'environnement Cloudinary manquantes", 'red')
  process.exit(1)
}

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
})

/**
 * Fetch le contenu d'une URL
 */
async function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let data = ''
        res.on('data', (chunk) => {
          data += chunk
        })
        res.on('end', () => {
          try {
            resolve(JSON.parse(data))
          } catch (e) {
            reject(e)
          }
        })
      })
      .on('error', reject)
  })
}

/**
 * Main function
 */
async function migratePhotos() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME

  log(`\n🔍 Recherche des fichiers dataPhotos.json sur Cloudinary...`, 'blue')

  try {
    // Récupérer tous les fichiers RAW
    const resources = await cloudinary.api.resources({
      type: 'upload',
      resource_type: 'raw',
      max_results: 500
    })

    // Filtrer les dataPhotos.json
    const dataPhotosFiles = resources.resources.filter(
      (r) => r.public_id.includes('dataPhotos') && r.public_id.includes('photos/voyages/')
    )

    log(`✅ Trouvé ${dataPhotosFiles.length} fichiers dataPhotos.json\n`, 'green')

    if (dataPhotosFiles.length === 0) {
      log('Aucun fichier à migrer', 'yellow')
      return
    }

    let successCount = 0
    let errorCount = 0

    // Traiter chaque fichier
    for (const file of dataPhotosFiles) {
      const publicId = file.public_id
      const folderName = publicId.split('/')[2] // Extraire le nom du dossier

      try {
        log(`\n⏳ Migration de: ${publicId}`, 'blue')

        // Fetch le JSON
        const jsonUrl = `https://res.cloudinary.com/${cloudName}/raw/upload/${publicId}`
        const dataPhotos = await fetchUrl(jsonUrl)

        log(`   📦 ${dataPhotos.length} photos trouvées`, 'cyan')

        // Ajouter isMain
        const migratedPhotos = dataPhotos.map((photo, idx) => ({
          ...photo,
          isMain: idx === 0
        }))

        // Sauvegarder temporairement
        const tempPath = path.join(__dirname, `temp_${Date.now()}.json`)
        fs.writeFileSync(tempPath, JSON.stringify(migratedPhotos, null, 2), 'utf8')

        // Re-upload avec overwrite
        const result = await cloudinary.uploader.upload(tempPath, {
          public_id: publicId,
          resource_type: 'raw',
          overwrite: true,
          invalidate: true
        })

        log(`   ✅ Migré avec succès`, 'green')
        log(`      isMain: true pour la première photo`, 'cyan')

        // Nettoyer le fichier temporaire
        fs.unlinkSync(tempPath)

        successCount++
      } catch (error) {
        log(`   ❌ Erreur: ${error.message}`, 'red')
        errorCount++
      }
    }

    // Résumé
    log(`\n${colors.bright}📊 RÉSUMÉ${colors.reset}`, 'blue')
    log(`   ✅ ${successCount} fichiers migrés avec succès`, 'green')
    if (errorCount > 0) {
      log(`   ❌ ${errorCount} fichiers échoués`, 'red')
    }
    log(`\n✨ Migration terminée!\n`, 'green')
  } catch (error) {
    log(`\n❌ Erreur lors de la migration: ${error.message}`, 'red')
    console.error(error)
    process.exit(1)
  }
}

// Lancer la migration
migratePhotos().catch((err) => {
  log(`\n❌ Erreur: ${err.message}`, 'red')
  console.error(err)
  process.exit(1)
})
