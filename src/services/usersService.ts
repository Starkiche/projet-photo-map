import axios from 'axios'
import type { IUserPlan } from '@/constants/plans'
import { shareRequest } from '@/helpers/shareRequest.helper'
import type { ILibraryLayout } from '@/views/voyagesPage/interfaces/ILibraryLayout'

export interface ILibraryLayoutResponse {
  layout: ILibraryLayout | null
  photos: Record<number, string>
  ownerIsPremium: boolean
}

export interface MeStats {
  voyageCount: number
  addressCount: number
  unreadMessages: number
}

export type FollowStatus = 'none' | 'pending' | 'following'

export type BadgeCategory = 'addresses' | 'voyages' | 'geoPhotos' | 'addressLists'
export type BadgeTier = 'bronze' | 'silver' | 'gold'

// Une entrée par (catégorie, palier) — 4 catégories x 3 paliers = 12 entrées toujours présentes,
// `unlocked` distingue ce qui est déjà débloqué. Sert à la fois au badge compact affiché (le plus
// haut débloqué par catégorie) et au détail complet de chaque palier (page Badges des paramètres).
// Succès du Défi quotidien (badges ponctuels, cf. backend lib/challengeAchievements.ts).
export type ChallengeAchievementKey = 'perfect_score' | 'streak_7' | 'under_1km'
export interface ChallengeAchievement {
  key: ChallengeAchievementKey
  label: string
  description: string
  unlocked: boolean
}

export interface BadgeCatalogEntry {
  category: BadgeCategory
  tier: BadgeTier
  label: string
  threshold: number
  count: number
  unlocked: boolean
}

export interface PublicProfile {
  id: number
  username: string
  displayName?: string
  avatarUrl?: string
  coverUrl?: string
  bio?: string
  interests: string[]
  isAdmin: boolean
  isPrivate: boolean
  followerCount: number
  followingCount: number
  followStatus: FollowStatus
  voyageCount: number
  addressCount: number
  photoCount: number
  // Photos géolocalisées visibles (celles du globe) ; absent d'un serveur pas encore à jour.
  geoPhotoCount?: number
  badgeCatalog: BadgeCatalogEntry[]
  challengeAchievements?: ChallengeAchievement[]
  // Badge « Premium » du profil.
  isPremium?: boolean
}

// Aperçu d'un profil (GET /users/:username/overview, lib/profileOverview.ts côté serveur) : derniers
// albums, points du globe, types d'adresses, pays, et ce que le visiteur a en commun avec ce profil.
export interface ProfileOverviewAlbum {
  folder: string
  title: string
  cover?: string
  countries: string[]
  startDate?: string
  endDate?: string
  createdAt: string
}

export interface ProfileOverview {
  recentAlbums: ProfileOverviewAlbum[]
  // [lat, lng] arrondis au dixième de degré.
  geoPoints: [number, number][]
  addressTypes: { type: string; count: number }[]
  countries: { name: string; albumCount: number; addressCount: number }[]
  cityCount: number
  sinceYear: number | null
  mostActiveYear: { year: number; photoCount: number } | null
  // Absent chez soi ou sans compte.
  social: {
    mutualFollowers: { count: number; users: FollowSummary[] }
    commonCountries: string[]
  } | null
}

export interface FollowSummary {
  username: string
  displayName?: string
  avatarUrl?: string
}

export interface UserSummary {
  username: string
  displayName?: string
  avatarUrl?: string
  bio?: string
  interests: string[]
  // Quelques photos "à la une" de ce profil, prises au hasard par le backend — pour le
  // mini-carrousel de la carte utilisateur (ExploreUserCard.vue). Vide si le profil n'a aucune
  // photo à la une (visible publiquement).
  featuredPhotos: string[]
  // Badges du profil (même calcul que sur sa page), affichés à côté du nom sur la carte.
  badgeCatalog: BadgeCatalogEntry[]
}

export interface UserSearchResult {
  users: UserSummary[]
  total: number
}

export interface AdminUserSummary {
  username: string
  displayName?: string
  avatarUrl?: string
  isAdmin: boolean
  isPremium?: boolean
  premiumUntil?: string | null
  email?: string
  createdAt: string
  lastSeenAt: string | null
  // Dernière ouverture depuis l'app installée (null : jamais vue en app).
  appOpenedAt: string | null
  // Appareils abonnés aux notifications (un par navigateur), du plus ancien au plus récent.
  pushDevices: { label: string; since: string }[]
}

export interface AdminUserSearchResult {
  users: AdminUserSummary[]
  total: number
}

