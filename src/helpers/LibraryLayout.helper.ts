import { albumDate, getVoyageYear } from '@/helpers/VoyageFilter.helper'
import type { BadgeCatalogEntry, ChallengeAchievement, ProfileStats } from '@/services/usersService'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import type {
  ILibraryDecoType,
  ILibraryItem,
  ILibraryItemRef,
  ILibraryLayout,
  ILibraryObject,
  ILibraryResolved,
  ILibraryResolvedShelf,
  ILibraryShelf
} from '@/views/voyagesPage/interfaces/ILibraryLayout'

// Bibliothèque d'albums (LibraryShelves.vue) : passage du rangement enregistré (ids d'albums, clés
// d'objets) à ce qui est affiché, rangement par défaut, déplacement rapide (« Déplacer vers… »),
// objets à exposer tirés des badges.

// Identifiant d'étage (lettres, chiffres, tirets : cf. validation backend).
export const newLibraryId = () => `e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

const timeOf = (voyage: IVoyage) => {
  const [day, month, year] = albumDate(voyage).split('-').map(Number)
  return new Date(year || 0, (month || 1) - 1, day || 1).getTime()
}
// Du plus récent au plus ancien (ordre des albums non rangés et du rangement par défaut).
export const sortByRecent = (voyages: IVoyage[]) => [...voyages].sort((a, b) => timeOf(b) - timeOf(a))

const albumItem = (voyage: IVoyage): ILibraryItem => ({ kind: 'album', key: `a:${voyage.id}`, voyage })
export const objectItem = (object: ILibraryObject): ILibraryItem => ({ kind: 'object', key: object.key, object })

// Nombre d'albums d'un étage (les objets ne comptent pas dans le chiffre de l'étiquette).
export const albumCount = (shelf: ILibraryShelf | ILibraryResolvedShelf) =>
  (shelf.items as (ILibraryItemRef | ILibraryItem)[]).filter((item) =>
    typeof item === 'object' ? item.kind === 'album' : typeof item === 'number'
  ).length

// Valise : à partir de 3 pays visités (le globe, dès le premier).
const SUITCASE_MIN_COUNTRIES = 3

// Objets gagnés qu'un profil peut exposer : une médaille par catégorie de badge obtenue (au plus haut
// palier), une coupe par succès du Défi obtenu (même ordre que sur le profil), puis le globe des pays
// visités, l'appareil photo le plus utilisé et la valise, tirés de ses statistiques.
export const libraryObjectsFrom = (
  catalog: BadgeCatalogEntry[],
  achievements: ChallengeAchievement[] = [],
  stats: Pick<ProfileStats, 'totalCountriesVisited' | 'topCountries' | 'topCameraModels'> | null = null
): ILibraryObject[] => {
  const highest = new Map<string, BadgeCatalogEntry>()
  catalog.forEach((entry) => {
    if (!entry.unlocked) return
    const current = highest.get(entry.category)
    if (!current || entry.threshold > current.threshold) highest.set(entry.category, entry)
  })
  const medals: ILibraryObject[] = [...highest.values()].map((badge) => {
    const higher = catalog.filter((e) => e.category === badge.category && e.threshold > badge.threshold).map((e) => e.threshold)
    return {
      key: `badge:${badge.category}`,
      type: 'medal',
      category: badge.category,
      tier: badge.tier,
      label: badge.label,
      count: badge.count,
      nextThreshold: higher.length ? Math.min(...higher) : null
    }
  })
  const cups: ILibraryObject[] = achievements
    .filter((a) => a.unlocked)
    .map((a) => ({ key: `cup:${a.key}`, type: 'cup', achievement: a.key, label: a.label, description: a.description }))
  const earned: ILibraryObject[] = []
  const countries = stats?.totalCountriesVisited ?? 0
  const topCountries = (stats?.topCountries ?? []).map((c) => c.name)
  if (countries > 0) earned.push({ key: 'earn:globe', type: 'globe', countries, topCountries })
  const camera = stats?.topCameraModels?.[0]
  if (camera?.model) earned.push({ key: 'earn:camera', type: 'camera', model: camera.model, count: camera.count })
  if (countries >= SUITCASE_MIN_COUNTRIES) earned.push({ key: 'earn:suitcase', type: 'suitcase', countries, topCountries })
  return [...medals, ...cups, ...earned]
}

// ── Déco (premium) ────────────────────────────────────────────────────────────────────────────────
// Posable plusieurs fois : chaque exemplaire a sa clé, avec un suffixe au hasard.
const suffix = () => Math.random().toString(36).slice(2, 8)
export const newDecoKey = (deco: ILibraryDecoType) => `deco:${deco}-${suffix()}`
export const newFrameKey = (photoId: number) => `frame:${photoId}-${suffix()}`

const DECO_TYPES: ILibraryDecoType[] = ['plant', 'spyglass']
export const isPremiumObject = (object: ILibraryObject) => object.type === 'deco' || object.type === 'frame'

// Objet de déco décrit par sa clé (null si la clé n'en est pas une, ou cadre sans photo connue).
const decoFromKey = (key: string, photos: Record<number, string>): ILibraryObject | null => {
  const deco = /^deco:([a-z]+)-/.exec(key)?.[1] as ILibraryDecoType | undefined
  if (deco && DECO_TYPES.includes(deco)) return { key, type: 'deco', deco }
  const photoId = Number(/^frame:(\d+)-/.exec(key)?.[1])
  if (photoId && photos[photoId]) return { key, type: 'frame', photoId, url: photos[photoId] }
  return null
}

export const TROPHY_SHELF_LABEL = 'Trophées'

// Rangement par défaut : les objets sur un premier étage « Trophées » (s'il y en a), puis un étage
// par année, la plus récente en haut.
export const defaultLibraryLayout = (voyages: IVoyage[], objects: ILibraryObject[] = []): ILibraryLayout => {
  const byYear = new Map<number, number[]>()
  sortByRecent(voyages).forEach((v) => {
    const year = getVoyageYear(v)
    byYear.set(year, [...(byYear.get(year) ?? []), v.id])
  })
  const years = [...byYear.keys()]
    .sort((a, b) => b - a)
    .map((year) => ({ id: `e-${year}`, label: year ? String(year) : 'Sans date', items: byYear.get(year)! as ILibraryItemRef[] }))
  const trophies = objects.length ? [{ id: 'e-trophees', label: TROPHY_SHELF_LABEL, items: objects.map((o) => o.key) }] : []
  return { shelves: [...trophies, ...years] }
}

export interface IResolveLibraryOptions {
  // Objets gagnés du profil.
  objects?: ILibraryObject[]
  // Adresse des photos encadrées (id → adresse), renvoyée avec le rangement.
  photos?: Record<number, string>
  // Mode « Ranger » : étages vides gardés.
  keepEmpty?: boolean
}

// Albums et objets réels de chaque étage (ids ou clés inconnus ignorés : album supprimé, badge pas
// obtenu, photo d'un cadre introuvable). Hors mode « Ranger », étages vides retirés. À part : les
// albums non rangés (du plus récent au plus ancien) et les objets gagnés pas exposés.
export const resolveLibrary = (
  layout: ILibraryLayout,
  voyages: IVoyage[],
  { objects = [], photos = {}, keepEmpty = false }: IResolveLibraryOptions = {}
): ILibraryResolved => {
  const albumsById = new Map(voyages.map((v) => [v.id, v]))
  const objectsByKey = new Map(objects.map((o) => [o.key, o]))
  const placed = new Set<ILibraryItemRef>()
  const shelves: ILibraryResolvedShelf[] = layout.shelves
    .map((shelf) => ({
      id: shelf.id,
      label: shelf.label,
      items: shelf.items.flatMap((ref): ILibraryItem[] => {
        if (placed.has(ref)) return []
        const voyage = typeof ref === 'number' ? albumsById.get(ref) : undefined
        const object = typeof ref === 'string' ? (objectsByKey.get(ref) ?? decoFromKey(ref, photos)) : undefined
        if (!voyage && !object) return []
        placed.add(ref)
        return [voyage ? albumItem(voyage) : objectItem(object!)]
      })
    }))
    .filter((shelf) => keepEmpty || shelf.items.length)
  return {
    shelves,
    unsorted: sortByRecent(voyages.filter((v) => !placed.has(v.id))).map(albumItem),
    drawer: objects.filter((o) => !placed.has(o.key)).map(objectItem)
  }
}

const refOf = (item: ILibraryItem): ILibraryItemRef => (item.kind === 'album' ? item.voyage.id : item.object.key)

// Brouillon du mode « Ranger » → document à enregistrer (albums non rangés et objets pas exposés absents).
export const toLibraryLayout = (resolved: Pick<ILibraryResolved, 'shelves'>): ILibraryLayout => ({
  shelves: resolved.shelves.map((shelf) => ({ id: shelf.id, label: shelf.label.trim(), items: shelf.items.map(refOf) }))
})

// « Déplacer vers… » : retire les albums de leur place et les ajoute à la fin de l'étage `targetId`
// (null = non rangés).
export const moveAlbumsToShelf = (layout: ILibraryLayout, albumIds: number[], targetId: string | null): ILibraryLayout => {
  const moving = new Set<ILibraryItemRef>(albumIds)
  return {
    shelves: layout.shelves.map((shelf) => {
      const items = shelf.items.filter((ref) => !moving.has(ref))
      return { ...shelf, items: shelf.id === targetId ? [...items, ...albumIds] : items }
    })
  }
}
