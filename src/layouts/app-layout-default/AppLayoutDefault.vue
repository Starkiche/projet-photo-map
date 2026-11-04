<template>
  <v-app id="layout" class="bg-mainBg" translate="no" :full-height="true" :style="fabLayoutVars">
    <!-- Pas de menu de navigation pour un utilisateur déconnecté (demande explicite) : sans
         session, il n'a accès qu'à /bienvenue (et aux pages publiques atteintes par lien direct,
         ex: un profil partagé) — un menu qui l'emmènerait vers Explorer ou d'autres sections
         n'a pas lieu d'être affiché. -->
    <AppNavDesktop v-if="!mobile && isAuthenticated" />
    <AppNavMobile v-if="mobile && isAuthenticated" />
    <!-- Mobile : profil de QUELQU'UN D'AUTRE seulement, barre horizontale fixe juste au-dessus du
         bottom nav (AppProfileMobileTabs.vue) ; sur son propre profil, la navigation passe par le
         bottom nav (AppNavMobile.vue), cf. useShowProfileMobileTabsBar. -->
    <!-- PC : rubriques du menu du haut (mêmes que le bottom nav mobile) avec sous-menus en sidebar —
         Photos, Profil (son profil, statistiques, réglages, aide), Explorer ; pas de sidebar pour
         Adresses, Défi et Planifier un voyage (pas de sous-menu). Profil de quelqu'un d'autre : sa
         sidebar (AppProfileSidebar.vue). -->
    <AppProfileSidebar v-if="!mobile && isAuthenticated && navSection === 'other' && showProfileSidebar" />
    <AppProfileSidebar v-if="!mobile && isAuthenticated && navSection === 'profil'" own-menu />
    <AppSectionSidebar
      v-if="!mobile && isAuthenticated && navSection === 'photos'"
      title="Mes photos"
      :icon="mdiImageMultipleOutline"
      :items="photosSidebarItems"
      show-storage
    />
    <AppProfileMobileTabs v-if="isAuthenticated && showProfileMobileTabsBar" />
    <!-- Explorer (desktop uniquement) : même sidebar persistante que AppProfileSidebar.vue ci-dessus
         (avatar + nom remplacés par une icône boussole + "Explorer", pas de badges ni de stockage),
         pour naviguer entre les sous-menus. Sur mobile, pas d'équivalent : le bouton "Explorer" du
         bottom nav ouvre un dropdown (AppNavMobile.vue) plutôt qu'une barre ou une bottom-sheet. -->
    <AppExploreSidebar v-if="!mobile && isAuthenticated && navSection === 'explorer' && route.name !== RouteName.CHALLENGE_GAME" />

    <v-main
      id="main"
      class="position-relative d-flex flex-column scrollable pt-0 mr-0 overflow-y-auto"
      :style="{ marginTop: mainMarginTop, overflowY: mainNoScroll ? 'hidden' : undefined }"
      :max-height="mainMaxHeight"
    >
      <div id="content" class="flex-grow-1">
        <!-- Fin de premium : photos bientôt supprimées (cf. stores/planStore.ts). -->
        <PremiumGraceBanner v-if="isAuthenticated" />
        <slot></slot>
      </div>

      <AppFooter v-if="!mobile && !hideFooter" />
      <AppSidebar />
    </v-main>
    <Teleport to="#modal">
      <AppLayoutModal />
    </Teleport>

    <Teleport to="#snackbar">
      <BaseSnackbar :bottom-offset="fabLayoutVars['--fab-bottom']" />
    </Teleport>

    <!-- Chargement : fine barre en haut de l'écran (plus d'écran plein page, cf. loaderStore.ts). -->
    <AppTopProgress />
    <!-- Envoi des photos d'un album en cours (continue hors de la page de création). -->
    <AlbumUploadSnackbar v-if="isAuthenticated" />
    <!-- Mobile : proposition d'installer l'app sur l'écran d'accueil (s'affiche d'elle-même). -->
    <InstallAppBanner />
    <!-- App installée sur mobile : "tirer pour rafraîchir" (absent nativement en mode installé). -->
    <PullToRefresh v-if="mobile && isInstalledApp" />
  </v-app>
