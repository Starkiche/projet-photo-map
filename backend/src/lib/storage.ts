import { CopyObjectCommand, DeleteObjectCommand, DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { randomUUID } from 'crypto'
import sharp from 'sharp'
import pool from '../db.js'
import { SHARP_INPUT } from './sharpInput.js'

// Réglage global de sharp (vaut pour tout le processus) pour limiter la mémoire sur la petite
// instance de prod : pas de cache d'images décodées (inutile ici, chaque photo n'est traitée
// qu'une fois) et un seul fil de traitement par image. Un envoi de 25 photos d'un coup y faisait
// tomber le serveur en plein redimensionnement ; le frontend envoie aussi désormais par lots.
sharp.cache(false)
sharp.concurrency(1)


const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!
  }
})

// Captures d'écran insérées dans le contenu Markdown du centre d'aide (admin uniquement, voir
// routes/help.ts) — pas de ratio imposé (juste un plafond de largeur), la capture peut avoir
// n'importe quelle forme.
export async function uploadHelpImageToR2(buffer: Buffer): Promise<string> {
  const resized = await sharp(buffer, SHARP_INPUT).rotate().resize(1600, undefined, { withoutEnlargement: true }).webp({ quality: 85 }).toBuffer()
  const key = `photos/help/${randomUUID()}.webp`
  await r2Client.send(new PutObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key, Body: resized, ContentType: 'image/webp' }))
  return `${process.env.R2_PUBLIC_URL}/${key}`
}

// Quota de stockage par utilisateur, en Mo (10 Go) — place réellement occupée sur R2 par ses photos
// d'albums (tous leurs fichiers : version affichée, original, retouche, vidéo) et par les photos des
// adresses qu'il a créées (cf. lib/storageUsage.ts) ; pas les images de profil ni les lieux. Une
// photo pas encore mesurée compte pour la taille du fichier envoyé (`photos.size`, en Mo). Source
// unique : `users.ts` (affichage) et `voyages.ts` (application réelle à chaque ajout de photo)
// l'utilisent tous les deux d'ici pour ne jamais diverger.
export const USER_STORAGE_QUOTA_MB = 10 * 1024

// Place d'une photo en Mo, en SQL (alias `p`).
export const PHOTO_STORED_MB_SQL = 'COALESCE(p.r2_bytes / 1048576.0, p.size)'

export async function getUserPhotosUsageMb(userId: number | null): Promise<number> {
  if (userId === null) return 0
  const { rows } = await pool.query<{ total_mb: string }>(
    `SELECT (SELECT COALESCE(SUM(${PHOTO_STORED_MB_SQL}), 0) FROM photos p WHERE p.user_id = $1)
          + (SELECT COALESCE(SUM(a.r2_bytes), 0) / 1048576.0 FROM addresses a WHERE a.user_id = $1) AS total_mb`,
    [userId]
  )
  return Number(rows[0]?.total_mb ?? 0)
}

// Taille de chaque fichier sous un préfixe (clé → octets), par tranches de 1 000.
export async function listR2ObjectSizes(prefix: string): Promise<Map<string, number>> {
  const sizes = new Map<string, number>()
  let token: string | undefined
  do {
    const page = await r2Client.send(
      new ListObjectsV2Command({ Bucket: process.env.R2_BUCKET_NAME!, Prefix: prefix, ContinuationToken: token })
    )
    for (const o of page.Contents ?? []) if (o.Key) sizes.set(o.Key, o.Size ?? 0)
    token = page.IsTruncated ? page.NextContinuationToken : undefined
  } while (token)
  return sizes
}

// Copie côté R2, sans re-télécharger (copies des photos du Défi, cf. lib/challengePhotos.ts).
export async function copyR2Object(sourceKey: string, targetKey: string): Promise<void> {
  const bucket = process.env.R2_BUCKET_NAME!
  const encodedSource = sourceKey.split('/').map(encodeURIComponent).join('/')
  await r2Client.send(new CopyObjectCommand({ Bucket: bucket, Key: targetKey, CopySource: `${bucket}/${encodedSource}` }))
}

// `cacheControl` : durée de cache envoyée avec le fichier (ex. IMMUTABLE_CACHE, lib/cacheControl.ts).
export async function putR2Object(key: string, body: Buffer, contentType: string, cacheControl?: string): Promise<void> {
  await r2Client.send(
    new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: key,
      Body: body,
      ContentType: contentType,
      ...(cacheControl && { CacheControl: cacheControl })
    })
  )
}

// Contenu d'un objet privé (servi par le serveur après contrôle d'accès, ex. billet d'un voyage).
export async function getR2Object(key: string): Promise<Buffer> {
  const result = await r2Client.send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key }))
  return Buffer.from(await result.Body!.transformToByteArray())
}

