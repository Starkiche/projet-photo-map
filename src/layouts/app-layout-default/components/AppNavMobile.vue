<template>
  <!-- `size="x-small"` : seule taille "stacked" de Vuetify dont --v-btn-height (56px) correspond
       exactement à la hauteur fixe de v-bottom-navigation — icône + libellé tiennent donc sans
       faire grandir la barre (tous les calculs de mise en page ailleurs supposent 56px en dur). -->
  <!-- 5 boutons, contenus d'abord et profil à droite (demande explicite) : Photos (panneau),
       Adresses (direct), Explorer (panneau), Défi (direct), Profil (panneau). Les notifications ont
       quitté la barre pour une pastille flottante en haut à droite (ci-dessous). -->
  <v-bottom-navigation v-model="activeNavItem" grow :elevation="8" class="app-nav-mobile" color="green800">
    <!-- Panneau vers ses pages de photos (bibliothèque, toutes ses photos, globe), même patron que
         "Explorer" et "Profil" (NavMenuSheet). -->
    <v-btn value="photos" size="x-small" @click="photosSheet = true">
      <v-icon :icon="mdiImageMultipleOutline" size="22" />
      <span class="text-uppercase">Photos</span>
    </v-btn>

    <v-btn
      value="adresses"
      size="x-small"
      :to="currentUsername ? { name: RouteName.ADRESSES, params: { username: currentUsername } } : undefined"
    >
      <v-icon :icon="mdiSilverwareForkKnife" size="22" />
      <span class="text-uppercase">Adresses</span>
    </v-btn>

    <!-- Panneau vers les 5 sous-menus d'Explorer plutôt qu'une barre dédiée
         (AppExploreMobileTabs.vue, retiré) — mêmes destinations que la sidebar desktop
         équivalente (AppExploreSidebar.vue), dupliquées ici pour la même raison qu'elle. -->
    <v-btn value="explorer" size="x-small" @click="exploreSheet = true">
      <v-icon :icon="mdiCompassOutline" size="22" />
      <span class="text-uppercase">Explorer</span>
    </v-btn>

    <!-- Défi quotidien : pastille "NEW" violette tant que le défi du jour n'a pas été commencé. -->
    <v-btn value="challenges" size="x-small" :to="{ name: RouteName.CHALLENGES }">
      <span class="nav-challenge-icon">
        <v-icon :icon="mdiMapMarkerQuestionOutline" size="22" />
        <span v-if="showNewBadge" class="nav-new-chip">NEW</span>
      </span>
      <span class="text-uppercase">Défi</span>
    </v-btn>

    <!-- Pas de navigation directe : panneau vers le profil, les statistiques, Planifier, les
         réglages et l'aide (la barre de sous-onglets au-dessus du bottom nav reste réservée au
         profil de quelqu'un d'autre, cf. AppProfileMobileTabs.vue / useShowProfileMobileTabsBar). -->
    <v-btn value="home" size="x-small" @click="profileSheet = true">
      <v-icon :icon="mdiAccountCircleOutline" size="22" />
      <span class="text-uppercase">Profil</span>
    </v-btn>
  </v-bottom-navigation>

  <!-- Notifications : pastille ronde flottante en haut à droite (fond flouté, compteur rouge),
       masquée en défilant vers le bas et de retour en remontant. Les pages qui ont déjà quelque
       chose en haut à droite sur mobile le décalent (carte des adresses, globe du profil, globe de
       la communauté) ; absente du jeu du défi (plein écran). -->
  <Transition name="notif-fab">
    <button
      v-if="showNotificationFab"
      type="button"
      class="notif-fab"
      :aria-label="
        notificationsBadgeVisible ? `Notifications : ${notificationsBadgeContent} non lues` : 'Notifications'
      "
      @click="openNotifications()"
    >
      <v-badge :model-value="notificationsBadgeVisible" :content="notificationsBadgeContent" color="error" floating>
        <v-icon :icon="mdiBellOutline" size="22" />
      </v-badge>
    </button>
  </Transition>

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

  <v-bottom-sheet v-model="notificationsSheet" max-width="500">
    <v-card class="notif-sheet">
      <!-- En-tête primary : poignée, titre centré + compteur, fermeture, puis les deux actions
           groupées. Textes en blanc fixe (pas BaseTypography : sa couleur passe par un style
           inline noir par défaut, et son text-color="white" suit le thème, #1a1a1a en sombre). -->
      <div class="notif-sheet__header">
        <div class="notif-sheet__handle" />
        <button type="button" class="notif-sheet__close" aria-label="Fermer" @click="notificationsSheet = false">
          <v-icon :icon="mdiClose" size="20" />
        </button>
        <div class="notif-sheet__title">Notifications</div>
        <div class="notif-sheet__subtitle">{{ notificationsSubtitle }}</div>

        <!-- "Tout supprimer" en deux taps (le 1er arme, le 2nd confirme dans les 3 s) : action
             irréversible, mais une modale de confirmation par-dessus ce bottom sheet serait lourde. -->
        <div class="notif-sheet__actions">
          <button
            type="button"
            class="notif-sheet__action"
            :disabled="notificationsStore.unreadCount === 0"
            @click="notificationsStore.markAllRead()"
          >
            <v-icon :icon="mdiCheckAll" size="16" />
            Tout lire
          </button>
          <button
            type="button"
            class="notif-sheet__action"
            :class="{ 'notif-sheet__action--danger': deleteAllArmed }"
            :disabled="!notificationsStore.notifications.length || isDeletingAll"
            @click="onDeleteAll()"
          >
            <v-progress-circular v-if="isDeletingAll" indeterminate size="14" width="2" />
            <v-icon v-else :icon="mdiDeleteOutline" size="16" />
            {{ deleteAllArmed ? 'Confirmer ?' : 'Tout supprimer' }}
          </button>
        </div>
      </div>

      <div class="notif-sheet__list">
        <template v-if="notificationsStore.isLoadingList && !notificationsStore.notifications.length">
          <v-skeleton-loader v-for="n in 3" :key="n" type="list-item-avatar-two-line" />
        </template>
        <div v-else-if="!notificationsStore.notifications.length" class="notif-sheet__empty">
          <div class="notif-sheet__empty-icon">
            <v-icon :icon="mdiBellCheckOutline" size="32" color="primary" />
          </div>
          <div class="pm-text-lg font-weight-bold">Vous êtes à jour</div>
          <div class="pm-text-xs text-medium-emphasis">Vos nouvelles notifications apparaîtront ici.</div>
        </div>
        <template v-else>
          <NotificationRow
            v-for="notif in notificationsStore.notifications"
            :key="notif.id"
            :notif="notif"
            @close="notificationsSheet = false"
          />
        </template>
      </div>
    </v-card>
  </v-bottom-sheet>
</template>

<script setup lang="ts">
import NotificationRow from '@/components/app/NotificationRow.vue'
import { useProfileNavItems } from '@/composables/utils/useProfileNavItems'
import NavMenuSheet, { type INavMenuSheetItem } from './NavMenuSheet.vue'
import { useNavSheetImages } from './useNavSheetImages'
import useToast from '@/composables/utils/useToast'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { ADMIN_ROUTE_NAMES } from '@/router/adminRouteNames'
import { useAuthStore } from '@/stores/authStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import {
  mdiShieldAccountOutline,
  mdiAccountCircleOutline,
  mdiAccountSearchOutline,
  mdiBellCheckOutline,
  mdiBellOutline,
  mdiCheckAll,
  mdiClose,
  mdiCogOutline,
  mdiCompassOutline,
  mdiDeleteOutline,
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
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import { PALETTE } from '@/assets/styles/palette'

const route = useRoute()
const authStore = useAuthStore()
const notificationsStore = useNotificationsStore()

const isAuthenticated = computed(() => authStore.isAuthenticated)
const { showNewBadge } = useChallengeNewBadge()
const notificationsSheet = ref(false)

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
    fromNavItem('albums', 'Bibliothèque', [RouteName.VOYAGES]),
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

// Photos en fond des grandes tuiles (cf. useNavSheetImages.ts), chargées à l'ouverture d'un menu.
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

// Photos : 3 tuiles photo côte à côte — couverture du dernier album, mosaïque des dernières
// photos, carte pour le globe.
const photosMenuItems = computed(() =>
  photosDestinations.value.map((d) => {
    const item = toSheetItem(d)
    if (d.value === 'albums') return { ...item, image: images.albumCover.value }
    if (d.value === 'photos') {
      const recent = images.recentPhotos.value
      return recent.length >= 2 ? { ...item, images: recent } : { ...item, image: recent[0] ?? images.fallbackPhotos }
    }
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

watch(photosSheet, (open) => open && currentUsername.value && void images.loadPhotos(currentUsername.value))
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

const notificationsBadgeVisible = computed(() => notificationsStore.unreadCount > 0 && !notificationsStore.badgeSeen)
const notificationsBadgeContent = computed(() =>
  notificationsStore.unreadCount > 99 ? '99+' : String(notificationsStore.unreadCount)
)

// Cf. AppNavDesktop.vue : le polling suit l'état de connexion, pas le cycle de vie du composant.
watch(
  isAuthenticated,
  (authenticated) => (authenticated ? notificationsStore.startPolling() : notificationsStore.stopPolling()),
  { immediate: true }
)

watch(notificationsSheet, (open) => {
  if (open) notificationsStore.fetchList()
})

const openNotifications = () => {
  notificationsSheet.value = true
  notificationsStore.dismissBadge()
}

const notificationsSubtitle = computed(() => {
  const count = notificationsStore.unreadCount
  if (count === 0) return 'Tout est lu'
  return count === 1 ? '1 non lue' : `${count > 99 ? '99+' : count} non lues`
})

const toast = useToast()
const deleteAllArmed = ref(false)
const isDeletingAll = ref(false)
let deleteAllTimer: ReturnType<typeof setTimeout> | null = null

const onDeleteAll = async () => {
  if (!deleteAllArmed.value) {
    deleteAllArmed.value = true
    deleteAllTimer = setTimeout(() => (deleteAllArmed.value = false), 3000)
    return
  }
  if (deleteAllTimer) clearTimeout(deleteAllTimer)
  deleteAllArmed.value = false
  isDeletingAll.value = true
  try {
    await notificationsStore.deleteAllNotifications()
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err)
    toast.displayError({ message: `Erreur : ${errorMessage}` })
  } finally {
    isDeletingAll.value = false
  }
}

// Fermer le panneau désarme une éventuelle confirmation en attente.
watch(notificationsSheet, (open) => {
  if (open) return
  if (deleteAllTimer) clearTimeout(deleteAllTimer)
  deleteAllArmed.value = false
})

// Ces routes sont les onglets de la page profil de l'utilisateur connecté (albums, photos à la
// une, globe, adresses, stats) : les boutons "Photos", "Adresses" et "Profil" ne restent actifs que si c'est bien ce
// profil-là qui est consulté, pas celui de quelqu'un d'autre atteint via la même route (ex: la
// page "adresses" de quelqu'un d'autre).
const isOwnScopedPage = computed(() => !route.params.username || route.params.username === authStore.currentUsername)

// Bouton allumé selon la page : Photos (bibliothèque, un album, toutes ses photos, globe), Adresses,
// Explorer, Défi, Profil (profil, statistiques, Planifier, réglages, aide). Pages d'un profil : le
// sien seulement (celui de quelqu'un d'autre a sa propre barre d'onglets).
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
    if (name === RouteName.VOYAGE_CONSULT) return 'photos'
    if (PHOTOS_ROUTES.includes(name)) return isOwnScopedPage.value ? 'photos' : undefined
    if (name === RouteName.ADRESSES) return isOwnScopedPage.value ? 'adresses' : undefined
    if (PROFILE_ROUTES.includes(name)) return isOwnScopedPage.value ? 'home' : undefined
    if (PROFILE_MENU_ROUTES.includes(name)) return 'home'
    if (name === RouteName.EXPLORE) return 'explorer'
    if (name === RouteName.CHALLENGES || name === RouteName.CHALLENGE_GAME) return 'challenges'
    return undefined
  },
  set() {}
})

