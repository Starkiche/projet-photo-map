import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'

// Albums préférés épinglés sur le profil : même valeur que MAX_FAVORITE_ALBUMS côté backend
// (routes/users.ts), qui fait foi et refuse tout dépassement.
export const MAX_FAVORITE_ALBUMS = 3

// Albums préférés d'un profil, dans l'ordre choisi, parmi ses albums visibles par le visiteur (la
// liste du profil contient aussi les albums partagés dont il est membre : on ne garde que les siens).
export const favoriteAlbumsOf = (albums: IVoyage[], username: string): IVoyage[] =>
  albums
    .filter((album) => album.ownerUsername === username && album.favoriteOrder != null)
    .sort((a, b) => a.favoriteOrder! - b.favoriteOrder!)
    .slice(0, MAX_FAVORITE_ALBUMS)
