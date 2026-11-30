<template>
  <!-- `size="x-small"` : seule taille "stacked" de Vuetify dont --v-btn-height (56px) correspond
       exactement à la hauteur fixe de v-bottom-navigation — la barre ne grandit pas (tous les
       calculs de mise en page ailleurs supposent 56px en dur). -->
  <!-- 5 boutons, contenus d'abord et profil à droite (demande explicite) : Photos (panneau),
       Adresses (direct), Explorer (panneau), Défi (direct), Profil (panneau). Les notifications sont
       dans la bannière du haut (AppMobileHeader.vue). -->
  <!-- Icônes seules (libellés en aria-label) ; bouton de la page affichée : icône pleine, entourée
       d'une croix primary (NavActiveCross, 4 traits des coins vers l'icône). Pas de `color` : aucune
       icône en primary.
       Fond = celui de la page (`background`, noir en mode sombre) plutôt que `surface` (gris foncé). -->
  <!-- Chaque bouton agit dès que le doigt se lève (`tap`, cf. useReliableTap.ts) : sur Android, le
       clic d'un toucher qui arrête un défilement est perdu (il fallait toucher deux fois). D'où aussi
       des `router.push` plutôt que des `to` pour Adresses et Défi. -->
  <v-bottom-navigation v-model="activeNavItem" grow :elevation="8" class="app-nav-mobile" bg-color="background">
    <!-- Panneau vers ses pages de photos (bibliothèque, toutes ses photos, globe), même patron que
         "Explorer" et "Profil" (NavMenuSheet). -->
    <v-btn value="photos" size="x-small" aria-label="Photos" v-bind="tap(() => (photosSheet = true))">
      <NavActiveCross />
      <v-icon :icon="activeNavItem === 'photos' ? mdiImageMultiple : mdiImageMultipleOutline" size="24" />
    </v-btn>

    <v-btn value="adresses" size="x-small" aria-label="Adresses" v-bind="tap(goToAdresses)">
      <NavActiveCross />
      <v-icon :icon="mdiSilverwareForkKnife" size="24" />
    </v-btn>

    <!-- Panneau vers les 5 sous-menus d'Explorer plutôt qu'une barre dédiée
         (AppExploreMobileTabs.vue, retiré) — mêmes destinations que la sidebar desktop
         équivalente (AppExploreSidebar.vue), dupliquées ici pour la même raison qu'elle. -->
    <v-btn value="explorer" size="x-small" aria-label="Explorer" v-bind="tap(() => (exploreSheet = true))">
      <NavActiveCross />
      <v-icon :icon="activeNavItem === 'explorer' ? mdiCompass : mdiCompassOutline" size="24" />
    </v-btn>

    <!-- Défi quotidien : pastille "NEW" violette tant que le défi du jour n'a pas été commencé. -->
    <v-btn value="challenges" size="x-small" aria-label="Défi" v-bind="tap(goToChallenges)">
      <NavActiveCross />
      <span class="nav-challenge-icon">
        <v-icon :icon="activeNavItem === 'challenges' ? mdiMapMarkerQuestion : mdiMapMarkerQuestionOutline" size="24" />
        <span v-if="showNewBadge" class="nav-new-chip">NEW</span>
      </span>
    </v-btn>

    <!-- Pas de navigation directe : panneau vers le profil, les statistiques, Planifier, les
         réglages et l'aide (le profil de quelqu'un d'autre se parcourt par ses tuiles, dans la page). -->
    <v-btn value="home" size="x-small" aria-label="Profil" v-bind="tap(() => (profileSheet = true))">
      <NavActiveCross />
      <v-icon :icon="activeNavItem === 'home' ? mdiAccountCircle : mdiAccountCircleOutline" size="24" />
    </v-btn>
  </v-bottom-navigation>

  <!-- Photos : 3 tuiles côte à côte. -->
  <NavMenuSheet
    v-model="photosSheet"
    title="Mes photos"
    subtitle="Vos albums et vos souvenirs"
    :items="photosMenuItems"
    :columns="3"
    @select="onNavItemSelect"
  />
  <!-- « Mon profil » sur toute la largeur, puis 2×2 : Statistiques | Planifier un voyage, Réglages | Aide,
       mêmes tuiles que le panneau Explorer (80px). -->
  <NavMenuSheet
    v-model="profileSheet"
    title="Mon profil"
    :subtitle="images.displayName.value ? `Bonjour ${images.displayName.value}` : undefined"
    :items="profileMenuItems"
    :columns="2"
    tile-layout="horizontal"
    @select="onNavItemSelect"
  />
  <!-- Fil d'actualité en tuile large (entrée principale), les 4 autres en grille 2×2 : 5 tuiles sur
       3 colonnes laissaient une ligne incomplète, jugée désordonnée. -->
  <NavMenuSheet
    v-model="exploreSheet"
    title="Explorer"
    subtitle="Ce que partage la communauté"
    :items="exploreMenuItems"
    :columns="2"
    tile-layout="horizontal"
    @select="(item) => goToExploreTab(item.value)"
  />

  <!-- Écran plein écran des notifications (ouvert par la cloche de la bannière du haut). -->
  <NotificationsScreen />