// ── Pastille des notifications ──
// Masquée en défilant vers le bas (au-delà du haut de page), de retour dès qu'on remonte ou qu'on
// change de page. Pas sur le jeu du défi (plein écran, ses propres commandes en haut).
const SCROLL_HIDE_THRESHOLD = 8
const notificationFabHidden = ref(false)
const showNotificationFab = computed(() => route.name !== RouteName.CHALLENGE_GAME && !notificationFabHidden.value)
let mainEl: HTMLElement | null = null
let lastScrollTop = 0

const onMainScroll = () => {
  if (!mainEl) return
  const top = mainEl.scrollTop
  const delta = top - lastScrollTop
  if (top < 40) notificationFabHidden.value = false
  else if (delta > SCROLL_HIDE_THRESHOLD) notificationFabHidden.value = true
  else if (delta < -SCROLL_HIDE_THRESHOLD) notificationFabHidden.value = false
  if (Math.abs(delta) > SCROLL_HIDE_THRESHOLD || top < 40) lastScrollTop = top
}

watch(
  () => route.fullPath,
  () => {
    notificationFabHidden.value = false
    lastScrollTop = 0
  }
)

onMounted(() => {
  mainEl = document.getElementById('main')
  mainEl?.addEventListener('scroll', onMainScroll, { passive: true })
})
onBeforeUnmount(() => mainEl?.removeEventListener('scroll', onMainScroll))
</script>

