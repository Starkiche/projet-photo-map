import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import type { RouteLocationRaw } from 'vue-router'

// Destination "accueil" : la liste des albums de l'utilisateur connecté (/u/:username/albums), ou la
// landing publique sinon. Aussi utilisée par la redirection de « / » (router/index.ts).
export const getHomeRoute = (): RouteLocationRaw => {
  const authStore = useAuthStore()
  if (authStore.isAuthenticated && authStore.currentUsername) {
    return { name: RouteName.VOYAGES, params: { username: authStore.currentUsername } }
  }
  return { name: RouteName.LANDING }
}

export const useHomeRoute = () => ({ homeRoute: getHomeRoute })
