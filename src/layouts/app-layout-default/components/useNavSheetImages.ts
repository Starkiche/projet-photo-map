import fallbackAlbum from '@/assets/images/story/01-depart.webp'
import fallbackPhotos from '@/assets/images/story/02-photo.webp'
import globeImage from '@/assets/images/story/04-carte.webp'
// Fil d'actualité : photo fixe, la même pour tout le monde (pas d'appel au fil pour une photo à peine vue).
import feedImage from '@/assets/images/banners/explore-feed.webp'
import fallbackCover from '@/assets/images/story/06-fin.webp'
import { loadMyPhotosByIds, loadMyPhotosIndex } from '@/services/photosService'
import { usersService } from '@/services/usersService'
import { getAllVoyagesFromDataVoyages } from '@/services/voyageService'
import { ref } from 'vue'

// Photos en fond des grandes tuiles des menus du bas (mobile, AppNavMobile.vue) : les vraies photos
// du compte (couverture de son dernier album, ses 4 dernières photos, sa couverture de profil),
// chargées à la 1re ouverture d'un menu puis gardées quelques
// minutes. Sans contenu encore (compte neuf) ou en cas d'erreur : photos de voyage de l'app.
const CACHE_MS = 5 * 60 * 1000

const state = {
  albumCover: ref<string>(fallbackAlbum),
  recentPhotos: ref<string[]>([]),
  profileCover: ref<string>(fallbackCover),
  avatarUrl: ref<string | undefined>(undefined),
  displayName: ref<string>('')
}

const loadedAt: Record<'photos' | 'profile', number> = { photos: 0, profile: 0 }
const isFresh = (key: keyof typeof loadedAt) => Date.now() - loadedAt[key] < CACHE_MS

const loadPhotos = async (username: string) => {
  if (isFresh('photos')) return
  loadedAt.photos = Date.now()
  try {
    const albums = await getAllVoyagesFromDataVoyages(username)
    const latest = [...albums].sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? ''))[0]
    if (latest) state.albumCover.value = latest.coverThumb || latest.picture || fallbackAlbum
  } catch {
    // Photo de secours.
  }
  try {
    const index = await loadMyPhotosIndex()
    // Les plus récentes d'abord (même ordre que la page Toutes mes photos).
    const ids = index.ids
      .map((id, i) => ({ id, date: index.dates[i] ?? '' }))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 4)
      .map((p) => p.id)
    if (ids.length) {
      const photos = await loadMyPhotosByIds(ids)
      state.recentPhotos.value = photos.map((p) => p.gridThumb || p.thumb || p.url).filter(Boolean)
    }
  } catch {
    // Photo de secours.
  }
}

const loadProfile = async (username: string) => {
  if (isFresh('profile')) return
  loadedAt.profile = Date.now()
  try {
    const profile = await usersService.getByUsername(username)
    state.profileCover.value = profile.coverUrl || fallbackCover
    state.avatarUrl.value = profile.avatarUrl || undefined
    state.displayName.value = profile.displayName || profile.username
  } catch {
    // Photo de secours.
  }
}

export const useNavSheetImages = () => ({
  ...state,
  globeImage,
  feedImage,
  fallbackPhotos,
  loadPhotos,
  loadProfile
})