<style scoped lang="scss">
/* Pastille des notifications : en haut à droite, sous la zone sécurisée (encoche). Au-dessus des
   cartes Leaflet (z-index 1000) et du contenu, sous les barres de sélection (1010) et les panneaux
   / fenêtres de Vuetify. Les pages qui ont des commandes à cet endroit les décalent de
   NOTIF_FAB_SPACE (56px) : carte des adresses, globe du profil, globe de la communauté. */
.notif-fab {
  position: fixed;
  top: calc(10px + env(safe-area-inset-top));
  right: 10px;
  z-index: 1006;
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(var(--v-border-color), 0.12);
  border-radius: 50%;
  color: rgb(var(--v-theme-on-surface));
  background: rgba(var(--v-theme-surface), var(--pm-alpha-75));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: var(--pm-shadow-md);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.notif-fab:active {
  transform: scale(0.94);
}

.notif-fab-enter-active,
.notif-fab-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.notif-fab-enter-from,
.notif-fab-leave-to {
  opacity: 0;
  transform: translateY(-12px) scale(0.9);
}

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
  :deep(.v-btn) {
    min-width: 0;
  }

  /* Vuetify étire ce libellé à la largeur du bouton (pour l'ellipsis sur les longs libellés) mais
     garde `text-align: start` par défaut, ce qui le décale visuellement à gauche de l'icône
     au-dessus (elle bien centrée dans le bouton). */
  :deep(.v-btn__content > span.text-uppercase) {
    text-align: center;
  }
}

