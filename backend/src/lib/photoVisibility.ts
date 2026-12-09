// Visibilité photo par photo (cf. docs/spec/albums.md, visibilité des photos) : dans un album, chaque
// photo est 'public' | 'followers' | 'private'. L'album reste un plafond — pour voir une photo, il
// faut d'abord pouvoir voir son album (règles existantes, canViewAlbum), puis la photo elle-même :
//  - public    : tous ceux qui voient l'album ;
//  - followers : son auteur, ses abonnés, et les « initiés » de l'album (créateur et membres d'un
//                album partagé — ils étaient du voyage) ;
//  - private   : son auteur uniquement.
// Toute autre valeur historique ('friends'…) est traitée comme privée. Une photo masquée n'apparaît
// nulle part (ni compteur, ni couverture, ni carte) pour ceux qui ne peuvent pas la voir.
// Les vues communautaires (Défi, globe de la communauté, recherche par thème…) ne prennent que les
// photos publiques d'albums publics : cf. PUBLIC_PHOTO_SQL.
import type { Pool, PoolClient } from 'pg'
import pool from '../db.js'
import type { AuthRequest } from '../middleware/auth.js'
import { currentUserId } from './ownership.js'

export const PHOTO_VISIBILITIES = ['public', 'followers', 'private'] as const
export type PhotoVisibility = (typeof PHOTO_VISIBILITIES)[number]

export function isPhotoVisibility(value: unknown): value is PhotoVisibility {
  return typeof value === 'string' && (PHOTO_VISIBILITIES as readonly string[]).includes(value)
}

// ─── L'album contraint les visibilités possibles de ses photos ──────────────────────────────
//  - album public    : public, abonnés ou privé ;
//  - album abonnés   : abonnés ou privé (ses photos publiques passent en abonnés) ;
//  - album privé     : privé seulement (toutes ses photos passent en privé).
// Une nouvelle photo prend la visibilité de son album. Quand l'album s'ouvre (privé → abonnés /
// public, abonnés → public), ses photos ne s'ouvrent que si le propriétaire le demande
// (`openPhotos`) : celles qui avaient l'ancienne visibilité de l'album prennent la nouvelle.
const RANK: Record<PhotoVisibility, number> = { public: 0, followers: 1, private: 2 }

// Album partagé (comme un album partagé Google Photos) : toutes ses photos sont publiques, c.-à-d.
// visibles par tous ceux qui voient l'album (public ou abonnés), et leur visibilité n'est pas
// modifiable. Clé 'shared' à passer à la place de la visibilité de l'album dans les fonctions ci-dessous.
export const SHARED_ALBUM_KEY = 'shared'
export const albumVisibilityKey = (album: { visibility: string; is_shared?: boolean | null }) =>
  album.is_shared ? SHARED_ALBUM_KEY : album.visibility

// Visibilité d'album ramenée à un palier photo ('friends', orphelin, = privé)
export function albumPhotoCeiling(albumVisibility: string): PhotoVisibility {
  return albumVisibility === 'public' || albumVisibility === SHARED_ALBUM_KEY
    ? 'public'
    : albumVisibility === 'followers'
      ? 'followers'
      : 'private'
}

// Visibilité d'une photo qu'on ajoute : celle choisie avant l'envoi si elle est valide, ramenée dans
// ce qu'autorise l'album (ex : « public » dans un album privé → privé) ; sinon celle de l'album.
export function uploadVisibility(requested: unknown, albumVisibility: string): PhotoVisibility {
  return isPhotoVisibility(requested) ? clampPhotoVisibility(requested, albumVisibility) : albumPhotoCeiling(albumVisibility)
}

const photoRank = (visibility: string) => RANK[isPhotoVisibility(visibility) ? visibility : 'private']

export function allowedPhotoVisibilities(albumVisibility: string): PhotoVisibility[] {
  if (albumVisibility === SHARED_ALBUM_KEY) return ['public']
  const ceiling = RANK[albumPhotoCeiling(albumVisibility)]
  return PHOTO_VISIBILITIES.filter((v) => RANK[v] >= ceiling)
}

// La plus restrictive des deux : visibilité d'une photo ramenée dans ce qu'autorise son album
export function clampPhotoVisibility(photoVisibility: string, albumVisibility: string): PhotoVisibility {
  if (albumVisibility === SHARED_ALBUM_KEY) return 'public'
  const ceiling = albumPhotoCeiling(albumVisibility)
  return photoRank(photoVisibility) >= RANK[ceiling] ? (isPhotoVisibility(photoVisibility) ? photoVisibility : 'private') : ceiling
}