</template>

<script setup lang="ts">
import { useNotificationsScreen } from '@/composables/notifications/useNotificationsScreen'
import { useProfileNavItems } from '@/composables/utils/useProfileNavItems'
import { useProfileSidebarUsername } from '@/composables/utils/useProfileSidebarUsername'
import NavActiveCross from './NavActiveCross.vue'
import NavMenuSheet, { type INavMenuSheetItem } from './NavMenuSheet.vue'
import NotificationsScreen from './NotificationsScreen.vue'
import { useNavSheetImages } from './useNavSheetImages'
import { useReliableTap } from '@/composables/utils/useReliableTap'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { ADMIN_ROUTE_NAMES } from '@/router/adminRouteNames'
import { useAuthStore } from '@/stores/authStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import {
  mdiShieldAccountOutline,
  mdiAccountCircle,
  mdiAccountCircleOutline,
  mdiCompass,
  mdiImageMultiple,
  mdiMapMarkerQuestion,
  mdiAccountSearchOutline,
  mdiCogOutline,
  mdiCompassOutline,
  mdiEarth,
  mdiHelpCircleOutline,
  mdiImageMultipleOutline,
  mdiMapMarkerMultipleOutline,
  mdiMapMarkerPath,
  mdiNewspaperVariantOutline,
  mdiSilverwareForkKnife,
  mdiTagOutline,
  mdiMapMarkerQuestionOutline
} from '@mdi/js'
import { useChallengeNewBadge } from '@/composables/challenge/useChallengeNewBadge'
import { computed, ref, watch } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import { PALETTE } from '@/assets/styles/palette'

const route = useRoute()
const authStore = useAuthStore()
const notificationsStore = useNotificationsStore()

const isAuthenticated = computed(() => authStore.isAuthenticated)
const { showNewBadge } = useChallengeNewBadge()

// Panneaux "Photos" et "Profil" (boutons du bottom nav ci-dessus) : destinations de
// useProfileNavItems (mêmes routes que AppProfileSidebar.vue sur PC), regroupées autrement et avec
// des libellés complets plutôt que les libellés courts en majuscules des barres d'onglets.
const currentUsername = computed(() => authStore.currentUsername ?? '')
const profileNavItems = useProfileNavItems(currentUsername)
const navItem = (value: string) => profileNavItems.value.find((i) => i.value === value)

interface INavDestination {
  value: string
  label: string
  icon?: string
  to: RouteLocationRaw
  // Routes pour lesquelles la tuile est mise en avant (page affichée).
  routes: string[]
  // Seulement sur son propre profil (pas sur la même page chez quelqu'un d'autre).
  ownOnly?: boolean
}

const fromNavItem = (value: string, label: string, routes: string[]): INavDestination | null => {
  const item = navItem(value)
  return item ? { value, label, icon: item.icon, to: item.to, routes, ownOnly: true } : null
}

