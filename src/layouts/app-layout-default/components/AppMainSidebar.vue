<template>
  <!-- Navigation PC (remplace la barre du haut et les sidebars par rubrique) : une seule colonne à
       gauche, sur toute la hauteur.
        - en haut, collé : le logo, son profil (avatar, nom → son profil) et les notifications ;
        - au milieu, qui défile : toutes les sous-pages, sous le titre de leur rubrique — Photos,
          Adresses, Explorer, Planifier un voyage, Profil (+ Administration pour les admins) ; rien
          pour le profil de quelqu'un d'autre (ses tuiles, dans la page, donnent accès à tout) ;
        - en bas, collé : le stockage (compact). Bascule clair / sombre dans la rubrique Paramètres ;
          déconnexion dans les Réglages.
       Réductible en colonne d'icônes (préférence partagée, useProfileSidebarCollapsed). -->
  <v-navigation-drawer
    permanent
    :rail="collapsed"
    :width="PROFILE_SIDEBAR_WIDTH"
    :rail-width="PROFILE_SIDEBAR_RAIL_WIDTH"
    location="left"
    class="main-sidebar"
  >
    <div class="main-sidebar__inner">
      <!-- ─── En haut ─── -->
      <header class="main-sidebar__top">
        <div class="main-sidebar__brand">
          <RouterLink v-if="!collapsed" :to="homeRoute()" class="main-sidebar__logo" aria-label="Accueil">
            <img :src="logoNameImage" alt="PhotoMap" />
          </RouterLink>
          <PmIconBtn
            :icon="collapsed ? mdiChevronDoubleRight : mdiChevronDoubleLeft"
            :label="collapsed ? 'Agrandir le menu' : 'Réduire le menu'"
            size="sm"
            @click="collapsed = !collapsed"
          />
        </div>
        <div class="main-sidebar__me" :class="{ 'main-sidebar__me--rail': collapsed }">
          <RouterLink v-if="ownUsername" :to="{ name: RouteName.USER_PROFILE, params: { username: ownUsername } }" class="main-sidebar__me-link">
            <v-avatar :size="collapsed ? 36 : 40" color="primary">
              <v-img v-if="me?.avatarUrl" :src="me.avatarUrl" :alt="displayName" cover />
              <span v-else class="main-sidebar__initial">{{ initial }}</span>
            </v-avatar>
            <span v-if="!collapsed" class="main-sidebar__me-text">
              <strong>{{ displayName }}</strong>
              <small>@{{ ownUsername }}</small>
            </span>
          </RouterLink>
          <NotificationBell />
        </div>
        <!-- Menu réduit : Réglages, Aide, thème et admin regroupés derrière un seul bouton « ⋯ ». -->
        <div v-if="collapsed" class="main-sidebar__tools">
          <v-menu location="end">
            <template #activator="{ props: menuProps }">
              <PmIconBtn v-bind="menuProps" :icon="mdiDotsHorizontal" label="Plus d'options" size="sm" :class="{ 'main-sidebar__tool--active': tools.some((t) => t.active) }" />
            </template>
            <v-list density="compact" nav>
              <v-list-item
                v-for="tool in tools"
                :key="tool.key"
                :to="tool.to"
                :active="tool.active"
                :prepend-icon="tool.icon"
                :title="tool.label"
                rounded="lg"
                @click="tool.onClick?.()"
              />
            </v-list>
          </v-menu>
        </div>
        <div v-else class="main-sidebar__tools">
          <PmIconBtn
            v-for="tool in tools"
            :key="tool.key"
            :icon="tool.icon"
            :label="tool.label"
            :to="tool.to"
            size="sm"
            :class="{ 'main-sidebar__tool--active': tool.active }"
            @click="tool.onClick?.()"
          />
        </div>
      </header>

      <!-- ─── Rubriques ─── -->
      <nav class="main-sidebar__sections" aria-label="Navigation principale">
        <section v-for="section in sections" :key="section.title" class="main-sidebar__section">
          <h2 v-if="!collapsed" class="main-sidebar__title">{{ section.title }}</h2>
          <hr v-else class="main-sidebar__rail-sep" />
          <v-list nav density="compact" class="py-0">
            <v-list-item
              v-for="item in section.items"
              :key="item.key"
              :to="item.to"
              :active="item.active"
              :prepend-icon="item.icon"
              :title="item.label"
              rounded="lg"
              class="mx-2"
              @click="item.onClick?.()"
            >
              <template v-if="item.badge && !collapsed" #append>
                <span class="main-sidebar__new">{{ item.badge }}</span>
              </template>
            </v-list-item>
          </v-list>
        </section>
      </nav>

      <!-- ─── En bas ─── -->
      <footer v-if="!collapsed" class="main-sidebar__bottom">
        <SettingsStorageBar compact class="main-sidebar__storage" />
      </footer>
    </div>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import logoNameDarkImage from '@/assets/images/app_logo/logo_name_dark.png'