// Équivalent SQL de clampPhotoVisibility (colonne `column`, visibilité d'album en paramètre `albumParam`)
export const clampPhotoVisibilitySql = (column: string, albumParam: string) =>
  `CASE WHEN ${albumParam} = 'shared' THEN 'public'
        WHEN ${albumParam} = 'public' THEN ${column}
        WHEN ${albumParam} = 'followers' THEN (CASE WHEN ${column} = 'public' THEN 'followers' ELSE ${column} END)
        ELSE 'private' END`

// Changement de visibilité d'un album : ses photos plus ouvertes que le nouvel album s'y alignent ;
// s'il s'ouvre et que `openPhotos`, celles qui avaient l'ancienne visibilité prennent la nouvelle.
export async function applyAlbumVisibilityToPhotos(
  folder: string,
  previousAlbumVisibility: string,
  nextAlbumVisibility: string,
  openPhotos: boolean
): Promise<void> {
  const previous = albumPhotoCeiling(previousAlbumVisibility)
  const next = albumPhotoCeiling(nextAlbumVisibility)
  if (RANK[next] < RANK[previous] && openPhotos) {
    // Ancien palier « privé » : y compris les valeurs historiques ('friends'…)
    await pool.query(
      previous === 'private'
        ? `UPDATE photos SET visibility = $1 WHERE voyage_folder = $2 AND visibility NOT IN ('public', 'followers')`
        : 'UPDATE photos SET visibility = $1 WHERE voyage_folder = $2 AND visibility = $3',
      previous === 'private' ? [next, folder] : [next, folder, previous]
    )
  }
  await pool.query(
    `UPDATE photos SET visibility = ${clampPhotoVisibilitySql('visibility', '$1')}
      WHERE voyage_folder = $2 AND visibility IS DISTINCT FROM (${clampPhotoVisibilitySql('visibility', '$1')})`,
    [nextAlbumVisibility, folder]
  )
}

// ─── Couverture d'un album ──────────────────────────────────────────────────────────────────
// Seule une photo (pas une vidéo) au moins aussi ouverte que l'album peut en être la couverture :
// publique pour un album public, publique ou abonnés pour un album abonnés, n'importe laquelle pour
// un album privé. La couverture vue par le propriétaire est ainsi celle que voient ses visiteurs.
export function canBeAlbumCover(photoVisibility: string, albumVisibility: string): boolean {
  const ceiling = albumPhotoCeiling(albumVisibility)
  return ceiling === 'private' || photoRank(photoVisibility) <= RANK[ceiling]
}

type Queryable = Pick<Pool | PoolClient, 'query'>

// Couverture de l'album remise d'aplomb après un changement (ajout, suppression, déplacement de
// photos, changement de visibilité) : la couverture actuelle si elle reste possible, sinon la
// première photo possible dans l'ordre de l'album (aucune : album sans couverture). Met à jour
// `voyages.picture` et `photos.isMain`, et renvoie la couverture.
export async function refreshAlbumCover(folder: string, db: Queryable = pool): Promise<string> {
  const { rows: albums } = await db.query<{ id: number; picture: string | null; visibility: string; is_shared: boolean | null }>(
    'SELECT id, picture, visibility, is_shared FROM voyages WHERE folder = $1',
    [folder]
  )
  const album = albums[0]
  if (!album) return ''
  const { rows: photos } = await db.query<{ id: number; url: string; full: string | null; visibility: string }>(
    `SELECT id, url, "full", visibility FROM photos
      WHERE voyage_folder = $1 AND COALESCE(type, 'image') <> 'video' AND COALESCE(url, '') <> ''
      ORDER BY "displayOrder" ASC, id ASC`,
    [folder]
  )
  const albumKey = albumVisibilityKey(album)
  const candidates = photos.filter((p) => canBeAlbumCover(p.visibility, albumKey))
  const current = album.picture ? candidates.find((p) => p.url === album.picture || p.full === album.picture) : undefined
  const cover = current ?? candidates[0]
  const picture = cover?.url ?? ''
  if (picture !== (album.picture ?? '')) await db.query('UPDATE voyages SET picture = $1 WHERE id = $2', [picture, album.id])
  await db.query('UPDATE photos SET "isMain" = (id = $1) WHERE voyage_folder = $2 AND "isMain" IS DISTINCT FROM (id = $1)', [
    cover?.id ?? 0,
    folder
  ])
  return picture
}