</template>

<script setup lang="ts">
import AppLayoutModal from '@/components/app/AppLayoutModal.vue'
import AppTopProgress from '@/components/app/AppTopProgress.vue'
import PremiumGraceBanner from '@/components/app/PremiumGraceBanner.vue'
import { usePlanStore } from '@/stores/planStore'
import InstallAppBanner from '@/components/app/InstallAppBanner.vue'
import AlbumUploadSnackbar from '@/components/app/AlbumUploadSnackbar.vue'
import PullToRefresh from '@/components/app/PullToRefresh.vue'
import { isStandalone } from '@/composables/utils/useInstallPrompt'
import BaseSnackbar from '@/components/ui-kit/feedback/BaseSnackbar.vue'
import { useAuthStore } from '@/stores/authStore'
import { useFabLayoutStore } from '@/stores/fabLayoutStore'
import { storeToRefs } from 'pinia'
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import AppFooter from './components/app-footer/AppFooter.vue'
import AppNavDesktop from './components/AppNavDesktop.vue'
import AppNavMobile from './components/AppNavMobile.vue'
import AppExploreSidebar from './components/AppExploreSidebar.vue'
import AppProfileMobileTabs from './components/AppProfileMobileTabs.vue'
import AppProfileSidebar from './components/AppProfileSidebar.vue'
import AppSidebar from './components/AppSidebar.vue'
import AppSectionSidebar, { type ISectionSidebarItem } from './components/AppSectionSidebar.vue'
import { useNavSection } from '@/composables/utils/useNavSection'
import { isPageFullHeight } from '@/composables/utils/usePageFullHeight'
import { mdiBookshelf, mdiEarth, mdiImageMultipleOutline } from '@mdi/js'
import { PROFILE_MOBILE_TABS_HEIGHT, useShowProfileMobileTabsBar } from '@/composables/utils/useProfileNavItems'
import RouteName from '@/router/RouteName'

const { mobile } = useDisplay()
// Lancée depuis l'écran d'accueil (ne change pas pendant la session).
const isInstalledApp = isStandalone()
const authStore = useAuthStore()
const route = useRoute()
const isAuthenticated = computed(() => authStore.isAuthenticated)

// Offre du compte (limites, premium, période de grâce) : chargée à la connexion, oubliée à la déconnexion.
const planStore = usePlanStore()
watch(
  isAuthenticated,
  (authenticated) => (authenticated ? void planStore.refresh() : planStore.reset()),
  { immediate: true }
)
const showProfileSidebar = computed(() => !!route.meta.showProfileSidebar)
const navSection = useNavSection()