import logoNameLightImage from '@/assets/images/app_logo/logo_name.png'
import NotificationBell from '@/components/app/NotificationBell.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { useChallengeNewBadge } from '@/composables/challenge/useChallengeNewBadge'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { PROFILE_SIDEBAR_RAIL_WIDTH, PROFILE_SIDEBAR_WIDTH, useProfileSidebarCollapsed } from '@/composables/utils/useProfileSidebarCollapsed'
import { useProfileSidebarUsername } from '@/composables/utils/useProfileSidebarUsername'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import router from '@/router'
import { ADMIN_ROUTE_NAMES } from '@/router/adminRouteNames'
import RouteName from '@/router/RouteName'
import { usersService, type PublicProfile } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { useThemeStore } from '@/stores/themeStore'
import SettingsStorageBar from '@/views/settingsPage/components/SettingsStorageBar.vue'
import {
  mdiAccountSearchOutline,
  mdiBookshelf,
  mdiChartBox,
  mdiChevronDoubleLeft,
  mdiChevronDoubleRight,
  mdiCogOutline,
  mdiDotsHorizontal,
  mdiEarth,
  mdiHelpCircleOutline,
  mdiImageMultipleOutline,
  mdiMapMarkerMultipleOutline,
  mdiMapMarkerPath,
  mdiMapMarkerQuestionOutline,
  mdiMapOutline,
  mdiNewspaperVariantOutline,
  mdiShieldAccountOutline,
  mdiSilverwareForkKnife,
  mdiTagOutline,
  mdiWeatherNight,
  mdiWhiteBalanceSunny
} from '@mdi/js'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute, type RouteLocationRaw } from 'vue-router'

interface ISidebarItem {
  key: string
  label: string
  icon: string
  to?: RouteLocationRaw
  onClick?: () => void
  active: boolean
  badge?: string
}

const authStore = useAuthStore()
const route = useRoute()
const notificationsStore = useNotificationsStore()
const themeStore = useThemeStore()
const collapsed = useProfileSidebarCollapsed()
const { homeRoute } = useHomeRoute()
const { showNewBadge } = useChallengeNewBadge()

const logoNameImage = computed(() => (themeStore.isDarkMode ? logoNameDarkImage : logoNameLightImage))
const ownUsername = computed(() => authStore.currentUsername ?? '')

// Notifications : interrogées tant qu'on est connecté (la sidebar est montée seulement dans ce cas).
watch(
  () => authStore.isAuthenticated,
  (authenticated) => (authenticated ? notificationsStore.startPolling() : notificationsStore.stopPolling()),
  { immediate: true }
)

// ─── Son profil (en haut) ───
const me = ref<PublicProfile | null>(null)
const displayName = computed(() => me.value?.displayName || me.value?.username || ownUsername.value)
const initial = computed(() => (displayName.value || '?').charAt(0).toUpperCase())
const loadMe = async () => {
  if (!ownUsername.value) return
  try {
    me.value = await usersService.getByUsername(ownUsername.value)
  } catch {
    me.value = null
  }
}
onMounted(loadMe)
watch(ownUsername, loadMe)
const onProfileMediaUpdated = (payload: unknown) => {
  const { kind, url } = payload as { kind: 'avatar' | 'cover'; url?: string }
  if (me.value && kind === 'avatar') me.value = { ...me.value, avatarUrl: url }
}
bus.on(EventBusName.PROFILE_MEDIA_UPDATED, onProfileMediaUpdated)
onUnmounted(() => bus.off(EventBusName.PROFILE_MEDIA_UPDATED, onProfileMediaUpdated))

// ─── Rubriques ───
const routeName = computed(() => route.name as string)
// Pages d'un profil (albums, adresses, globe…) : celui de la route (ou le propriétaire de l'album).
const routeUsername = useProfileSidebarUsername()
const isOwnScope = computed(() => !routeUsername.value || routeUsername.value === ownUsername.value)
const isOn = (names: string[], ownOnly = true) => names.includes(routeName.value) && (!ownOnly || isOwnScope.value)

// Explorer : même route, seule la query change (cf. ExplorePage.vue).
const exploreTab = computed(() => (route.query.tab as string) || 'feed')
const isChallengePage = computed(() => routeName.value === RouteName.CHALLENGES || routeName.value === RouteName.CHALLENGE_GAME)
const exploreItem = (tab: string, label: string, icon: string): ISidebarItem => ({
  key: `explore-${tab}`,
  label,
  icon,
  active: routeName.value === RouteName.EXPLORE && exploreTab.value === tab,
  onClick: () => {
    if (routeName.value === RouteName.EXPLORE && exploreTab.value === tab) return
    router.push({ name: RouteName.EXPLORE, query: { tab } })
  }
})

