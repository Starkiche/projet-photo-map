import globeImage from '@/assets/images/story/04-carte.webp'
// Photos fixes, les mêmes pour tout le monde : Bibliothèque, Mes photos, Fil d'actualité.
import libraryImage from '@/assets/images/banners/library-reading-nook.webp'
import myPhotosImage from '@/assets/images/banners/my-photos-istock.webp'
import feedImage from '@/assets/images/banners/explore-feed.webp'
import fallbackCover from '@/assets/images/story/06-fin.webp'
import { usersService } from '@/services/usersService'
import { ref } from 'vue'

// Photos en fond des grandes tuiles des menus du bas (mobile, AppNavMobile.vue). Fixes pour les
// tuiles du menu Photos et le fil ; « Mon profil » prend la vraie couverture du compte, chargée à
// la 1re ouverture du menu puis gardée quelques minutes (photo de l'app sans couverture ou en cas
// d'erreur).
const CACHE_MS = 5 * 60 * 1000

const state = {
  profileCover: ref<string>(fallbackCover),
  avatarUrl: ref<string | undefined>(undefined),
  displayName: ref<string>('')
}

let profileLoadedAt = 0

const loadProfile = async (username: string) => {
  if (Date.now() - profileLoadedAt < CACHE_MS) return
  profileLoadedAt = Date.now()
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
  libraryImage,
  myPhotosImage,
  globeImage,
  feedImage,
  loadProfile
})
