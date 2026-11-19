import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import { useAuthStore } from '@/stores/authStore'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { useGlobalStore } from '@/stores/globalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import { useNavigationStore } from '@/stores/navigationStore'
import { toastStore } from '@/stores/toastStore'
import { addAlbumRoutes } from '@/views/addAlbumPage/router/addAlbumRoutes'
import { addressListsPageRoutes } from '@/views/addressListsPage/router/addressListsPageRoutes'
import { adminRoutes } from '@/views/adminPage/router/adminRoutes'
import { adressesPageRoutes } from '@/views/adressesPage/router/adressesPageRoutes'
import { allPicturesRoutes } from '@/views/allPicturesPage/router/allPicturesRoutes'
import { myPhotosRoutes } from '@/views/myPhotosPage/router/myPhotosRoutes'
import { catchRoutes } from '@/views/catch/router/catchRoutes'
import { exploreRoutes } from '@/views/explorePage/router/exploreRoutes'
import { forgotPasswordRoutes } from '@/views/forgotPasswordPage/router/forgotPasswordRoutes'
import { homePageRoutes } from '@/views/homePage/router/homePageRoutes'
import { landingRoutes } from '@/views/landingPage/router/landingRoutes'
import { legalRoutes } from '@/views/legalPage/router/legalRoutes'
import { settingsRoutes } from '@/views/settingsPage/router/settingsRoutes'
import { registerRoutes } from '@/views/registerPage/router/registerRoutes'
import { tripPlansPageRoutes } from '@/views/tripPlansPage/router/tripPlansPageRoutes'
import { challengeRoutes } from '@/views/challengePage/router/challengeRoutes'
import { phoneUploadRoutes } from '@/views/phoneUploadPage/router/phoneUploadRoutes'
import { helpRoutes } from '@/views/helpPage/router/helpRoutes'
import { premiumRoutes } from '@/views/premiumPage/router/premiumRoutes'
import { notificationOpenRoutes } from '@/views/notificationOpenPage/router/notificationOpenRoutes'
import { voyagePageRoutes } from '@/views/voyagePage/router/voyagePageRoutes'
import { voyagesListRoutes } from '@/views/voyagesPage/router/voyagesListRoutes'
import catchRouteName from '@/views/catch/router/routeName'
import { redirectOtherProfileToTab } from '@/views/homePage/helpers/profileTabs'
import { storeToRefs } from 'pinia'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import RouteName from './RouteName'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: RouteName.ROOT,
    redirect: () => {
      const authStore = useAuthStore()
      if (authStore.isAuthenticated && authStore.currentUsername) {
        return { name: RouteName.USER_PROFILE, params: { username: authStore.currentUsername } }
      }
      return { name: RouteName.LANDING }
    },
    meta: {
      layout: AppLayoutDefault
    }
  },
  ...catchRoutes,
  ...voyagesListRoutes,
  ...addAlbumRoutes,
  ...voyagePageRoutes,
  ...allPicturesRoutes,
  ...myPhotosRoutes,
  ...adressesPageRoutes,
  ...exploreRoutes,
  ...addressListsPageRoutes,
  ...adminRoutes,
  ...registerRoutes,
  ...forgotPasswordRoutes,
  ...landingRoutes,
  ...homePageRoutes,
  ...legalRoutes,
  ...settingsRoutes,
  ...tripPlansPageRoutes,
  ...challengeRoutes,
  ...phoneUploadRoutes,
  ...helpRoutes,
  ...premiumRoutes,
  ...notificationOpenRoutes,
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => {
      return import('@/views/catch/views/NotFoundView.vue')
    },
    meta: {
      layout: AppLayoutDefault
    }
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: routes,
  scrollBehavior(to, from) {
    // Changement d'onglet du profil (seule la query change) : HomePage.vue gère lui-même le
    // défilement (watch sur activeTab).
    if (to.name === RouteName.USER_PROFILE && from.name === RouteName.USER_PROFILE && to.path === from.path) return false
    const main = document.getElementById('main')
    if (main) {
      main.scrollTop = 0
    }
    return { top: 0 }
  }
})

router.beforeEach(async (to, from) => {
  const { resetPagination, resetSidebar } = useGlobalStore()
  const { toggle_sidebar } = storeToRefs(useGlobalStore())
  const { close } = useModalStore()
  const nav = useNavigationStore()
  const filterVoyagesStore = useFilterVoyagesStore()
  const loaderStore = useLoaderStore()
  const authStore = useAuthStore()

  // Écran de chargement seulement pour un changement de page : un simple changement de query /
  // hash sur la page affichée (onglet d'Explorer, section des réglages, ?photo=…) ne la recharge
  // pas, et personne ne masquerait alors l'écran (il resterait 5 s par-dessus une page prête).
  if (!from.name || to.path !== from.path) loaderStore.show()

  // Liste blanche explicite (demande utilisateur) : tout le reste exige une session, quelle que
  // soit l'URL — inverse du comportement précédent où une route était publique par défaut sauf
  // `requiresAuth: true` posé explicitement (oublié sur plusieurs routes, ex. profils publics,
  // albums, adresses...). `meta.public` remplace `requiresAuth` ci-dessous.
  if (!to.meta.public && !authStore.isAuthenticated) {
    loaderStore.hide()
    return { name: RouteName.LANDING }
  }

  if (to.meta.requiresAdmin && !authStore.isAdmin) {
    loaderStore.hide()
    return { name: catchRouteName.ACCESS_DENIED }
  }

  // Bibliothèque, adresses, globe, statistiques de quelqu'un d'autre : onglet de son profil.
  const profileTabRedirect = redirectOtherProfileToTab(to)
  if (profileTabRedirect) return profileTabRedirect

  resetPagination()

  if (from.name) {
    nav.previousRoute = { name: from.name as string, query: from.query }
  }

  if (to.name === RouteName.USER_PROFILE || to.name === RouteName.LANDING) {
    close()
  }

  if (to.name !== from.name) {
    resetSidebar()
  } else if (to.meta.sidebar) {
    toggle_sidebar.value = true
  }

  // Gérer les filtres des voyages
  // Réinitialiser les filtres si on va vers la liste des voyages depuis une autre page que VOYAGE_CONSULT
  if (to.name === RouteName.VOYAGES && from.name !== RouteName.VOYAGE_CONSULT) {
    filterVoyagesStore.resetVoyageListFilter()
  }

  return true
})

router.afterEach(async (to, from) => {
  const { hideToast } = toastStore()
  const { toast } = storeToRefs(toastStore())
  if (to.name !== from.name && !toast.value.keepWhenPageChange) {
    hideToast()
  }

  if (to.path && to.name !== from.name) {
    const apiBase = import.meta.env.VITE_API_URL || '/api'
    fetch(`${apiBase}/analytics/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: to.path })
    }).catch(() => {})
  }
})

export default router