const photosDestinations = computed(() =>
  [
    fromNavItem('albums', 'Mes albums', [RouteName.VOYAGES]),
    fromNavItem('photos', 'Mes photos', [RouteName.MY_PHOTOS]),
    fromNavItem('globe', 'Mon globe', [RouteName.ALL_PICTURES])
  ].filter((d): d is INavDestination => !!d)
)

const profileDestinations = computed(() =>
  [
    fromNavItem('profil', 'Mon profil', [RouteName.USER_PROFILE]),
    fromNavItem('stats', 'Statistiques', [RouteName.PROFILE_STATS]),
    {
      value: 'trip_plans',
      label: 'Planifier un voyage',
      icon: mdiMapMarkerPath,
      to: { name: RouteName.TRIP_PLANS },
      routes: [RouteName.TRIP_PLANS, RouteName.TRIP_PLAN_DETAIL]
    },
    {
      value: 'settings',
      label: 'Réglages',
      icon: mdiCogOutline,
      to: { name: RouteName.SETTINGS },
      routes: [RouteName.SETTINGS]
    },
    {
      value: 'aide',
      label: 'Aide',
      icon: mdiHelpCircleOutline,
      to: { name: RouteName.HELP },
      routes: [RouteName.HELP, RouteName.HELP_TOPIC]
    },
    // Admins seulement (simple raccourci : pages et API restent protégées).
    authStore.isAdmin
      ? { value: 'admin', label: 'Administration', icon: mdiShieldAccountOutline, to: { name: RouteName.ADMIN }, routes: ADMIN_ROUTE_NAMES }
      : null
  ].filter((d): d is INavDestination => !!d)
)

const isDestinationActive = (d: INavDestination) =>
  d.routes.includes(route.name as string) && (!d.ownOnly || isOwnScopedPage.value)

const toSheetItem = (d: INavDestination): INavMenuSheetItem => ({
  value: d.value,
  label: d.label,
  icon: d.icon ?? '',
  active: isDestinationActive(d)
})

// Photos en fond des grandes tuiles (cf. useNavSheetImages.ts).
const images = useNavSheetImages()

// Couleur propre à chaque petite tuile (fond pastel et pastille).
const ACCENTS: Record<string, string> = {
  stats: PALETTE.pmBlue,
  trip_plans: PALETTE.pmOchre,
  settings: PALETTE.pmSlate,
  aide: PALETTE.pmSage,
  admin: PALETTE.pmForest,
  communityGlobe: PALETTE.pmBlue,
  addressLists: PALETTE.pmRust,
  theme: PALETTE.pmPlum,
  users: PALETTE.pmSage
}

// Photos : 3 tuiles photo côte à côte, avec des photos fixes (les mêmes pour tout le monde).
const photosMenuItems = computed(() =>
  photosDestinations.value.map((d) => {
    const item = toSheetItem(d)
    if (d.value === 'albums') return { ...item, image: images.libraryImage }
    if (d.value === 'photos') return { ...item, image: images.myPhotosImage }
    return { ...item, image: images.globeImage }
  })
)
// Profil : « Mon profil » sur toute la largeur en haut (sa couverture en fond, son avatar), les
// autres en tuiles colorées.
const profileMenuItems = computed(() =>
  profileDestinations.value.map((d) =>
    d.value === 'profil'
      ? {
          ...toSheetItem(d),
          wide: true,
          image: images.profileCover.value,
          avatar: images.avatarUrl.value,
          description: currentUsername.value ? `@${currentUsername.value}` : undefined
        }
      : { ...toSheetItem(d), accent: ACCENTS[d.value], ...(d.value === 'admin' ? { wide: true, description: "Tableau de bord, gestion, charte…" } : {}) }
  )
)
const photosSheet = ref(false)
const profileSheet = ref(false)
const exploreSheet = ref(false)

watch(profileSheet, (open) => open && currentUsername.value && void images.loadProfile(currentUsername.value))

const onNavItemSelect = (item: INavMenuSheetItem) => {
  const target = [...photosDestinations.value, ...profileDestinations.value].find((d) => d.value === item.value)
  if (target) router.push(target.to)
}

