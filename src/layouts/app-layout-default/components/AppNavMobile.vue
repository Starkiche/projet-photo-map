<template>
  <!-- `size="x-small"` : seule taille "stacked" de Vuetify dont --v-btn-height (56px) correspond
       exactement à la hauteur fixe de v-bottom-navigation — icône + libellé tiennent donc sans
       faire grandir la barre (tous les calculs de mise en page ailleurs supposent 56px en dur). -->
  <v-bottom-navigation v-model="activeNavItem" grow :elevation="8" class="app-nav-mobile" color="green800">
    <!-- Pas de navigation directe au clic quand connecté : ouvre un panneau vers les 4 pages du
         profil (NavMenuSheet, même patron que "Explorer" ci-dessous), plutôt qu'une barre de
         sous-onglets séparée au-dessus du bottom nav (réservée au profil de quelqu'un d'autre,
         cf. AppProfileMobileTabs.vue / useShowProfileMobileTabsBar). -->
    <v-btn
      value="home"
      size="x-small"
      :to="!isAuthenticated ? homeRoute() : undefined"
      @click="isAuthenticated && (profileSheet = true)"
    >
      <v-icon :icon="isAuthenticated ? mdiAccountCircleOutline : mdiHomeOutline" size="22" />
      <span class="text-uppercase">Profil</span>
    </v-btn>

    <!-- Idem : panneau vers les 5 sous-menus d'Explorer plutôt qu'une barre dédiée
         (AppExploreMobileTabs.vue, retiré) — mêmes destinations que la sidebar desktop
         équivalente (AppExploreSidebar.vue), dupliquées ici pour la même raison qu'elle. -->
    <v-btn value="explorer" size="x-small" @click="exploreSheet = true">
      <v-icon :icon="mdiCompassOutline" size="22" />
      <span class="text-uppercase">Explorer</span>
    </v-btn>

    <!-- Défi quotidien : pastille "NEW" violette tant que le défi du jour n'a pas été commencé. -->
    <v-btn v-if="isAuthenticated" value="challenges" size="x-small" :to="{ name: RouteName.CHALLENGES }">
      <span class="nav-challenge-icon">
        <v-icon :icon="mdiMapMarkerQuestionOutline" size="22" />
        <span v-if="showNewBadge" class="nav-new-chip">NEW</span>
      </span>
      <span class="text-uppercase">Défi</span>
    </v-btn>
    <v-btn v-if="isAuthenticated" value="trip_plans" size="x-small" :to="{ name: RouteName.TRIP_PLANS }">
      <v-icon :icon="mdiMapMarkerPath" size="22" />
      <span class="text-uppercase">Planifier</span>
    </v-btn>


    <!-- Icône seule, sans libellé (demande explicite) : aria-label pour les lecteurs d'écran. -->
    <v-btn v-if="isAuthenticated" value="notifications" size="x-small" aria-label="Notifications" @click="openNotifications()">
      <v-badge :model-value="notificationsBadgeVisible" :content="notificationsBadgeContent" color="error" overlap>
        <v-icon :icon="mdiBellOutline" size="22" />
      </v-badge>
    </v-btn>
  </v-bottom-navigation>

  <!-- 4 tuiles 2×2 identiques à celles du panneau Explorer, puis Statistiques / Aide en tuiles
       compactes (même largeur, moins hautes). -->
  <NavMenuSheet
    v-model="profileSheet"
    title="Mon profil"
    :items="profileMenuItems"
    :columns="2"
    tile-layout="horizontal"
    @select="onProfileSelect"
  />
  <!-- Fil d'actualité en tuile large (entrée principale), les 4 autres en grille 2×2 : 5 tuiles sur
       3 colonnes laissaient une ligne incomplète, jugée désordonnée. -->
  <NavMenuSheet v-model="exploreSheet" title="Explorer" :items="exploreMenuItems" :columns="2" tile-layout="horizontal" @select="(item) => goToExploreTab(item.value)" />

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
          <div class="text-body-1 font-weight-bold">Vous êtes à jour</div>
          <div class="text-body-2 text-medium-emphasis">
            Vos nouvelles notifications apparaîtront ici.
          </div>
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
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { useProfileNavItems } from '@/composables/utils/useProfileNavItems'
import NavMenuSheet, { type INavMenuSheetItem } from './NavMenuSheet.vue'
import useToast from '@/composables/utils/useToast'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import {
  mdiAccountCircleOutline,
  mdiAccountSearchOutline,
  mdiBellCheckOutline,
  mdiBellOutline,
  mdiCheckAll,
  mdiClose,
  mdiCompassOutline,
  mdiDeleteOutline,
  mdiEarth,
  mdiHelpCircleOutline,
  mdiHomeOutline,
  mdiMapMarkerMultipleOutline,
  mdiMapMarkerPath,
  mdiNewspaperVariantOutline,
  mdiTagOutline,
  mdiMapMarkerQuestionOutline
} from '@mdi/js'
import { useChallengeNewBadge } from '@/composables/challenge/useChallengeNewBadge'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const authStore = useAuthStore()
const notificationsStore = useNotificationsStore()
const { homeRoute } = useHomeRoute()

const isAuthenticated = computed(() => authStore.isAuthenticated)
const { showNewBadge } = useChallengeNewBadge()
const notificationsSheet = ref(false)

