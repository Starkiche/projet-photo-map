import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import { getHomeRoute } from '@/composables/utils/useHomeRoute'
import { isNotificationsScreenToggle } from '@/composables/notifications/useNotificationsScreen'
import { trackPageScroll } from '@/composables/utils/scrollRestore'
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
import { trackProfileFromExplore } from '@/views/homePage/helpers/exploreBack'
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
import { redirectLegacyProfileTab } from '@/views/homePage/helpers/profileSections'
import { storeToRefs } from 'pinia'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import RouteName from './RouteName'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: RouteName.ROOT,
    // Connecté : sa liste d'albums ; sinon la landing (cf. useHomeRoute.ts).
    redirect: () => getHomeRoute(),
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
    // Écran des notifications (mobile) ouvert / fermé par-dessus la page : elle ne bouge pas.
    if (isNotificationsScreenToggle(to, from)) return false
    const main = document.getElementById('main')
    if (main) {
      main.scrollTop = 0
    }
    return { top: 0 }
  }
})

router.beforeEach(async (to, from) => {
  // Seul l'écran des notifications (mobile) s'ouvre ou se ferme : la page dessous reste telle quelle.
  if (isNotificationsScreenToggle(to, from)) return true

  const { resetPagination, resetSidebar } = useGlobalStore()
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

  // Ancien lien vers un onglet du profil (?onglet=albums…) : la page de la rubrique.
  const legacyTabRedirect = redirectLegacyProfileTab(to)
  if (legacyTabRedirect) return legacyTabRedirect

  resetPagination()

  if (from.name) {
    nav.previousRoute = { name: from.name as string, query: from.query }
  }

  if (to.name === RouteName.USER_PROFILE || to.name === RouteName.LANDING) {
    close()
  }

  // Tiroir de filtres fermé en changeant de page, y compris entre deux pages du même type (adresses
  // de B → ses adresses) : il s'ouvrait avant de force dans ce cas, puis se refermait (flash). Un
  // simple changement de query sur la même page le laisse tel quel.
  if (to.name !== from.name || to.path !== from.path) {
    resetSidebar()
  }

  // Gérer les filtres des voyages
  // Réinitialiser les filtres si on va vers la liste des voyages depuis une autre page que VOYAGE_CONSULT
  if (to.name === RouteName.VOYAGES && from.name !== RouteName.VOYAGE_CONSULT) {
    filterVoyagesStore.resetVoyageListFilter()
  }

  return true
})

router.afterEach(async (to, from, failure) => {
  // Position de la page quittée, à retrouver au retour arrière (scrollRestore.ts).
  if (!failure) trackPageScroll(to, from)

  // Profil ouvert depuis Explorer : bouton « Retour » en haut du profil (exploreBack.ts).
  trackProfileFromExplore(to, from)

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