// Photo publique d'un album public : seul contenu repris par les vues communautaires.
export const publicPhotoSql = (photoAlias: string, voyageAlias: string) =>
  `(${photoAlias}.visibility = 'public' AND ${voyageAlias}.visibility = 'public')`

// Clause SQL « la photo est visible par ce visiteur au niveau de la photo » (l'accès à l'album est
// vérifié à part). `viewerParam` : le paramètre SQL contenant l'id du visiteur ($n), ou null pour
// un visiteur non connecté.
export function photoLevelSql(photoAlias: string, voyageAlias: string, viewerParam: string | null): string {
  if (viewerParam === null) return `(${photoAlias}.visibility = 'public')`
  return `(${photoAlias}.visibility = 'public'
    OR ${photoAlias}.user_id = ${viewerParam}
    OR (${photoAlias}.visibility = 'followers' AND (
      ${voyageAlias}.user_id = ${viewerParam}
      OR ${photoAlias}.user_id IN (SELECT followed_id FROM follows WHERE follower_id = ${viewerParam})
      OR EXISTS (SELECT 1 FROM voyage_members vm
                  WHERE vm.voyage_id = ${voyageAlias}.id AND vm.user_id = ${viewerParam} AND vm.status = 'accepted'))))`
}

// Clause SQL « l'album est visible par ce visiteur », équivalent SQL de canViewAlbum
// (lib/sharedAlbums.ts) : public, son créateur, ses membres / invités, ses abonnés (album
// « abonnés »), et pour un album partagé « abonnés », les abonnés de ses membres.
export function albumLevelSql(voyageAlias: string, viewerParam: string | null): string {
  const v = voyageAlias
  if (viewerParam === null) return `(${v}.visibility = 'public')`
  return `(${v}.visibility = 'public'
    OR ${v}.user_id = ${viewerParam}
    OR EXISTS (SELECT 1 FROM voyage_members vm WHERE vm.voyage_id = ${v}.id AND vm.user_id = ${viewerParam})
    OR (${v}.visibility = 'followers' AND (
      ${v}.user_id IN (SELECT followed_id FROM follows WHERE follower_id = ${viewerParam})
      OR (${v}.is_shared AND EXISTS (
        SELECT 1 FROM follows f JOIN voyage_members vm ON vm.user_id = f.followed_id
         WHERE f.follower_id = ${viewerParam} AND vm.voyage_id = ${v}.id AND vm.status = 'accepted')))))`
}

// Photo visible par ce visiteur : son album ET la photo elle-même.
export const visiblePhotoSql = (photoAlias: string, voyageAlias: string, viewerParam: string | null) =>
  `(${albumLevelSql(voyageAlias, viewerParam)} AND ${photoLevelSql(photoAlias, voyageAlias, viewerParam)})`

// Photos d'un profil vues par un visiteur (compteurs, statistiques, globe du profil) : à utiliser
// avec `FROM photos p JOIN voyages v ON v.folder = p.voyage_folder WHERE ${where}`. Le propriétaire
// voit toutes les siennes.
export const PROFILE_PHOTOS_FROM = 'photos p JOIN voyages v ON v.folder = p.voyage_folder'

export function profilePhotoScope(ownerId: number, viewerId: number | null): { where: string; params: unknown[] } {
  if (viewerId === ownerId) return { where: 'p.user_id = $1', params: [ownerId] }
  return viewerId === null
    ? { where: `p.user_id = $1 AND ${visiblePhotoSql('p', 'v', null)}`, params: [ownerId] }
    : { where: `p.user_id = $1 AND ${visiblePhotoSql('p', 'v', '$2')}`, params: [ownerId, viewerId] }
}

// Contexte d'un visiteur pour un album donné, pour filtrer des photos déjà chargées en mémoire.
export interface PhotoViewerContext {
  viewerId: number | null
  // Créateur ou membre accepté de l'album : voit les photos « abonnés » de tous
  isInsider: boolean
  // Auteurs suivis par le visiteur
  followedIds: Set<number>
}

export async function photoViewerContext(
  req: AuthRequest,
  album: { id: number; user_id: number | null }
): Promise<PhotoViewerContext> {
  const viewerId = currentUserId(req)
  if (viewerId === null) return { viewerId, isInsider: false, followedIds: new Set() }
  const [{ rows: follows }, { rows: member }] = await Promise.all([
    pool.query<{ followed_id: number }>('SELECT followed_id FROM follows WHERE follower_id = $1', [viewerId]),
    pool.query(`SELECT 1 FROM voyage_members WHERE voyage_id = $1 AND user_id = $2 AND status = 'accepted' LIMIT 1`, [
      album.id,
      viewerId
    ])
  ])
  return {
    viewerId,
    isInsider: album.user_id === viewerId || member.length > 0,
    followedIds: new Set(follows.map((f) => f.followed_id))
  }
}