export interface MeAccount {
  username: string
  email?: string
}

export interface StorageUsage {
  usedMb: number
  quotaMb: number
}

export interface AlbumStorage {
  folder: string
  title: string
  cover: string | null
  photoCount: number
  usedMb: number
}

export interface StorageDetails {
  // Photos et vidéos d'albums par type de fichier ; displayMb : versions d'affichage et retouches.
  kinds: { originalsMb: number; displayMb: number; videosMb: number }
  albums: AlbumStorage[]
  addressesMb: number
}

export interface ProfileStats {
  topCountries: { name: string; photoCount: number }[]
  totalCountriesVisited: number
  topCameraModels: { model: string; count: number }[]
  avgTagsPerAlbum: number
  orientation: { portraitPct: number; landscapePct: number; squarePct: number }
  mostActiveYear: { year: number; photoCount: number } | null
  exif: {
    sampleSize: number
    hasEnoughExifData: boolean
    iso: { avg: number; buckets: { label: string; pct: number }[] } | null
    aperture: { avg: number; mostCommon: number } | null
    shutterSpeed: { buckets: { label: string; pct: number }[] } | null
    focalLength: { avg: number; buckets: { label: string; pct: number }[] } | null
  }
  addressStats: {
    totalAddresses: number
    topCountries: { name: string; count: number }[]
    topCities: { name: string; count: number }[]
    topTypes: { type: string; count: number }[]
  }
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export const usersService = {
  // `suggest` : voyageurs à suivre (ni soi-même ni les comptes déjà suivis, les plus actifs d'abord).
  async search(params: { q?: string; limit?: number; offset?: number; suggest?: boolean }): Promise<UserSearchResult> {
    const { suggest, ...rest } = params
    const { data } = await axios.get<UserSearchResult>(`${API_URL}/users`, { params: { ...rest, suggest: suggest ? 1 : undefined } })
    return data
  },

  async getMeStats(): Promise<MeStats> {
    const { data } = await axios.get<MeStats>(`${API_URL}/users/me/stats`)
    return data
  },

  // Demandé en même temps par la sidebar, la barre du profil et la page : une seule requête.
  getByUsername(username: string): Promise<PublicProfile> {
    return shareRequest(`profile:${username}`, async () => {
      const { data } = await axios.get<PublicProfile>(`${API_URL}/users/${encodeURIComponent(username)}`)
      return data
    })
  },

  async getOverview(username: string): Promise<ProfileOverview> {
    const { data } = await axios.get<ProfileOverview>(`${API_URL}/users/${encodeURIComponent(username)}/overview`)
    return data
  },

  async getStats(username: string): Promise<ProfileStats> {
    const { data } = await axios.get<ProfileStats>(`${API_URL}/users/${encodeURIComponent(username)}/stats`)
    return data
  },

  async updateMe(
    data: { displayName?: string; bio?: string; interests?: string[]; isPrivate?: boolean; challengeOptOut?: boolean }
  ): Promise<{ displayName?: string; bio?: string; interests?: string[]; isPrivate?: boolean }> {
    const { data: result } = await axios.patch(`${API_URL}/users/me`, data)
    return result
  },

  async getMeAccount(): Promise<MeAccount> {
    const { data } = await axios.get<MeAccount>(`${API_URL}/users/me/account`)
    return data
  },

  // Offre du compte (gratuit / premium), cf. stores/planStore.ts.
  async getMePlan(): Promise<IUserPlan> {
    const { data } = await axios.get<IUserPlan>(`${API_URL}/users/me/plan`)
    return data
  },

  // Résilier son abonnement (premium jusqu'à la fin de la période) / revenir sur la résiliation.
  async cancelMyPremium(): Promise<IUserPlan> {
    const { data } = await axios.post<IUserPlan>(`${API_URL}/users/me/plan/cancel`)
    return data
  },

  async resumeMyPremium(): Promise<IUserPlan> {
    const { data } = await axios.post<IUserPlan>(`${API_URL}/users/me/plan/resume`)
    return data
  },

  // Admin : passer un compte en premium (date de fin optionnelle) ou en gratuit.
  async adminSetPlan(username: string, plan: 'free' | 'premium', until?: string | null): Promise<IUserPlan> {
    const { data } = await axios.put<IUserPlan>(`${API_URL}/admin/users/${encodeURIComponent(username)}/plan`, { plan, until: until ?? null })
    return data
  },

  getMeStorage(): Promise<StorageUsage> {
    return shareRequest('storage', async () => {
      const { data } = await axios.get<StorageUsage>(`${API_URL}/users/me/storage`)
      return data
    })
  },

  async getMeStorageAlbums(): Promise<StorageDetails> {
    const { data } = await axios.get<StorageDetails>(`${API_URL}/users/me/storage/albums`)
    return data
  },

  async reorderFeaturedPhotos(order: number[]): Promise<void> {
    await axios.put(`${API_URL}/users/me/featured-photos/order`, { order })
  },

  // Rangement de la bibliothèque d'albums (layout null = rangement par défaut), adresse des photos
  // encadrées (id → adresse) et premium du propriétaire (déco).
  async getLibraryLayout(username: string): Promise<ILibraryLayoutResponse> {
    const { data } = await axios.get<ILibraryLayoutResponse>(`${API_URL}/users/${encodeURIComponent(username)}/library`)
    return { layout: data.layout, photos: data.photos ?? {}, ownerIsPremium: !!data.ownerIsPremium }
  },

  async saveLibraryLayout(layout: ILibraryLayout | null): Promise<Omit<ILibraryLayoutResponse, 'ownerIsPremium'>> {
    const { data } = await axios.put<Omit<ILibraryLayoutResponse, 'ownerIsPremium'>>(`${API_URL}/users/me/library`, { layout })
    return { layout: data.layout, photos: data.photos ?? {} }
  },

  async uploadAvatar(file: Blob): Promise<{ avatarUrl?: string }> {
    const formData = new FormData()
    formData.append('avatar', file)
    const { data } = await axios.patch(`${API_URL}/users/me/avatar`, formData)
    return data
  },

  async removeAvatar(): Promise<{ avatarUrl?: string }> {
    const { data } = await axios.delete(`${API_URL}/users/me/avatar`)
    return data
  },

  async uploadCover(file: Blob): Promise<{ coverUrl?: string }> {
    const formData = new FormData()
    formData.append('cover', file)
    const { data } = await axios.patch(`${API_URL}/users/me/cover`, formData)
    return data
  },

  async removeCover(): Promise<{ coverUrl?: string }> {
    const { data } = await axios.delete(`${API_URL}/users/me/cover`)
    return data
  },

  async follow(username: string): Promise<{ status: FollowStatus; followerCount?: number }> {
    const { data } = await axios.post(`${API_URL}/users/${encodeURIComponent(username)}/follow`)
    return data
  },

  async unfollow(username: string): Promise<{ status: FollowStatus; followerCount: number }> {
    const { data } = await axios.delete(`${API_URL}/users/${encodeURIComponent(username)}/follow`)
    return data
  },

  async respondFollowRequest(username: string, status: 'accepted' | 'declined'): Promise<{ status: string }> {
    const { data } = await axios.post(`${API_URL}/users/${encodeURIComponent(username)}/follow-requests/respond`, { status })
    return data
  },

  async removeFollower(myUsername: string, followerUsername: string): Promise<{ success: boolean }> {
    const { data } = await axios.delete(
      `${API_URL}/users/${encodeURIComponent(myUsername)}/followers/${encodeURIComponent(followerUsername)}`
    )
    return data
  },

  async getFollowers(username: string): Promise<FollowSummary[]> {
    const { data } = await axios.get<FollowSummary[]>(`${API_URL}/users/${encodeURIComponent(username)}/followers`)
    return data
  },

  async getFollowing(username: string): Promise<FollowSummary[]> {
    const { data } = await axios.get<FollowSummary[]>(`${API_URL}/users/${encodeURIComponent(username)}/following`)
    return data
  },

  // Confirmation : le mot de passe, ou le pseudo retapé pour un compte sans mot de passe (Google).
  async deleteMe(confirmation: { password?: string; confirmUsername?: string }): Promise<void> {
    await axios.delete(`${API_URL}/users/me`, { data: confirmation })
  },

  async adminListUsers(params: { q?: string; limit?: number; offset?: number }): Promise<AdminUserSearchResult> {
    const { data } = await axios.get<AdminUserSearchResult>(`${API_URL}/admin/users`, { params })
    return data
  },

  async adminDeleteUser(username: string): Promise<void> {
    await axios.delete(`${API_URL}/admin/users/${encodeURIComponent(username)}`)
  },

  // Notification avec un message libre, dans la cloche et sur le téléphone du compte.
  async adminSendMessage(username: string, message: string): Promise<void> {
    await axios.post(`${API_URL}/admin/users/${encodeURIComponent(username)}/message`, { message })
  }
}
