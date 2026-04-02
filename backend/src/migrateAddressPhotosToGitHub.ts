import 'dotenv/config'
import sharp from 'sharp'
import db from './db.js'

const GITHUB_OWNER = process.env.GITHUB_OWNER || ''
const GITHUB_REPO = process.env.GITHUB_ASSETS_REPO || ''
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || ''

interface AddressRow {
  id: number
  mainPicSrc: string
  additionalPicsSrc: string
}

async function downloadImage(url: string): Promise<Buffer> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Failed to download ${url}: ${response.statusText}`)
  return Buffer.from(await response.arrayBuffer())
}

async function uploadToGitHub(buffer: Buffer, filePath: string): Promise<string> {
  const compressed = await sharp(buffer).rotate().jpeg({ quality: 80 }).toBuffer()

  const response = await fetch(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${filePath}`, {
    method: 'PUT',
    headers: { 'Authorization': `Bearer ${GITHUB_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: `Migrate address photo ${filePath}`, content: compressed.toString('base64') })
  })

  if (!response.ok) throw new Error(`GitHub upload failed: ${response.statusText}`)
  return `https://cdn.jsdelivr.net/gh/${GITHUB_OWNER}/${GITHUB_REPO}@main/${filePath}`
}

function isCloudinaryUrl(url: string): boolean {
  return url.includes('res.cloudinary.com')
}

async function migrateUrl(url: string, addressId: number, index: number): Promise<string> {
  if (!isCloudinaryUrl(url)) return url
  console.log(`  Downloading: ${url}`)
  const buffer = await downloadImage(url)
  const filePath = `adresses/${addressId}/${Date.now()}_${index}.jpg`
  const newUrl = await uploadToGitHub(buffer, filePath)
  console.log(`  → ${newUrl}`)
  return newUrl
}

async function main() {
  if (!GITHUB_OWNER || !GITHUB_REPO || !GITHUB_TOKEN) {
    console.error('❌ Missing GITHUB_OWNER, GITHUB_ASSETS_REPO or GITHUB_TOKEN in environment')
    process.exit(1)
  }

  const rows = db.prepare('SELECT id, mainPicSrc, additionalPicsSrc FROM addresses').all() as AddressRow[]
  console.log(`[Migration] Found ${rows.length} addresses\n`)

  let migrated = 0

  for (const row of rows) {
    const additionalPicsSrc: string[] = JSON.parse(row.additionalPicsSrc)
    const hasCloudinary = isCloudinaryUrl(row.mainPicSrc) || additionalPicsSrc.some(isCloudinaryUrl)
    if (!hasCloudinary) continue

    console.log(`[Address ${row.id}]`)

    let newMainPicSrc = row.mainPicSrc
    if (isCloudinaryUrl(row.mainPicSrc)) {
      try {
        newMainPicSrc = await migrateUrl(row.mainPicSrc, row.id, 0)
      } catch (err) {
        console.error(`  ⚠️ Failed mainPic: ${err}`)
      }
    }

    const newAdditionalPicsSrc: string[] = []
    for (let i = 0; i < additionalPicsSrc.length; i++) {
      try {
        newAdditionalPicsSrc.push(await migrateUrl(additionalPicsSrc[i], row.id, i + 1))
      } catch (err) {
        console.error(`  ⚠️ Failed additionalPic[${i}]: ${err}`)
        newAdditionalPicsSrc.push(additionalPicsSrc[i])
      }
    }

    db.prepare('UPDATE addresses SET mainPicSrc = @mainPicSrc, additionalPicsSrc = @additionalPicsSrc WHERE id = @id').run({
      id: row.id,
      mainPicSrc: newMainPicSrc,
      additionalPicsSrc: JSON.stringify(newAdditionalPicsSrc)
    })

    migrated++
    console.log(`  ✅ Done\n`)
  }

  console.log(`[Migration] 🎉 ${migrated} addresses migrated`)
  db.close()
}

main().catch(err => {
  console.error('❌ Migration failed:', err)
  process.exit(1)
})
