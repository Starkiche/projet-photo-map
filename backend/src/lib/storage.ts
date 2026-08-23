import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3'

const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!
  }
})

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