// Dropdown "Explorer" (bouton du bottom nav ci-dessus) : mêmes 5 destinations que
// AppExploreSidebar.vue (sidebar desktop équivalente) — dupliqué plutôt que partagé, même choix
// déjà fait entre elle et ExplorePage.vue.
const exploreMenuItems = computed(() => [
  {
    value: 'feed',
    label: "Fil d'actualité",
    icon: mdiNewspaperVariantOutline,
    wide: true,
    description: 'Les derniers albums et photos de la communauté',
    // Photo fixe (la même pour tout le monde).
    image: images.feedImage
  },
  // Même coupure que la tuile voisine : « Photos de la » / « communauté ».
  { value: 'communityGlobe', label: 'Photos de la communauté', icon: mdiEarth, accent: ACCENTS.communityGlobe },
  // Espaces insécables : « Adresses de la » reste sur la 1re ligne, « communauté » passe sur la 2e.
  { value: 'addressLists', label: 'Adresses de la communauté', icon: mdiMapMarkerMultipleOutline, accent: ACCENTS.addressLists },
  { value: 'theme', label: 'Rechercher par thème', icon: mdiTagOutline, accent: ACCENTS.theme },
  { value: 'users', label: 'Utilisateurs', icon: mdiAccountSearchOutline, accent: ACCENTS.users }
])

const goToExploreTab = (tab: string) => {
  router.push({ name: RouteName.EXPLORE, query: { tab } })
}

const tap = useReliableTap()
const goToAdresses = () => {
  if (currentUsername.value) router.push({ name: RouteName.ADRESSES, params: { username: currentUsername.value } })
}
const goToChallenges = () => router.push({ name: RouteName.CHALLENGES })

// Cf. AppNavDesktop.vue : le polling suit l'état de connexion, pas le cycle de vie du composant.
watch(
  isAuthenticated,
  (authenticated) => (authenticated ? notificationsStore.startPolling() : notificationsStore.stopPolling()),
  { immediate: true }
)

// Écran plein écran des notifications (NotificationsScreen.vue), ouvert par la cloche de la bannière
// du haut (AppMobileHeader.vue) — et ici quand une notification touchée sur le téléphone attend une
// réponse dans la liste (NotificationOpenPage.vue).
const { open: openNotifications } = useNotificationsScreen()
watch(() => notificationsStore.openListRequest, openNotifications)

// Ces routes sont les pages du profil de l'utilisateur connecté (albums, photos à la
// une, globe, adresses, stats) : les boutons "Photos", "Adresses" et "Profil" ne restent actifs que si c'est bien ce
// profil-là qui est consulté, pas celui de quelqu'un d'autre atteint via la même route (ex: la
// page "adresses" de quelqu'un d'autre).
// Propriétaire de la page : `:username` de la route, ou pour un album (/album/:folder, sans pseudo)
// son créateur une fois l'album chargé (cf. useProfileSidebarUsername.ts).
const pageOwnerUsername = useProfileSidebarUsername()
const isOwnScopedPage = computed(() => !pageOwnerUsername.value || pageOwnerUsername.value === authStore.currentUsername)

// Bouton allumé selon la page : Photos (bibliothèque, un album, toutes ses photos, globe), Adresses,
// Explorer, Défi, Profil (profil, statistiques, Planifier, réglages, aide). Pages d'un profil : le
// sien seulement. Chez quelqu'un d'autre (son profil, ses albums, un de ses albums, son globe, ses
// adresses, ses statistiques), c'est Explorer qui est allumé : on y est arrivé en explorant.
const PHOTOS_ROUTES: string[] = [RouteName.VOYAGES, RouteName.MY_PHOTOS, RouteName.ALL_PICTURES]
const PROFILE_ROUTES: string[] = [RouteName.USER_PROFILE, RouteName.PROFILE_STATS]
const PROFILE_MENU_ROUTES: string[] = [
  RouteName.TRIP_PLANS,
  RouteName.TRIP_PLAN_DETAIL,
  RouteName.SETTINGS,
  RouteName.HELP,
  RouteName.HELP_TOPIC,
  RouteName.LANDING,
  ...ADMIN_ROUTE_NAMES
]

