import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import type { RouteLocationRaw } from 'vue-router'

// Destination "accueil" : le profil de l'utilisateur connecté, ou la landing publique sinon.
export const useHomeRoute = () => {
  const authStore = useAuthStore()

  const homeRoute = (): RouteLocationRaw => {
    if (authStore.isAuthenticated && authStore.currentUsername) {
      return { name: RouteName.USER_PROFILE, params: { username: authStore.currentUsername } }
    }
    return { name: RouteName.LANDING }
  }

  return { homeRoute }
}
