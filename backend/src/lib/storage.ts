import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { randomUUID } from 'crypto'
import sharp from 'sharp'
import pool from '../db.js'

const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!
  }
})

// Captures d'écran insérées dans le contenu Markdown des tutoriels de page (admin uniquement,
// voir routes/settings.ts) — même esprit que `uploadProfileImageToR2` dans users.ts, mais pas de
// ratio imposé (juste un plafond de largeur) puisque la capture peut être n'importe quelle forme.
export async function uploadTutorialImageToR2(buffer: Buffer, pageKey: string): Promise<string> {
  const resized = await sharp(buffer).rotate().resize(1600, undefined, { withoutEnlargement: true }).webp({ quality: 85 }).toBuffer()
  const key = `photos/tutorials/${pageKey}/${randomUUID()}.webp`
  await r2Client.send(new PutObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key, Body: resized, ContentType: 'image/webp' }))
  return `${process.env.R2_PUBLIC_URL}/${key}`
}

// Quota de stockage par utilisateur, en Mo (10 Go) — porte uniquement sur les photos d'albums
// (`photos.size`), pas sur les images de profil (avatar/couverture/bio/couverture d'albums) ni
// sur les adresses/lieux (stockés sur GitHub, pas R2). Source unique : `users.ts` (affichage,
// `getMeStorage`) et `voyages.ts` (application réelle à chaque ajout de photo) l'utilisent tous
// les deux d'ici pour ne jamais diverger.
export const USER_STORAGE_QUOTA_MB = 10 * 1024

export async function getUserPhotosUsageMb(userId: number | null): Promise<number> {
  if (userId === null) return 0
  const { rows } = await pool.query<{ total_mb: string }>(
    'SELECT COALESCE(SUM(size), 0) AS total_mb FROM photos WHERE user_id = $1',
    [userId]
  )
  return Number(rows[0]?.total_mb ?? 0)
}

export async function deleteR2Object(key: string): Promise<void> {
  await r2Client.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key }))
}

// Même garde que `deleteOwnedProfileImage` dans users.ts : ne supprime que les fichiers qu'on a
// nous-mêmes stockés sur R2 sous ce préfixe, jamais une URL externe arbitraire.
export async function deleteR2ObjectByUrl(url: string | null | undefined): Promise<void> {
  const publicUrl = process.env.R2_PUBLIC_URL
  if (!url || !publicUrl || !url.startsWith(`${publicUrl}/photos/`)) return
  await deleteR2Object(url.slice(publicUrl.length + 1))
}

// Supprime tous les fichiers d'un dossier du repo GitHub `photo-map-assets` (adresses/lieux).
// Même logique que `deleteAddressFolderFromGitHub` dans addresses.ts, partagée ici pour être
// réutilisable aussi pour les dossiers de lieux (backend/src/routes/lieux.ts) lors de la
// suppression d'un compte.
export async function deleteGithubFolder(folder: string): Promise<void> {
  const owner = process.env.GITHUB_OWNER || ''
  const repo = process.env.GITHUB_ASSETS_REPO || ''
  const token = process.env.GITHUB_TOKEN || ''

  const listResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${folder}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  if (!listResponse.ok) return
  const files = await listResponse.json() as { path: string; sha: string }[]

  for (const file of files) {
    await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${file.path}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Delete ${file.path}`, sha: file.sha })
    })
  }
}