/* Panneau des notifications (bottom sheet). */

/* Pas de contour de focus ni de surlignage au toucher sur ces boutons (jugé disgracieux) :
   le retour visuel passe par le fond (:active, état "Confirmer ?"). */
.notif-sheet__close,
.notif-sheet__action {
  border: none;
  outline: none;
  box-shadow: none;
  -webkit-tap-highlight-color: transparent;
}

.notif-sheet__close:focus,
.notif-sheet__close:focus-visible,
.notif-sheet__action:focus,
.notif-sheet__action:focus-visible {
  outline: none;
  box-shadow: none;
}
.notif-sheet {
  border-radius: var(--pm-radius-xl) var(--pm-radius-xl) 0 0 !important;
  overflow: hidden;
}

.notif-sheet__header {
  position: relative;
  padding: 10px 16px 14px;
  text-align: center;
  color: rgb(var(--v-theme-pmWhite));
  background: linear-gradient(135deg, rgb(var(--v-theme-primary)) 0%, rgba(var(--v-theme-primary), var(--pm-alpha-75)) 100%);
}

.notif-sheet__handle {
  width: 40px;
  height: 4px;
  margin: 0 auto 10px;
  border-radius: 2px;
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-50));
}

.notif-sheet__close {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
}

.notif-sheet__title {
  font-size: var(--pm-text-xl);
  font-weight: 700;
  line-height: 1.3;
}

.notif-sheet__subtitle {
  font-size: var(--pm-text-sm);
  opacity: var(--pm-alpha-75);
}

.notif-sheet__actions {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 14px;
}

.notif-sheet__action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: var(--pm-radius-pill);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-sm);
  font-weight: 600;
  white-space: nowrap;
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  transition:
    background 0.15s ease,
    opacity 0.15s ease;
}

.notif-sheet__action:active:not(:disabled) {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-35));
}

.notif-sheet__action:disabled {
  opacity: var(--pm-alpha-50);
}

/* 1er tap sur "Tout supprimer" : le bouton passe en rouge plein en attendant la confirmation. */
.notif-sheet__action--danger {
  background: rgb(var(--v-theme-error));
}

.notif-sheet__list {
  max-height: 65vh;
  overflow-y: auto;
  padding-bottom: env(safe-area-inset-bottom);
}

.notif-sheet__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 32px 24px 40px;
  text-align: center;
}

.notif-sheet__empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin-bottom: 8px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}
</style>
