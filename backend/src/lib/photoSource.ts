// Fichier d'origine d'une photo, tel qu'envoyé (avant sa réduction en WebP pour l'affichage) :
// colonnes photos.source_key, source_size (octets), source_mime, source_name. Sa version retouchée
// en pleine résolution (JPEG, cf. routes/photoEdit.ts) : photos.edited_key. Les deux sont rangés
// dans photos/voyages/<album>/originals/, dans le même bucket R2 que les WebP, et partent avec la
// photo (suppression d'une photo, d'un album, d'un compte, nettoyage de fin de premium, membre
// retiré d'un album partagé). Photos envoyées avant leur mise en place : pas d'original.
//
// Téléchargement : lien R2 signé de quelques minutes, le navigateur récupère le fichier directement
// (sans passer par le serveur) — version retouchée si elle existe, sinon l'original.
import { randomUUID } from 'crypto'
import { copyR2Object, putR2Object, signedR2GetUrl } from './storage.js'

export interface PhotoSource {
  key: string
  size: number
  mime: string
  name: string
}

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/gif': 'gif',
  'image/tiff': 'tif',
  'image/bmp': 'bmp',
  'image/avif': 'avif'
}

// Extension du nom d'origine, sinon déduite du type.
export const sourceExtension = (name: string, mime: string): string =>
  /\.([a-z0-9]{2,5})$/i.exec(name)?.[1]?.toLowerCase() ?? EXTENSION_BY_MIME[mime] ?? 'bin'

const sourceKeyFor = (folder: string, extension: string) => `photos/voyages/${folder}/originals/${randomUUID()}.${extension}`

export async function uploadPhotoSource(buffer: Buffer, folder: string, name: string, mime: string): Promise<PhotoSource> {
  const key = sourceKeyFor(folder, sourceExtension(name, mime))
  await putR2Object(key, buffer, mime || 'application/octet-stream')
  return { key, size: buffer.length, mime, name }
}

// Clé d'un original envoyé directement par le navigateur (routes/voyages.ts, directUploadUrls).
export const newPhotoSourceKey = (folder: string, name: string, mime: string): string => sourceKeyFor(folder, sourceExtension(name, mime))

// Version retouchée en pleine résolution (rendu JPEG de l'éditeur).
export async function uploadEditedSource(buffer: Buffer, folder: string): Promise<string> {
  const key = sourceKeyFor(folder, 'jpg')
  await putR2Object(key, buffer, 'image/jpeg')
  return key
}

// Copie d'un original vers un autre album (copie de photo, duplication d'album).
export async function copyPhotoSourceFile(key: string, targetFolder: string): Promise<string> {
  const targetKey = sourceKeyFor(targetFolder, /\.(\w+)$/.exec(key)?.[1] ?? 'bin')
  await copyR2Object(key, targetKey)
  return targetKey
}

// Colonnes à lire pour supprimer les fichiers d'une photo, et clés correspondantes (avec la
// miniature de la page « Toutes mes photos », lib/gridThumbs.ts).
export const SOURCE_KEYS_SQL = 'source_key, edited_key, grid_thumb_key, row_thumb_key'
export const sourceKeysOf = (row: { source_key?: string | null; edited_key?: string | null; grid_thumb_key?: string | null; row_thumb_key?: string | null }): string[] =>
  [row.source_key, row.edited_key, row.grid_thumb_key, row.row_thumb_key].filter((key): key is string => !!key)

// Fichier proposé au téléchargement : version retouchée si elle existe, sinon l'original.
export function downloadableSource(row: {
  title: string | null
  source_key: string | null
  source_name: string | null
  source_size: number | string | null
  edited_key: string | null
}): { key: string; fileName: string; size: number | null } | null {
  const baseName = (row.source_name || row.title || 'photo').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 150)
  if (row.edited_key) {
    return { key: row.edited_key, fileName: `${baseName.replace(/\.[^.]+$/, '')} (retouchée).jpg`, size: null }
  }
  if (row.source_key) {
    // Nom d'origine sans extension (titre modifié) : celle du fichier stocké.
    const fileName = /\.[a-z0-9]{2,5}$/i.test(baseName) ? baseName : `${baseName}.${/\.(\w+)$/.exec(row.source_key)?.[1] ?? 'jpg'}`
    return { key: row.source_key, fileName, size: row.source_size === null ? null : Number(row.source_size) }
  }
  return null
}

// Lien de téléchargement direct, avec le nom de fichier proposé : 10 min pour une photo, plus pour
// un ZIP d'album (fichiers récupérés l'un après l'autre, parfois sur une connexion lente).
export const SINGLE_DOWNLOAD_TTL_SECONDS = 600
export const ALBUM_DOWNLOAD_TTL_SECONDS = 6 * 3600
export const signedSourceUrl = (key: string, fileName: string, expiresInSeconds = SINGLE_DOWNLOAD_TTL_SECONDS): Promise<string> =>
  signedR2GetUrl(key, fileName, expiresInSeconds)
