import type { BadgeCategory, BadgeTier, ChallengeAchievementKey } from '@/services/usersService'
import type { IVoyage } from './IVoyage'

// Rangement de la bibliothèque d'albums, tel qu'enregistré (backend routes/library.ts) : une liste
// d'étages, chacun avec son étiquette et ce qui y est posé dans l'ordre, sur une seule rangée qu'on
// fait défiler (PC comme téléphone) : des albums (leur id) et des objets (leur clé, cf.
// ILibraryObject).
export type ILibraryItemRef = number | string
export interface ILibraryShelf {
  id: string
  label: string
  items: ILibraryItemRef[]
}
export interface ILibraryLayout {
  shelves: ILibraryShelf[]
}

// Objet posé sur l'étagère, entre les albums. Gagnés (uniques, gratuits) : médaille, une par
// catégorie de badge au plus haut palier (`badge:<catégorie>`) ; coupe, un succès du Défi
// (`cup:<succès>`) ; globe, appareil photo, valise, tirés des statistiques du profil
// (`earn:globe|camera|suitcase`). Déco (premium, posable plusieurs fois) : plante, longue-vue
// (`deco:<type>-<suffixe>`), cadre avec une photo (`frame:<id photo>-<suffixe>`).
export type ILibraryDecoType = 'plant' | 'spyglass'
export type ILibraryObject =
  | { key: string; type: 'globe'; countries: number; topCountries: string[] }
  | { key: string; type: 'camera'; model: string; count: number }
  | { key: string; type: 'suitcase'; countries: number; topCountries: string[] }
  | { key: string; type: 'deco'; deco: ILibraryDecoType }
  | { key: string; type: 'frame'; photoId: number; url: string }
  | {
      key: string
      type: 'medal'
      category: BadgeCategory
      tier: BadgeTier
      label: string
      count: number
      // Seuil du palier suivant (null = palier maximum atteint).
      nextThreshold: number | null
    }
  | {
      key: string
      type: 'cup'
      achievement: ChallengeAchievementKey
      label: string
      description: string
    }

// Ce qui est posé sur une rangée, avec l'album ou l'objet lui-même. `key` est unique dans la
// bibliothèque (`a:<id>` pour un album, la clé de l'objet sinon).
export type ILibraryItem = { kind: 'album'; key: string; voyage: IVoyage } | { kind: 'object'; key: string; object: ILibraryObject }

// Même rangement, avec les albums et les objets eux-mêmes (affichage, et brouillon du mode « Ranger »).
export interface ILibraryResolvedShelf {
  id: string
  label: string
  items: ILibraryItem[]
}
export interface ILibraryResolved {
  shelves: ILibraryResolvedShelf[]
  // Albums absents du rangement (nouveaux, ou jamais rangés).
  unsorted: ILibraryItem[]
  // Objets obtenus mais pas exposés (tiroir « Objets à exposer » du mode « Ranger »).
  drawer: ILibraryItem[]
}
