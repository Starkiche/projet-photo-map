import AppLayoutDefault from '@/layouts/app-layout-default/AppLayoutDefault.vue'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { useGlobalStore } from '@/stores/globalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import { useNavigationStore } from '@/stores/navigationStore'
import { toastStore } from '@/stores/toastStore'
import { adressesPageRoutes } from '@/views/adressesPage/router/adressesPageRoutes'
import { allPicturesRoutes } from '@/views/allPicturesPage/router/allPicturesRoutes'
import { catchRoutes } from '@/views/catch/router/catchRoutes'
import { destinationsRoutes } from '@/views/destinationsPage/router/destinationsRoutes'
import { mainPicturesRoutes } from '@/views/mainPicturesPage/router/mainPicturesRoutes'
import { profilRoutes } from '@/views/profilPage/router/profilRoutes'
import { voyagePageRoutes } from '@/views/voyagePage/router/voyagePageRoutes'
import { voyagesListRoutes } from '@/views/voyagesPage/router/voyagesListRoutes'
import { storeToRefs } from 'pinia'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import RouteName from './RouteName'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: RouteName.ROOT,
    redirect: {
      name: RouteName.MAIN_PICTURES
    },
    meta: {
      layout: AppLayoutDefault
    }
  },
  {
    path: '/accueil',
    name: RouteName.HOME,
    component: () => {
      return import('@/views/homePage/HomePage.vue')
    },
    meta: {
      layout: AppLayoutDefault
    }
  },
  ...catchRoutes,
  ...voyagesListRoutes,
  ...voyagePageRoutes,
  ...allPicturesRoutes,
  ...adressesPageRoutes,
  ...mainPicturesRoutes,
  ...destinationsRoutes,
  ...profilRoutes,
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
  scrollBehavior() {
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

  loaderStore.show()

  resetPagination()

  if (from.name) {
    nav.previousRoute = { name: from.name as string, query: from.query }
  }

  if (to.name === RouteName.HOME) {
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
