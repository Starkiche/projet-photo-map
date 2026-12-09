<template>
  <v-app id="layout" class="bg-mainBg" translate="no" :full-height="true" :style="[fabLayoutVars, profileBarVars, mobileHeaderVars]">
    <!-- 1re tabulation : passer la navigation et aller droit au contenu de la page (clavier). Le
         focus est posé à la main : un href="#content" changerait l'adresse (vue-router). -->
    <a href="#content" class="pm-skip-link" @click.prevent="focusContent">Aller au contenu</a>
    <!-- Pas de menu de navigation pour un utilisateur déconnecté (demande explicite) : sans
         session, il n'a accès qu'à /bienvenue (et aux pages publiques atteintes par lien direct,
         ex: un profil partagé) — un menu qui l'emmènerait vers Explorer ou d'autres sections
         n'a pas lieu d'être affiché. -->
    <!-- PC : une seule colonne de navigation à gauche (AppMainSidebar.vue), plus de barre en haut. -->
    <AppMainSidebar v-if="!mobile && isAuthenticated" />
    <AppNavMobile v-if="mobile && isAuthenticated" />

    <v-main
      id="main"
      class="position-relative d-flex flex-column scrollable pt-0 mr-0 overflow-y-auto"
      :style="{ marginTop: mainMarginTop, overflowY: mainNoScroll ? 'hidden' : undefined }"
      :max-height="mainMaxHeight"
    >
      <div id="content" class="flex-grow-1" tabindex="-1" style="outline: none">
        <!-- Mobile : logo + cloche en haut de la page, part avec le défilement. -->
        <AppMobileHeader v-if="showMobileHeader" />
        <!-- Fin de premium : photos bientôt supprimées (cf. stores/planStore.ts). -->
        <PremiumGraceBanner v-if="isAuthenticated" />
        <!-- Albums, globe, adresses, statistiques de quelqu'un d'autre : « ← Albums de B ». -->
        <ProfileContextBar v-if="profileContext" :key="profileContext.username" v-bind="profileContext" />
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
import ProfileContextBar from '@/components/app/ProfileContextBar.vue'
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
import AppMainSidebar from './components/AppMainSidebar.vue'
import AppMobileHeader from './components/AppMobileHeader.vue'
import AppNavMobile from './components/AppNavMobile.vue'
import AppSidebar from './components/AppSidebar.vue'
import { isPageFullHeight } from '@/composables/utils/usePageFullHeight'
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
// Lien « Aller au contenu » : focus sur le contenu de la page, la tabulation suivante y continue.
const focusContent = () => document.getElementById('content')?.focus()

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
const mainNoScroll = computed(() => !!route.meta.noScroll || (mobile.value && !!route.meta.mobileNoScroll) || isCommunityGlobeTab.value || pageFullHeight.value)

// Bannière du haut (mobile, connecté) : partout sauf le jeu du défi (plein écran) et les Paramètres
// (leur propre bandeau collé, demande explicite). Sa hauteur (`--mobile-header-h`, 0 sans bannière)
// est retirée par les pages carte / globe plein cadre (adresses, globe du profil, globe de la
// communauté), comme celle du bandeau « Albums de B ».
const NO_MOBILE_HEADER_ROUTES: string[] = [RouteName.CHALLENGE_GAME, RouteName.SETTINGS]
const showMobileHeader = computed(
  () => mobile.value && isAuthenticated.value && !NO_MOBILE_HEADER_ROUTES.includes(route.name as string)
)
const mobileHeaderVars = computed(() => ({
  '--mobile-header-h': showMobileHeader.value ? 'calc(52px + env(safe-area-inset-top))' : '0px'
}))

// Position des boutons ronds flottants (ScrollToTopButton, réglages d'album / de profil, "+"…),
// une seule règle pour tous : juste au-dessus des barres fixes du bas réellement affichées, avec
// un petit écart. `--fab-bottom` = 1er étage (bouton du bas), `--fab-step` = écart d'un étage à
// l'autre (bouton 56px + 10px). Barres prises en compte (mobile) : bottom nav (connecté), barres propres à une page
// (fabLayoutStore, ex : onglets Photos / Notes d'un album). Sans barre (visiteur non connecté),
// au-dessus de la zone sécurisée de l'écran.
const FAB_GAP_MOBILE = 12
const FAB_BOTTOM_DESKTOP = 24
const BOTTOM_NAV_HEIGHT = 56
const { extraBottomBarsHeight } = storeToRefs(useFabLayoutStore())
const fabLayoutVars = computed(() => {
  if (!mobile.value) return { '--fab-bottom': `${FAB_BOTTOM_DESKTOP}px`, '--fab-step': '66px' }
  const bars =
    (isAuthenticated.value ? BOTTOM_NAV_HEIGHT : 0) + extraBottomBarsHeight.value
  return {
    '--fab-bottom': bars > 0 ? `${bars + FAB_GAP_MOBILE}px` : `calc(${FAB_GAP_MOBILE}px + env(safe-area-inset-bottom))`,
    '--fab-step': '66px'
  }
})

// Bandeau « Albums de B » (rubrique du profil de quelqu'un d'autre, `meta.profileSection`). Sa
// hauteur (`--profile-bar-h`, 0 sans bandeau) est retirée par les pages carte plein cadre (adresses,
// globe), qui sinon déborderaient sous le bas de l'écran.
const PROFILE_BAR_HEIGHT = 56
const profileContext = computed(() => {
  const section = route.meta.profileSection
  const username = route.params.username
  if (!section || typeof username !== 'string' || username === authStore.currentUsername) return null
  return { username, section }
})
const profileBarVars = computed(() => ({ '--profile-bar-h': profileContext.value ? `${PROFILE_BAR_HEIGHT}px` : '0px' }))

// Plus de barre en haut sur PC : le contenu commence tout en haut.
const mainMarginTop = computed(() => '0px')

const mainMaxHeight = computed(() => {
  if (!isAuthenticated.value) return '100vh'
  if (mobile.value) return 'calc(100vh - 56px)'
  return '100vh'
})
</script>
