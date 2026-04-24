/**
 * Script de migration Cloudinary → R2
 * Pour chaque photo avec `full` (Cloudinary) et `url` vide, télécharge, resize et upload sur R2.
 *
 * Usage: npm run migrate:photos-r2
 */

import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import Database from 'better-sqlite3'
import { randomUUID } from 'crypto'
import dotenv from 'dotenv'
import path from 'path'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

dotenv.config()

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dbPath = path.resolve(__dirname, '../data/photo-map.db')
const db = new Database(dbPath)

const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
})

interface PhotoRow {
  id: number
  voyage_folder: string
  photo_id: number
  full: string
  url: string
  publicId: string | null
}

async function downloadImage(url: string): Promise<Buffer> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed to download ${url}: ${res.status} ${res.statusText}`)
  const arrayBuffer = await res.arrayBuffer()
  return Buffer.from(arrayBuffer)
}

async function resizeAndUpload(buffer: Buffer, folder: string): Promise<{ key: string; url: string }> {
  const resized = await sharp(buffer)
    .rotate()
    .resize(1400, 1400, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer()

  const key = `photos/voyages/${folder}/${randomUUID()}.webp`
  await r2Client.send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME!,
    Key: key,
    Body: resized,
    ContentType: 'image/webp',
  }))

  return { key, url: `${process.env.R2_PUBLIC_URL}/${key}` }
}

async function main() {
  const photos = db
    .prepare(`SELECT id, voyage_folder, photo_id, full, url, publicId FROM photos WHERE (url IS NULL OR url = '') AND full != ''`)
    .all() as PhotoRow[]

  console.log(`📦 ${photos.length} photos à migrer`)

  let success = 0
  let failed = 0

  for (let i = 0; i < photos.length; i++) {
    const photo = photos[i]
    const prefix = `[${i + 1}/${photos.length}] ${photo.voyage_folder}/${photo.photo_id}`

    try {
      process.stdout.write(`${prefix} — téléchargement...`)
      const buffer = await downloadImage(photo.full)

      process.stdout.write(` resize + upload R2...`)
      const { key, url } = await resizeAndUpload(buffer, photo.voyage_folder)

      db.prepare(`UPDATE photos SET url = ?, publicId = ? WHERE id = ?`).run(url, key, photo.id)
      process.stdout.write(` ✅\n`)
      success++
    } catch (err) {
      process.stdout.write(` ❌ ${err instanceof Error ? err.message : err}\n`)
      failed++
    }
  }

  console.log(`\n🎉 Migration terminée : ${success} réussies, ${failed} échouées`)
  db.close()
}

main().catch(console.error)