const activeNavItem = computed({
  get() {
    const name = route.name as string
    // Album : propriétaire inconnu tant qu'il charge → rien d'allumé (pas de saut Photos → Explorer).
    if (name === RouteName.VOYAGE_CONSULT) {
      if (!pageOwnerUsername.value) return undefined
      return isOwnScopedPage.value ? 'photos' : 'explorer'
    }
    if (PHOTOS_ROUTES.includes(name)) return isOwnScopedPage.value ? 'photos' : 'explorer'
    if (name === RouteName.ADRESSES) return isOwnScopedPage.value ? 'adresses' : 'explorer'
    if (PROFILE_ROUTES.includes(name)) return isOwnScopedPage.value ? 'home' : 'explorer'
    if (PROFILE_MENU_ROUTES.includes(name)) return 'home'
    if (name === RouteName.EXPLORE) return 'explorer'
    if (name === RouteName.CHALLENGES || name === RouteName.CHALLENGE_GAME) return 'challenges'
    return undefined
  },
  set() {}
})
</script>

<style scoped lang="scss">
/* Pastille "NEW" (défi du jour pas encore ouvert) en haut à droite de l'icône Défi. */
.nav-challenge-icon {
  position: relative;
  display: inline-flex;
}

.nav-new-chip {
  position: absolute;
  top: -6px;
  left: 14px;
  padding: 1px 5px;
  border-radius: var(--pm-radius-pill);
  font-size: 0.55rem;
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: 0.04em;
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-pmViolet));
  box-shadow: var(--pm-shadow-strong);
}

.app-nav-mobile {
  /* Même couleur neutre pour tous : les boutons à lien (`to`, ex. Adresses) passaient en primary
     une fois leur page affichée. */
  :deep(.v-btn) {
    min-width: 0;
    color: rgb(var(--v-theme-on-surface)) !important;
    /* Pas de rectangle gris d'Android au toucher. */
    -webkit-tap-highlight-color: transparent;
  }

  /* Aucun fond sur les boutons, quel que soit leur état : ni le vert pâle que Vuetify pose sur le
     bouton actif, ni le gris du survol / focus, qui restait collé au bouton touché sur téléphone
     (le survol ne se « termine » qu'au toucher suivant ailleurs). La page affichée se lit à
     l'icône pleine (template) et à la croix primary (ci-dessous). */
  :deep(.v-btn > .v-btn__overlay) {
    opacity: 0 !important;
  }

  /* Croix (NavActiveCross) : sur toute la case du bouton (positionnée sur le v-btn), traits qui se
     dessinent des coins vers l'icône quand le bouton devient actif. */
  /* La croix se place sur toute la case : aucun transform sur le contenu du bouton, qui la
     ramènerait autour de l'icône. D'où aussi pas de « popIn » au survol (animations.scss), qui
     reste collé au bouton touché sur téléphone et resserrait les traits derrière l'icône. */
  :deep(.v-btn > .v-btn__content) {
    position: static;
    animation: none !important;
  }

  /* Apparition : la croix arrive en se resserrant vers l'icône, en fondu. Seuls transform et
     opacity sont animés (pris en charge par la carte graphique) : l'animation reste fluide même
     quand la page qui s'ouvre est lourde (carte des adresses), contrairement au tracé des traits. */
  :deep(.nav-active-cross) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    pointer-events: none;
    opacity: 0;
    transform: scale(1.3);
    transition:
      opacity 0.2s ease,
      transform 0.3s cubic-bezier(0.3, 1.3, 0.5, 1);
    will-change: transform, opacity;
  }

  :deep(.nav-active-cross line) {
    fill: none;
    stroke: rgb(var(--v-theme-primary));
    stroke-width: 4px;
    stroke-linecap: round;
  }

  :deep(.v-btn--active .nav-active-cross) {
    opacity: 1;
    transform: scale(1);
  }

  @media (prefers-reduced-motion: reduce) {
    :deep(.nav-active-cross) {
      transition: none;
    }
  }
}

</style>
