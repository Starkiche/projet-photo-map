/**
 * Script de migration des données SQLite → PostgreSQL (Neon)
 *
 * Usage:
 *   DATABASE_URL=postgresql://... node --import tsx src/migrateToPostgres.ts
 */
import 'dotenv/config'
import Database from 'better-sqlite3'
import pg from 'pg'
import path from 'path'
import { readFileSync } from 'fs'

const { Pool } = pg

const sqlitePath = path.join(process.cwd(), 'data/photo-map.db')
const sqlite = new Database(sqlitePath, { readonly: true })

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
})

async function runSchema(client: pg.PoolClient) {
  const schemaPath = path.join(process.cwd(), 'src/schema.sql')
  const sql = readFileSync(schemaPath, 'utf-8')
  await client.query(sql)
  console.log('✅ Schema créé')
}

async function migrateAddresses(client: pg.PoolClient) {
  const rows = sqlite.prepare('SELECT * FROM addresses').all() as Record<string, unknown>[]
  for (const r of rows) {
    await client.query(
      `INSERT INTO addresses (id, "typeOfAdress", title, "pointsForts", "locationName", country, city,
         latitude, longitude, "mainPicSrc", "additionalPicsSrc", description,
         "googleMapsLink", "webSiteLink", "noteConsomables", "noteLieu")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT (id) DO NOTHING`,
      [r.id, r.typeOfAdress, r.title, r.pointsForts, r.locationName, r.country, r.city,
       r.latitude, r.longitude, r.mainPicSrc, r.additionalPicsSrc, r.description,
       r.googleMapsLink, r.webSiteLink, r.noteConsomables, r.noteLieu]
    )
  }
  await client.query(`SELECT setval('addresses_id_seq', COALESCE((SELECT MAX(id) FROM addresses), 1))`)
  console.log(`✅ Addresses: ${rows.length} lignes`)
}

async function migrateLieux(client: pg.PoolClient) {
  const rows = sqlite.prepare('SELECT * FROM lieux').all() as Record<string, unknown>[]
  for (const r of rows) {
    await client.query(
      `INSERT INTO lieux (id, nom, "nomNormalise", latitude, longitude, pays, stats, "titreAffiche", photo, "additionalPics", histoire, culture, "interetsAVisiter")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT (id) DO NOTHING`,
      [r.id, r.nom, r.nomNormalise, r.latitude, r.longitude, r.pays, r.stats,
       r.titreAffiche, r.photo, r.additionalPics ?? '[]', r.histoire, r.culture, r.interetsAVisiter]
    )
  }
  await client.query(`SELECT setval('lieux_id_seq', COALESCE((SELECT MAX(id) FROM lieux), 1))`)
  console.log(`✅ Lieux: ${rows.length} lignes`)
}

async function migrateVoyages(client: pg.PoolClient) {
  const rows = sqlite.prepare('SELECT * FROM voyages').all() as Record<string, unknown>[]
  for (const r of rows) {
    await client.query(
      `INSERT INTO voyages (id, folder, type, title, resume, country, locations, "startDate", "endDate", participants, picture, notes, day_adresses, spine_color, spine_pattern)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       ON CONFLICT (id) DO NOTHING`,
      [r.id, r.folder, r.type, r.title, r.resume, r.country, r.locations,
       r.startDate, r.endDate, r.participants, r.picture, r.notes,
       r.day_adresses, r.spine_color, r.spine_pattern]
    )
  }
  await client.query(`SELECT setval('voyages_id_seq', COALESCE((SELECT MAX(id) FROM voyages), 1))`)
  console.log(`✅ Voyages: ${rows.length} lignes`)
}

async function migratePhotos(client: pg.PoolClient) {
  const rows = sqlite.prepare('SELECT * FROM photos').all() as Record<string, unknown>[]
  for (const r of rows) {
    await client.query(
      `INSERT INTO photos (id, voyage_folder, photo_id, title, url, thumb, "full", type, latitude, longitude,
         size, date, time, "publicId", "isDisplayedOnHomePage", "isMain",
         "cameraModel", "largeurPX", "longueurPX", "sizeLevel", linked_address_id, linked_lieu_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
       ON CONFLICT (id) DO NOTHING`,
      [r.id, r.voyage_folder, r.photo_id, r.title, r.url ?? '', r.thumb, r.full, r.type,
       r.latitude, r.longitude, r.size, r.date, r.time, r.publicId,
       r.isDisplayedOnHomePage === 1, r.isMain === 1,
       r.cameraModel, r.largeurPX, r.longueurPX, r.sizeLevel,
       r.linked_address_id, r.linked_lieu_id]
    )
  }
  await client.query(`SELECT setval('photos_id_seq', COALESCE((SELECT MAX(id) FROM photos), 1))`)
  console.log(`✅ Photos: ${rows.length} lignes`)
}

async function migratePays(client: pg.PoolClient) {
  const rows = sqlite.prepare('SELECT * FROM pays').all() as Record<string, unknown>[]
  for (const r of rows) {
    await client.query(
      `INSERT INTO pays (id, nom, latitude, longitude, stats, histoire, culture, "interetsAVisiter")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (id) DO NOTHING`,
      [r.id, r.nom, r.latitude, r.longitude, r.stats, r.histoire, r.culture, r.interetsAVisiter]
    )
  }
  await client.query(`SELECT setval('pays_id_seq', COALESCE((SELECT MAX(id) FROM pays), 1))`)
  console.log(`✅ Pays: ${rows.length} lignes`)
}

async function migratePageViews(client: pg.PoolClient) {
  const rows = sqlite.prepare('SELECT * FROM page_views').all() as Record<string, unknown>[]
  for (const r of rows) {
    await client.query(
      `INSERT INTO page_views (id, path, created_at) VALUES ($1,$2,$3) ON CONFLICT (id) DO NOTHING`,
      [r.id, r.path, r.created_at]
    )
  }
  await client.query(`SELECT setval('page_views_id_seq', COALESCE((SELECT MAX(id) FROM page_views), 1))`)
  console.log(`✅ Page views: ${rows.length} lignes`)
}

async function main() {
  console.log('🚀 Début de la migration SQLite → Postgres...')
  const client = await pool.connect()
  try {
    await runSchema(client)
    await migrateAddresses(client)
    await migrateLieux(client)
    await migrateVoyages(client)
    await migratePhotos(client)
    await migratePays(client)
    await migratePageViews(client)
    console.log('\n🎉 Migration terminée avec succès !')
  } catch (err) {
    console.error('❌ Erreur lors de la migration:', err)
    process.exit(1)
  } finally {
    client.release()
    await pool.end()
    sqlite.close()
  }
}

main()
