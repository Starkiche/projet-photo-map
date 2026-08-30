/**
 * Migration GitHub (photo-map-assets + jsDelivr) → R2 pour les photos d'adresses et de lieux.
 * Télécharge chaque photo encore hébergée sur GitHub, la recompresse (1400px, WebP 82%, même
 * traitement que les photos de voyages) et l'uploade sur R2, puis met à jour la ligne DB
 * correspondante. Les fichiers GitHub ne sont PAS supprimés par ce script — ça reste une étape
 * manuelle séparée une fois la migration vérifiée.
 *
 * Usage: npm run migrate:addresses-lieux-r2
 */

import 'dotenv/config'
import pool from './db.js'
import { uploadEntityPhotoToR2 } from './lib/storage.js'

const JSDELIVR_PREFIX_RE = /^https:\/\/cdn\.jsdelivr\.net\/gh\/[^/]+\/[^@]+@main\//

interface AddressRow {
  id: number
  mainPicSrc: string
  additionalPicsSrc: string
}

interface LieuRow {
  id: number
  photo: string | null
  additionalPics: string
}

function parseJsonArray(text: string | null | undefined): string[] {
  try {
    const arr = JSON.parse(text || '[]')
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

async function downloadImage(url: string): Promise<Buffer> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Download failed ${res.status} ${res.statusText}`)
  return Buffer.from(await res.arrayBuffer())
}

let migrated = 0
let failed = 0
let skipped = 0

/** Migre une seule URL si elle pointe vers GitHub/jsDelivr, sinon la laisse inchangée. */
async function migrateUrl(url: string, folder: string, label: string): Promise<string> {
  if (!JSDELIVR_PREFIX_RE.test(url)) {
    skipped++
    return url
  }
  try {
    const buffer = await downloadImage(url)
    const newUrl = await uploadEntityPhotoToR2(buffer, folder)
    migrated++
    process.stdout.write(`  ✅ ${label}\n`)
    return newUrl
  } catch (err) {
    failed++
    process.stdout.write(`  ❌ ${label}: ${err instanceof Error ? err.message : err}\n`)
    return url
  }
}

async function migrateAddresses() {
  const { rows } = await pool.query<AddressRow>('SELECT id, "mainPicSrc", "additionalPicsSrc" FROM addresses')
  console.log(`\n📦 ${rows.length} adresses à traiter`)

  for (const row of rows) {
    const folder = `adresses/${row.id}`
    const additional = parseJsonArray(row.additionalPicsSrc)
    let changed = false

    let mainPicSrc = row.mainPicSrc
    if (mainPicSrc && JSDELIVR_PREFIX_RE.test(mainPicSrc)) {
      mainPicSrc = await migrateUrl(mainPicSrc, folder, `address ${row.id} mainPic`)
      changed = true
    }

    const newAdditional: string[] = []
    for (let i = 0; i < additional.length; i++) {
      const url = additional[i]
      const migratedUrl = await migrateUrl(url, folder, `address ${row.id} additionalPic[${i}]`)
      if (migratedUrl !== url) changed = true
      newAdditional.push(migratedUrl)
    }

    if (changed) {
      await pool.query('UPDATE addresses SET "mainPicSrc" = $1, "additionalPicsSrc" = $2 WHERE id = $3',
        [mainPicSrc, JSON.stringify(newAdditional), row.id])
    }
  }
}

async function migrateLieux() {
  const { rows } = await pool.query<LieuRow>('SELECT id, photo, "additionalPics" FROM lieux')
  console.log(`\n📦 ${rows.length} lieux à traiter`)

  for (const row of rows) {
    const folder = `lieux/${row.id}`
    const additional = parseJsonArray(row.additionalPics)
    let changed = false

    let photo = row.photo ?? ''
    if (photo && JSDELIVR_PREFIX_RE.test(photo)) {
      photo = await migrateUrl(photo, folder, `lieu ${row.id} photo`)
      changed = true
    }

    const newAdditional: string[] = []
    for (let i = 0; i < additional.length; i++) {
      const url = additional[i]
      const migratedUrl = await migrateUrl(url, folder, `lieu ${row.id} additionalPic[${i}]`)
      if (migratedUrl !== url) changed = true
      newAdditional.push(migratedUrl)
    }

    if (changed) {
      await pool.query('UPDATE lieux SET photo = $1, "additionalPics" = $2 WHERE id = $3',
        [photo || null, JSON.stringify(newAdditional), row.id])
    }
  }
}

async function main() {
  await migrateAddresses()
  await migrateLieux()

  console.log(`\n🎉 Migration terminée : ${migrated} migrées, ${skipped} ignorées (déjà hors GitHub), ${failed} échouées`)
  if (failed > 0) {
    console.log('⚠️  Des photos ont échoué — elles gardent leur ancienne URL GitHub, relancer le script pour réessayer (idempotent).')
  }
  console.log('\nℹ️  Les fichiers GitHub n\'ont pas été supprimés. Étape de nettoyage à faire séparément une fois la migration vérifiée.')

  await pool.end()
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