export function canSeePhoto(photo: { visibility: string; user_id: number | null }, ctx: PhotoViewerContext): boolean {
  if (photo.visibility === 'public') return true
  if (ctx.viewerId === null) return false
  if (photo.user_id === ctx.viewerId) return true
  if (photo.visibility !== 'followers') return false
  return ctx.isInsider || (photo.user_id !== null && ctx.followedIds.has(photo.user_id))
}

// Albums listés pour un visiteur : nombre de photos et couverture recalculés sur les seules photos
// qu'il peut voir (une couverture privée ne doit pas s'afficher, ni être comptée). Pour le
// propriétaire, rien ne change. Modifie les lignes en place et les renvoie.
export async function applyPhotoVisibilityToAlbums<
  T extends {
    id: number
    folder: string
    user_id: number | null
    picture?: string | null
    photo_count?: string | number
    cover_thumb?: string | null
    cover_thumb_src?: string | null
  }
>(albums: T[], req: AuthRequest): Promise<T[]> {
  const viewerId = currentUserId(req)
  const others = albums.filter((a) => viewerId === null || a.user_id !== viewerId)
  if (!others.length) return albums
  const folders = others.map((a) => a.folder)
  // Pas de photo restreinte dans ces albums (cas le plus courant) : rien à recalculer
  const { rows: restricted } = await pool.query<{ voyage_folder: string }>(
    `SELECT DISTINCT voyage_folder FROM photos WHERE voyage_folder = ANY($1::text[]) AND visibility <> 'public'`,
    [folders]
  )
  if (!restricted.length) return albums
  const restrictedFolders = new Set(restricted.map((r) => r.voyage_folder))
  const targets = others.filter((a) => restrictedFolders.has(a.folder))
  const params: unknown[] = [targets.map((a) => a.folder)]
  if (viewerId !== null) params.push(viewerId)
  const visible = photoLevelSql('p', 'v', viewerId !== null ? '$2' : null)
  const [{ rows: counts }, { rows: visibleUrls }, { rows: firstVisible }] = await Promise.all([
    pool.query<{ folder: string; count: string }>(
      `SELECT v.folder, COUNT(p.id) AS count FROM voyages v JOIN photos p ON p.voyage_folder = v.folder
        WHERE v.folder = ANY($1::text[]) AND ${visible} GROUP BY v.folder`,
      params
    ),
    pool.query<{ folder: string; url: string }>(
      `SELECT v.folder, p.url FROM voyages v JOIN photos p ON p.voyage_folder = v.folder AND p.url = v.picture
        WHERE v.folder = ANY($1::text[]) AND ${visible}`,
      params
    ),
    pool.query<{ folder: string; url: string }>(
      `SELECT DISTINCT ON (v.folder) v.folder, p.url FROM voyages v JOIN photos p ON p.voyage_folder = v.folder
        WHERE v.folder = ANY($1::text[]) AND p.type = 'image' AND p.url <> '' AND ${visible}
        ORDER BY v.folder, p."displayOrder" ASC, p.id ASC`,
      params
    )
  ])
  const countByFolder = new Map(counts.map((c) => [c.folder, Number(c.count)]))
  const coverVisible = new Set(visibleUrls.map((r) => r.folder))
  const fallbackCover = new Map(firstVisible.map((r) => [r.folder, r.url]))
  for (const album of targets) {
    if ('photo_count' in album) album.photo_count = countByFolder.get(album.folder) ?? 0
    // Couverture issue d'une photo que le visiteur ne voit pas : remplacée par la première photo
    // visible (sans miniature dédiée : le front retombe sur `picture`)
    if (album.picture && !coverVisible.has(album.folder)) {
      const { rows: isPhoto } = await pool.query('SELECT 1 FROM photos WHERE voyage_folder = $1 AND url = $2 LIMIT 1', [
        album.folder,
        album.picture
      ])
      if (isPhoto.length) {
        album.picture = fallbackCover.get(album.folder) ?? ''
        album.cover_thumb = null
        album.cover_thumb_src = null
      }
    }
  }
  return albums
}
