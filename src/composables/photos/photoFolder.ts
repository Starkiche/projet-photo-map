import type { IPhoto } from '@/interfaces/IPhoto'

export const extractFolderFromPublicId = (publicId: string): string => {
  const match = publicId.match(/^photos\/voyages\/([^/]+)/)
  return match && match[1] ? match[1] : ''
}

// Album d'une photo : renvoyé tel quel hors de son album (« Toutes mes photos »…), sinon déduit du fichier.
export const photoFolderOf = (photo: IPhoto): string =>
  photo.albumFolder || extractFolderFromPublicId(photo.publicId ?? '')

// Photos regroupées par album (actions groupées sur des photos de plusieurs albums : une requête par
// album). `folder` donné (page d'un album) : toutes dans ce même album.
export const groupPhotosByFolder = (photos: IPhoto[], folder?: string): Map<string, IPhoto[]> => {
  const groups = new Map<string, IPhoto[]>()
  for (const photo of photos) {
    const key = folder || photoFolderOf(photo)
    groups.set(key, [...(groups.get(key) ?? []), photo])
  }
  return groups
}
