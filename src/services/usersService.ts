import axios from 'axios'

export interface MeStats {
  voyageCount: number
  addressCount: number
  unreadMessages: number
}

export type FollowStatus = 'none' | 'pending' | 'following'

export interface PublicProfile {
  id: number
  username: string
  displayName?: string
  avatarUrl?: string
  coverUrl?: string
  bioPhotoUrl?: string
  albumsCoverUrl?: string
  bio?: string
  interests: string[]
  isAdmin: boolean
  isPrivate: boolean
  followerCount: number
  followingCount: number
  followStatus: FollowStatus
  voyageCount: number
  addressCount: number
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
  async search(params: { q?: string; limit?: number; offset?: number }): Promise<UserSearchResult> {
    const { data } = await axios.get<UserSearchResult>(`${API_URL}/users`, { params })
    return data
  },

  async getMeStats(): Promise<MeStats> {
    const { data } = await axios.get<MeStats>(`${API_URL}/users/me/stats`)
    return data
  },

  async getByUsername(username: string): Promise<PublicProfile> {
    const { data } = await axios.get<PublicProfile>(`${API_URL}/users/${encodeURIComponent(username)}`)
    return data
  },

  async getStats(username: string): Promise<ProfileStats> {
    const { data } = await axios.get<ProfileStats>(`${API_URL}/users/${encodeURIComponent(username)}/stats`)
    return data
  },

  async updateMe(
    data: { displayName?: string; bio?: string; email?: string; interests?: string[]; isPrivate?: boolean }
  ): Promise<{ displayName?: string; bio?: string; email?: string; interests?: string[]; isPrivate?: boolean }> {
    const { data: result } = await axios.patch(`${API_URL}/users/me`, data)
    return result
  },

  async getMeAccount(): Promise<MeAccount> {
    const { data } = await axios.get<MeAccount>(`${API_URL}/users/me/account`)
    return data
  },

  async getMeStorage(): Promise<StorageUsage> {
    const { data } = await axios.get<StorageUsage>(`${API_URL}/users/me/storage`)
    return data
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

  async uploadBioPhoto(file: Blob): Promise<{ bioPhotoUrl?: string }> {
    const formData = new FormData()
    formData.append('bioPhoto', file)
    const { data } = await axios.patch(`${API_URL}/users/me/bio-photo`, formData)
    return data
  },

  async removeBioPhoto(): Promise<{ bioPhotoUrl?: string }> {
    const { data } = await axios.delete(`${API_URL}/users/me/bio-photo`)
    return data
  },

  async uploadAlbumsCover(file: Blob): Promise<{ albumsCoverUrl?: string }> {
    const formData = new FormData()
    formData.append('albumsCover', file)
    const { data } = await axios.patch(`${API_URL}/users/me/albums-cover`, formData)
    return data
  },

  async removeAlbumsCover(): Promise<{ albumsCoverUrl?: string }> {
    const { data } = await axios.delete(`${API_URL}/users/me/albums-cover`)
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

  async deleteMe(password: string): Promise<void> {
    await axios.delete(`${API_URL}/users/me`, { data: { password } })
  },

  async adminListUsers(params: { q?: string; limit?: number; offset?: number }): Promise<AdminUserSearchResult> {
    const { data } = await axios.get<AdminUserSearchResult>(`${API_URL}/admin/users`, { params })
    return data
  },

  async adminDeleteUser(username: string): Promise<void> {
    await axios.delete(`${API_URL}/admin/users/${encodeURIComponent(username)}`)
  }
}