// Dropdown "Profil" (bouton du bottom nav ci-dessus) : mêmes 5 destinations que
// AppProfileSidebar.vue/AppProfileMobileTabs.vue, avec des libellés complets plutôt que les
// libellés courts en majuscules de ces barres d'onglets (ex. "ALBUMS"), peu adaptés à un menu.
const currentUsername = computed(() => authStore.currentUsername ?? '')
const profileNavItems = useProfileNavItems(currentUsername)
const PROFILE_MENU_LABELS: Record<string, string> = {
  profil: 'Mon profil',
  albums: 'Ma bibliothèque',
  adresses: 'Mes adresses',
  globe: 'Mon globe',
  stats: 'Mes statistiques'
}
// `active` : tuile mise en avant dans NavMenuSheet (page affichée, sur son propre profil seulement).
// Statistiques et Aide (entrée en plus, hors menu du profil) en tuiles compactes, en dernier.
const COMPACT_PROFILE_ITEMS = ['stats', 'aide']
const profileMenuItems = computed<INavMenuSheetItem[]>(() => [
  ...profileNavItems.value.map((item) => ({
    ...item,
    label: PROFILE_MENU_LABELS[item.value] ?? item.label,
    active: route.name === item.to.name && isOwnScopedPage.value,
    compact: COMPACT_PROFILE_ITEMS.includes(item.value)
  })),
  {
    value: 'aide',
    label: 'Aide',
    icon: mdiHelpCircleOutline,
    active: route.name === RouteName.HELP || route.name === RouteName.HELP_TOPIC,
    compact: true
  }
])
const profileSheet = ref(false)
const exploreSheet = ref(false)

const onProfileSelect = (item: INavMenuSheetItem) => {
  if (item.value === 'aide') {
    router.push({ name: RouteName.HELP })
    return
  }
  const target = profileNavItems.value.find((i) => i.value === item.value)
  if (target) router.push(target.to)
}

// Dropdown "Explorer" (bouton du bottom nav ci-dessus) : mêmes 5 destinations que
// AppExploreSidebar.vue (sidebar desktop équivalente) — dupliqué plutôt que partagé, même choix
// déjà fait entre elle et ExplorePage.vue.
const exploreMenuItems = [
  {
    value: 'feed',
    label: "Fil d'actualité",
    icon: mdiNewspaperVariantOutline,
    wide: true,
    description: 'Les derniers albums et photos de la communauté'
  },
  // Même coupure que la tuile voisine : « Photos de la » / « communauté ».
  { value: 'communityGlobe', label: 'Photos de la communauté', icon: mdiEarth },
  // Espaces insécables : « Adresses de la » reste sur la 1re ligne, « communauté » passe sur la 2e.
  { value: 'addressLists', label: 'Adresses de la communauté', icon: mdiMapMarkerMultipleOutline },
  { value: 'theme', label: 'Rechercher par thème', icon: mdiTagOutline },
  { value: 'users', label: 'Utilisateurs', icon: mdiAccountSearchOutline }
]

const goToExploreTab = (tab: string) => {
  router.push({ name: RouteName.EXPLORE, query: { tab } })
}

const notificationsBadgeVisible = computed(() => notificationsStore.unreadCount > 0 && !notificationsStore.badgeSeen)
const notificationsBadgeContent = computed(() => (notificationsStore.unreadCount > 99 ? '99+' : String(notificationsStore.unreadCount)))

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
// une, globe, adresses, stats) : le bouton "Profil" ne doit rester actif que si c'est bien ce
// profil-là qui est consulté, pas celui de quelqu'un d'autre atteint via la même route (ex: la
// page "adresses" de quelqu'un d'autre).
const isOwnScopedPage = computed(() => !route.params.username || route.params.username === authStore.currentUsername)

const activeNavItem = computed({
  get() {
    const name = route.name as string
    if (
      [RouteName.USER_PROFILE, RouteName.ALL_PICTURES, RouteName.ADRESSES, RouteName.PROFILE_STATS].includes(name) &&
      isOwnScopedPage.value
    )
      return 'home'
    if (name === RouteName.EXPLORE) return 'explorer'
    if (name === RouteName.TRIP_PLANS || name === RouteName.TRIP_PLAN_DETAIL) return 'trip_plans'
    if (name === RouteName.CHALLENGES || name === RouteName.CHALLENGE_GAME) return 'challenges'
    if (name === RouteName.LANDING) return 'home'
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
  border-radius: 999px;
  font-size: 0.55rem;
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: 0.04em;
  color: #fff;
  background: #7c3aed;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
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
  border-radius: 20px 20px 0 0 !important;
  overflow: hidden;
}

.notif-sheet__header {
  position: relative;
  padding: 10px 16px 14px;
  text-align: center;
  color: #fff;
  background: linear-gradient(135deg, rgb(var(--v-theme-primary)) 0%, rgba(var(--v-theme-primary), 0.82) 100%);
}

.notif-sheet__handle {
  width: 40px;
  height: 4px;
  margin: 0 auto 10px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.5);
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
  color: #fff;
  background: rgba(255, 255, 255, 0.15);
}

.notif-sheet__title {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
}

.notif-sheet__subtitle {
  font-size: 0.8125rem;
  opacity: 0.8;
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
  border-radius: 999px;
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 600;
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.18);
  transition: background 0.15s ease, opacity 0.15s ease;
}

.notif-sheet__action:active:not(:disabled) {
  background: rgba(255, 255, 255, 0.3);
}

.notif-sheet__action:disabled {
  opacity: 0.45;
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
  background: rgba(var(--v-theme-primary), 0.1);
}
</style>