// Lien de lecture signé (calculé ici, sans appel réseau), valable `expiresInSeconds` : le navigateur
// télécharge le fichier directement depuis R2 (originaux des photos, cf. lib/photoSource.ts), en
// pièce jointe sous `fileName`. Lecture par fetch() (ZIP construit dans le navigateur) : nécessite
// une règle CORS sur le bucket.
export async function signedR2GetUrl(key: string, fileName: string, expiresInSeconds: number): Promise<string> {
  const asciiName = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, "'")
  return getSignedUrl(
    r2Client,
    new GetObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
    }),
    { expiresIn: expiresInSeconds }
  )
}

// Envoi direct depuis le navigateur (photos d'album, cf. routes/voyages.ts, directUploadUrls) : lien
// d'écriture signé pour une clé et un type de fichier précis, valable `expiresInSeconds`. Le
// navigateur doit renvoyer exactement ce Content-Type. Nécessite une règle CORS (PUT) sur le bucket.
export async function signedR2PutUrl(key: string, contentType: string, expiresInSeconds: number): Promise<string> {
  return getSignedUrl(
    r2Client,
    new PutObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key, ContentType: contentType }),
    { expiresIn: expiresInSeconds }
  )
}

// Taille réelle d'un fichier sur R2 (octets), ou null s'il n'existe pas (envoi jamais arrivé).
export async function r2ObjectSize(key: string): Promise<number | null> {
  try {
    const head = await r2Client.send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key }))
    return head.ContentLength ?? 0
  } catch {
    return null
  }
}

// Début d'un fichier (EXIF d'un original envoyé directement par le navigateur), sans tout télécharger.
export async function getR2ObjectStart(key: string, bytes: number): Promise<Buffer> {
  const result = await r2Client.send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key, Range: `bytes=0-${bytes - 1}` }))
  return Buffer.from(await result.Body!.transformToByteArray())
}

export async function deleteR2Object(key: string): Promise<void> {
  await r2Client.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key }))
}

// Photos d'adresses/lieux (remplace l'ancien stockage GitHub + jsDelivr) : même traitement que les
// photos de voyages (`migratePhotosToR2.ts`) pour rester cohérent — resize 1400px + WebP 82%.
// `folder` reprend le même schéma que l'ancien chemin GitHub, ex. `adresses/{id}` ou `lieux/{id}`.
export async function uploadEntityPhotoToR2(buffer: Buffer, folder: string): Promise<string> {
  const resized = await sharp(buffer, SHARP_INPUT).rotate().resize(1400, 1400, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
  const key = `photos/${folder}/${randomUUID()}.webp`
  await r2Client.send(new PutObjectCommand({ Bucket: process.env.R2_BUCKET_NAME!, Key: key, Body: resized, ContentType: 'image/webp' }))
  return `${process.env.R2_PUBLIC_URL}/${key}`
}

// Copie, dans `folder`, une photo déjà stockée sur R2 sous `photos/` (ex. « Ajouter à mes adresses »
// depuis l'adresse de quelqu'un d'autre) : copie indépendante, qui survit à la suppression de
// l'originale. Renvoie la nouvelle URL, ou null pour une URL qui n'est pas un fichier à nous.
export async function copyEntityPhotoOnR2(url: string, folder: string): Promise<string | null> {
  const publicUrl = process.env.R2_PUBLIC_URL
  if (!publicUrl || !url.startsWith(`${publicUrl}/photos/`)) return null
  const sourceKey = url.slice(publicUrl.length + 1)
  const extension = sourceKey.match(/\.[a-z0-9]+$/i)?.[0] ?? '.webp'
  const key = `photos/${folder}/${randomUUID()}${extension}`
  await copyR2Object(sourceKey, key)
  return `${publicUrl}/${key}`
}

// Supprime tous les objets R2 sous un préfixe (ex. `photos/adresses/{id}/`) — remplace
// `deleteGithubFolder` pour la suppression d'une adresse/lieu ou d'un compte entier.
export async function deleteR2Folder(folder: string): Promise<void> {
  const bucket = process.env.R2_BUCKET_NAME!
  const prefix = `photos/${folder}/`
  const listed = await r2Client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix }))
  const keys = (listed.Contents ?? []).map(o => o.Key).filter((k): k is string => !!k)
  if (keys.length === 0) return
  await r2Client.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys.map(Key => ({ Key })) } }))
}

// Même garde que `deleteOwnedProfileImage` dans users.ts : ne supprime que les fichiers qu'on a
// nous-mêmes stockés sur R2 sous ce préfixe, jamais une URL externe arbitraire.
export async function deleteR2ObjectByUrl(url: string | null | undefined): Promise<void> {
  const publicUrl = process.env.R2_PUBLIC_URL
  if (!url || !publicUrl || !url.startsWith(`${publicUrl}/photos/`)) return
  await deleteR2Object(url.slice(publicUrl.length + 1))
}