// Rubrique « Photos » (PC) : ses albums, toutes ses photos, son globe.
const photosSidebarItems = computed<ISectionSidebarItem[]>(() => {
  const username = authStore.currentUsername
  if (!username) return []
  const name = route.name as string
  return [
    { value: 'albums', label: 'BIBLIOTHÈQUE', icon: mdiBookshelf, to: { name: RouteName.VOYAGES, params: { username } }, active: name === RouteName.VOYAGES || name === RouteName.VOYAGE_CONSULT },
    { value: 'photos', label: 'TOUTES MES PHOTOS', icon: mdiImageMultipleOutline, to: { name: RouteName.MY_PHOTOS, params: { username } }, active: name === RouteName.MY_PHOTOS },
    { value: 'globe', label: 'MON GLOBE', icon: mdiEarth, to: { name: RouteName.ALL_PICTURES, params: { username } }, active: name === RouteName.ALL_PICTURES }
  ]
})
const showProfileMobileTabsBar = useShowProfileMobileTabsBar()
const isExplorePage = computed(() => route.name === RouteName.EXPLORE)
// Le globe (page profil) laisse la navigation tactile (pan/zoom Cesium) faire aussi scroller la
// page sur mobile si #main reste scrollable — cf. meta.mobileNoScroll (allPicturesRoutes.ts),
// mobile uniquement (le globe de profil reste centré, pas plein cadre, sur PC).
// Le globe de la communauté (onglet d'Explorer, même souci) n'a pas de route dédiée — un seul meta
// statique pour toute la page Explorer ne peut donc pas le couvrir, d'où ce cas particulier basé
// sur la query `tab`, même contournement déjà utilisé par AppNavMobile.vue pour savoir quel
// sous-menu Explorer est actif. Contrairement au globe de profil, celui-ci est plein cadre sur PC
// aussi (demande explicite) : pas de scroll possible quel que soit l'appareil.
const isCommunityGlobeTab = computed(() => isExplorePage.value && route.query.tab === 'communityGlobe')
// Pas de pied de page (PC) sur les pages carte / globe plein cadre : meta.hideFooter (adresses,
// globe du profil) et onglet Globe d'Explorer (pas de route dédiée, cf. ci-dessus).
// Vue plein cadre demandée par la page elle-même (ex : calendrier d'un voyage sur PC, cf. usePageFullHeight).
const pageFullHeight = isPageFullHeight()
const hideFooter = computed(() => !!route.meta.hideFooter || isCommunityGlobeTab.value || pageFullHeight.value)
const mainNoScroll = computed(() => (mobile.value && !!route.meta.mobileNoScroll) || isCommunityGlobeTab.value || pageFullHeight.value)

// AppProfileMobileTabs.vue (barre fixe juste au-dessus du bottom nav, mobile uniquement, profil de
// quelqu'un d'autre seulement) réserve sa propre hauteur en plus de celle du bottom nav — sans ça
// le bas de la page se retrouverait caché derrière les deux barres empilées.
const mobileProfileTabsOffset = computed(() => (showProfileMobileTabsBar.value ? PROFILE_MOBILE_TABS_HEIGHT : 0))

// Position des boutons ronds flottants (ScrollToTopButton, réglages d'album / de profil, "+"…),
// une seule règle pour tous : juste au-dessus des barres fixes du bas réellement affichées, avec
// un petit écart. `--fab-bottom` = 1er étage (bouton du bas), `--fab-step` = écart d'un étage à
// l'autre (bouton 56px + 10px). Barres prises en compte (mobile) : bottom nav (connecté), barre
// d'onglets du profil d'un autre (AppProfileMobileTabs.vue), barres propres à une page
// (fabLayoutStore, ex : onglets Photos / Notes d'un album). Sans barre (visiteur non connecté),
// au-dessus de la zone sécurisée de l'écran.
const FAB_GAP_MOBILE = 12
const FAB_BOTTOM_DESKTOP = 24
const BOTTOM_NAV_HEIGHT = 56
const { extraBottomBarsHeight } = storeToRefs(useFabLayoutStore())
const fabLayoutVars = computed(() => {
  if (!mobile.value) return { '--fab-bottom': `${FAB_BOTTOM_DESKTOP}px`, '--fab-step': '66px' }
  const bars =
    (isAuthenticated.value ? BOTTOM_NAV_HEIGHT + mobileProfileTabsOffset.value : 0) + extraBottomBarsHeight.value
  return {
    '--fab-bottom': bars > 0 ? `${bars + FAB_GAP_MOBILE}px` : `calc(${FAB_GAP_MOBILE}px + env(safe-area-inset-bottom))`,
    '--fab-step': '66px'
  }
})

const mainMarginTop = computed(() => {
  if (!isAuthenticated.value) return '0px'
  if (mobile.value) return '0px'
  return '4rem'
})

const mainMaxHeight = computed(() => {
  if (!isAuthenticated.value) return '100vh'
  if (mobile.value) return `calc(100vh - 56px - ${mobileProfileTabsOffset.value}px)`
  return 'calc(100vh - 4rem)'
})
</script>