// Pas de rubrique « Profil de @B » : sur le profil de quelqu'un d'autre, tout passe par ses tuiles
// (HomeProfileShortcuts.vue) et le bandeau de retour (ProfileContextBar.vue).
const sections = computed(() => {
  const own = ownUsername.value
  const params = { username: own }
  const list: { title: string; items: ISidebarItem[] }[] = []

  list.push(
    {
      title: 'Mon espace',
      items: [
        { key: 'albums', label: 'Mes albums', icon: mdiBookshelf, to: { name: RouteName.VOYAGES, params }, active: isOn([RouteName.VOYAGES, RouteName.VOYAGE_CONSULT]) },
        { key: 'photos', label: 'Mes photos', icon: mdiImageMultipleOutline, to: { name: RouteName.MY_PHOTOS, params }, active: isOn([RouteName.MY_PHOTOS]) },
        { key: 'globe', label: 'Mon globe', icon: mdiEarth, to: { name: RouteName.ALL_PICTURES, params }, active: isOn([RouteName.ALL_PICTURES]) },
        { key: 'adresses', label: 'Mes adresses', icon: mdiSilverwareForkKnife, to: { name: RouteName.ADRESSES, params }, active: isOn([RouteName.ADRESSES]) },
        {
          key: 'plans',
          label: 'Mes plans de voyage',
          icon: mdiMapMarkerPath,
          to: { name: RouteName.TRIP_PLANS },
          active: isOn([RouteName.TRIP_PLANS, RouteName.TRIP_PLAN_DETAIL, RouteName.TRIP_PLAN_PREVIEW], false)
        },
        { key: 'stats', label: 'Statistiques', icon: mdiChartBox, to: { name: RouteName.PROFILE_STATS, params }, active: isOn([RouteName.PROFILE_STATS]) }
      ]
    },
    {
      title: 'Explorer',
      items: [
        exploreItem('feed', "Fil d'actualité", mdiNewspaperVariantOutline),
        {
          key: 'challenge',
          label: 'Défi du jour',
          icon: mdiMapMarkerQuestionOutline,
          to: { name: RouteName.CHALLENGES },
          active: isChallengePage.value,
          badge: showNewBadge.value ? 'NEW' : undefined
        },
        exploreItem('communityGlobe', 'Carte', mdiMapOutline),
        exploreItem('addressLists', 'Adresses', mdiMapMarkerMultipleOutline),
        exploreItem('theme', 'Par thème', mdiTagOutline),
        exploreItem('users', 'Utilisateurs', mdiAccountSearchOutline)
      ]
    }
  )
  return list
})

// Rangée d'icônes en bas : réglages, aide, bascule clair / sombre, administration.
interface IToolItem {
  key: string
  label: string
  icon: string
  to?: RouteLocationRaw
  onClick?: () => void
  active: boolean
}
const tools = computed<IToolItem[]>(() => [
  { key: 'settings', label: 'Réglages', icon: mdiCogOutline, to: { name: RouteName.SETTINGS }, active: isOn([RouteName.SETTINGS], false) },
  { key: 'help', label: 'Aide', icon: mdiHelpCircleOutline, to: { name: RouteName.HELP }, active: isOn([RouteName.HELP, RouteName.HELP_TOPIC], false) },
  // Bascule clair / sombre (pas une page) : libellé = le mode vers lequel on passe.
  {
    key: 'theme',
    label: themeStore.isDarkMode ? 'Mode clair' : 'Mode sombre',
    icon: themeStore.isDarkMode ? mdiWhiteBalanceSunny : mdiWeatherNight,
    active: false,
    onClick: () => themeStore.toggleTheme()
  },
  ...(authStore.isAdmin
    ? [{ key: 'admin', label: 'Administration', icon: mdiShieldAccountOutline, to: { name: RouteName.ADMIN }, active: isOn(ADMIN_ROUTE_NAMES, false) }]
    : [])
])

</script>

<style scoped>
.main-sidebar__inner {
  display: flex;
  flex-direction: column;
  height: 100%;
}

