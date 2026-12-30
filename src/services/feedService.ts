import axios from 'axios'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'

const API_URL = import.meta.env.VITE_API_URL || '/api'

export interface IFeedPreviewPhoto {
  id: number
  url: string
  thumb: string
  full: string
  // Miniature carrée 400 px (absente tant qu'elle n'est pas générée).
  gridThumb?: string
}

// Un IVoyage complet (même forme que la liste d'albums, réutilisée telle quelle par VoyageCard.vue
// côté affichage) + les infos propriétaire et un aperçu des premières photos, propres au fil.
export interface IFeedAlbum extends IVoyage {
  ownerUsername: string
  ownerDisplayName?: string
  ownerAvatarUrl?: string
  previewPhotos: IFeedPreviewPhoto[]
}

export interface IFeedPhoto {
  id: number
  dbId?: number
  folder: string
  title: string
  url: string
  thumb: string
  full: string
  tags: string[]
  // Nul pour une photo taguée mais jamais mise "à la une" — la recherche par thème couvre
  // désormais toute photo taguée, pas seulement celles à la une (voir feed.ts, getByTag).
  displayedOnHomePageAt: string | null
  ownerUsername: string
  ownerDisplayName?: string
  ownerAvatarUrl?: string
  // Fil d'actualité : photos mises à la une ensemble (à moins de 3 h d'écart, cf. backend feed.ts),
  // regroupées en une publication — toutes ses photos, dans l'ordre d'ajout (celle-ci en tête).
  // Absent pour une publication d'une seule photo.
  groupPhotos?: IFeedPhoto[]
}

export type IFeedItem = ({ feedType: 'album' } & IFeedAlbum) | ({ feedType: 'photo' } & IFeedPhoto)

// Juste de quoi placer un marqueur sur le globe de la communauté et retrouver la photo au clic —
// pas le détail complet (voir feed.ts backend, getCommunityPhotoPoints).
export interface ICommunityPhotoPoint {
  id: number
  dbId: number
  folder: string
  latitude: number
  longitude: number
  ownerUsername: string
  ownerDisplayName?: string
  ownerAvatarUrl?: string
  // Image de la vignette sur la carte de la communauté (CommunityPhotoMap.vue)
  imageUrl?: string
}

export const feedService = {
  // `type` : albums ou photos seulement ; `following` : seulement les comptes suivis.
  async getFeed(params: { limit?: number; offset?: number; type?: 'albums' | 'photos'; following?: boolean }): Promise<{ items: IFeedItem[]; total: number }> {
    const { following, ...rest } = params
    const { data } = await axios.get<{ items: IFeedItem[]; total: number }>(`${API_URL}/feed`, { params: { ...rest, following: following ? 1 : undefined } })
    return data
  },

  // Sans tag mais avec `randomSeed` : photos taguées au hasard, tous thèmes confondus, dans un ordre
  // stable pour une même graine (pages suivantes sans doublon).
  async getPhotosByTag(params: { tags: string[]; limit?: number; offset?: number; randomSeed?: string }): Promise<{ photos: IFeedPhoto[]; total: number }> {
    const { randomSeed, ...rest } = params
    const { data } = await axios.get<{ photos: IFeedPhoto[]; total: number }>(`${API_URL}/photos/by-tag`, {
      params: { ...rest, tags: params.tags.join(','), ...(randomSeed ? { random: 1, seed: randomSeed } : {}) }
    })
    return data
  },

  // Photos publiques partageant le plus de tags avec la photo (les plus proches d'abord).
  async getSimilarPhotos(dbId: number, limit = 24): Promise<(IFeedPhoto & { sharedTagCount: number })[]> {
    const { data } = await axios.get<{ photos: (IFeedPhoto & { sharedTagCount: number })[] }>(`${API_URL}/photos/${dbId}/similar`, {
      params: { limit }
    })
    return data.photos
  },

  async getCommunityPhotoPoints(): Promise<ICommunityPhotoPoint[]> {
    const { data } = await axios.get<ICommunityPhotoPoint[]>(`${API_URL}/photos/community-points`)
    return data
  }
}
