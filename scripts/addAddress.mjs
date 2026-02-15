#!/usr/bin/env node

/**
 * Script pour ajouter une adresse à dataAdresses.json
 * Usage: node scripts/addAddress.mjs '<JSON>' ou node scripts/addAddress.mjs <fichier.json>
 *
 * Exemples:
 * node scripts/addAddress.mjs '{"title":"Le Restaurant","locationName":"123 Rue de Paris","latitude":45.76,"longitude":4.87,"description":"Bon resto","typeOfAdress":["Restaurant"],"noteConsomables":8,"noteLieu":9}'
 * node scripts/addAddress.mjs address.json
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m'
}

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataPath = path.join(__dirname, '../public/adresses/dataAdresses.json')

if (!process.argv[2]) {
  log('❌ Erreur: Veuillez fournir les données JSON en argument ou un chemin de fichier', 'red')
  log(`Usage: node scripts/addAddress.mjs '<JSON>'`, 'yellow')
  log(`ou:    node scripts/addAddress.mjs <fichier.json>`, 'yellow')
  process.exit(1)
}

let addressData

try {
  // Vérifier si c'est un chemin de fichier
  const argPath = process.argv[2]
  if (fs.existsSync(argPath)) {
    // Lire depuis le fichier
    const fileContent = fs.readFileSync(argPath, 'utf-8')
    addressData = JSON.parse(fileContent)
  } else {
    // Parser comme JSON inline
    addressData = JSON.parse(process.argv[2])
  }
} catch (parseError) {
  log(`❌ Erreur de parsing JSON: ${parseError.message}`, 'red')
  process.exit(1)
}

try {
  const addressData = JSON.parse(process.argv[2])

  // Valider les champs obligatoires
  if (!addressData.title) {
    throw new Error('Le titre est obligatoire')
  }

  // Lire le fichier existant
  let addresses = []
  if (fs.existsSync(dataPath)) {
    const data = fs.readFileSync(dataPath, 'utf-8')
    addresses = JSON.parse(data)
  }

  // Générer un nouvel ID
  const newId = Math.max(...addresses.map((a) => a.id || 0), 0) + 1

  // Déterminer le logo basé sur le type
  const typeOfAdress = addressData.typeOfAdress || []
  let logo = 'mdiMapMarker'
  if (typeOfAdress.some((t) => t.toLowerCase().includes('restaurant'))) {
    logo = 'mdiSilverwareForkKnife'
  } else if (typeOfAdress.some((t) => t.toLowerCase().includes('bar'))) {
    logo = 'mdiWineGlass'
  } else if (typeOfAdress.some((t) => t.toLowerCase().includes('cafe'))) {
    logo = 'mdiCoffee'
  } else if (typeOfAdress.some((t) => t.toLowerCase().includes('musee'))) {
    logo = 'mdiBankOutline'
  }

  // Créer le nouvel objet adresse
  const newAddress = {
    id: newId,
    logo,
    typeOfAdress,
    title: addressData.title,
    locationName: addressData.locationName || '',
    latitude: parseFloat(addressData.latitude) || 0,
    longitude: parseFloat(addressData.longitude) || 0,
    mainPicSrc: addressData.mainPicSrc || '',
    additionalPicsSrc: addressData.additionalPicsSrc || [],
    description: addressData.description || '',
    googleMapsLink: addressData.googleMapsLink || '',
    ...(addressData.webSiteLink && { webSiteLink: addressData.webSiteLink }),
    ...(addressData.noteConsomables && { noteConsomables: parseInt(addressData.noteConsomables) }),
    ...(addressData.noteLieu && { noteLieu: parseInt(addressData.noteLieu) })
  }

  // Ajouter à la liste
  addresses.push(newAddress)

  // Sauvegarder le JSON
  fs.writeFileSync(dataPath, JSON.stringify(addresses, null, 2))

  log('✓ Adresse créée avec succès!', 'green')
  log(`  ID: ${newId}`, 'bright')
  log(`  Titre: ${newAddress.title}`, 'bright')
  log(`  Localisation: ${newAddress.locationName}`, 'bright')
} catch (error) {
  log(`❌ Erreur: ${error.message}`, 'red')
  process.exit(1)
}