/* En haut : collé */
.main-sidebar__top {
  flex-shrink: 0;
  padding: 12px 12px 10px;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.main-sidebar__brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.main-sidebar--rail .main-sidebar__brand,
.v-navigation-drawer--rail .main-sidebar__brand {
  justify-content: center;
}

.main-sidebar__logo img {
  display: block;
  height: 30px;
}

.main-sidebar__me {
  display: flex;
  align-items: center;
  gap: 6px;
}

.main-sidebar__me--rail {
  flex-direction: column;
}

.main-sidebar__me-link {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 4px;
  border-radius: var(--pm-radius-md);
  color: inherit;
  text-decoration: none;
  transition: background 0.15s ease;
}

.main-sidebar__me-link:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.main-sidebar__initial {
  font-size: var(--pm-text-md);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
}

.main-sidebar__me-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.main-sidebar__me-text strong,
.main-sidebar__me-text small {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.main-sidebar__me-text strong {
  font-size: var(--pm-text-md);
}

.main-sidebar__me-text small {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* Rubriques : défilent */
/* Barre de défilement fine, sans flèches ni fond (couleur de la sidebar), discrète au repos et
   plus visible au survol ; fondu en haut et en bas pour signaler qu'il y a encore des pages. */
.main-sidebar__sections {
  flex: 1;
  min-height: 0;
  padding: 6px 0 12px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, rgb(0 0 0) 14px, rgb(0 0 0) calc(100% - 18px), transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0, rgb(0 0 0) 14px, rgb(0 0 0) calc(100% - 18px), transparent 100%);
  transition: scrollbar-color 0.2s ease;
}

.main-sidebar__sections:hover {
  scrollbar-color: rgba(var(--v-theme-on-surface), var(--pm-alpha-25)) transparent;
}

.main-sidebar__sections::-webkit-scrollbar {
  width: 6px;
}

.main-sidebar__sections::-webkit-scrollbar-button {
  display: none;
}

.main-sidebar__sections::-webkit-scrollbar-track {
  background: transparent;
}

.main-sidebar__sections::-webkit-scrollbar-thumb {
  border-radius: var(--pm-radius-pill);
  background: transparent;
}

.main-sidebar__sections:hover::-webkit-scrollbar-thumb {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-25));
}

.main-sidebar__section + .main-sidebar__section {
  margin-top: 22px;
}

/* Icônes en pleine couleur du texte (noir en clair) plutôt que grisées (opacité par défaut de
   Vuetify) ; blanches sur la ligne active. */
.main-sidebar__sections :deep(.v-list-item__prepend > .v-icon) {
  opacity: 1;
}

/* Lignes plus hautes et état actif plus marqué. */
.main-sidebar__sections :deep(.v-list-item) {
  min-height: 44px;
  margin-bottom: 2px;
}

.main-sidebar__sections :deep(.v-list-item--active) {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.main-sidebar__sections :deep(.v-list-item--active .v-list-item-title) {
  font-weight: 700;
}

.main-sidebar__sections :deep(.v-list-item--active .v-list-item__overlay) {
  opacity: 0;
}

/* Titre de rubrique : noir, centré au milieu d'un trait horizontal. */
.main-sidebar__title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px 16px 6px;
  font-size: var(--pm-text-2xs) !important;
  font-weight: 800;
  letter-spacing: 0.1em;
  line-height: 1.4 !important;
  text-align: center;
  text-transform: uppercase;
  color: rgb(var(--v-theme-on-surface));
}

.main-sidebar__title::before,
.main-sidebar__title::after {
  content: '';
  flex: 1;
  height: 1px;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

.main-sidebar__rail-sep {
  margin: 8px 16px;
  border: none;
  border-top: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

/* Réduite : libellés masqués (ils prenaient de la hauteur en passant sur 2 lignes) et toutes les
   icônes au même pas. */
.v-navigation-drawer--rail .main-sidebar__sections :deep(.v-list-item) {
  height: 40px;
  min-height: 40px !important;
  margin-bottom: 2px;
}

.v-navigation-drawer--rail .main-sidebar__sections :deep(.v-list-item-title),
.v-navigation-drawer--rail .main-sidebar__sections :deep(.v-list-item__append) {
  display: none;
}

.v-navigation-drawer--rail .main-sidebar__rail-sep {
  margin: 6px 16px;
}

.main-sidebar__sections :deep(.v-list-item-title) {
  font-size: var(--pm-text-sm);
  font-weight: 600;
}

.main-sidebar__new {
  padding: 1px 6px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmViolet));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  letter-spacing: 0.04em;
}

/* En bas : collé */
.main-sidebar__bottom {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 14px 12px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

/* Réglages, aide, thème, admin : sous le profil, séparés par un trait. */
.main-sidebar__tools {
  display: flex;
  align-items: center;
  justify-content: space-around;
  margin: 10px -12px 0;
  padding: 10px 12px 0;
  border-top: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

.main-sidebar__tool--active {
  background: rgb(var(--v-theme-primary)) !important;
  color: rgb(var(--v-theme-pmWhite)) !important;
}

</style>
