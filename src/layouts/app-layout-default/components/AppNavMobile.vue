<template>
  <!-- `size="x-small"` : seule taille "stacked" de Vuetify dont --v-btn-height (56px) correspond
       exactement à la hauteur fixe de v-bottom-navigation — icône + libellé tiennent donc sans
       faire grandir la barre (tous les calculs de mise en page ailleurs supposent 56px en dur). -->
  <v-bottom-navigation v-model="activeNavItem" grow :elevation="8" class="app-nav-mobile" color="green800">
    <v-btn value="home" size="x-small" :to="!isAuthenticated ? homeRoute() : undefined">
      <v-icon :icon="isAuthenticated ? mdiAccountCircleOutline : mdiHomeOutline" size="22" />
      <span class="text-uppercase">Mon profil</span>
      <!-- Pas de navigation directe au clic quand connecté : ouvre un dropdown vers les 4 pages du
           profil (même patron que le dropdown "Explorer" ci-dessous), plutôt qu'une barre de
           sous-onglets séparée au-dessus du bottom nav (réservée au profil de quelqu'un d'autre,
           cf. AppProfileMobileTabs.vue / useShowProfileMobileTabsBar). -->
      <v-menu v-if="isAuthenticated" activator="parent" location="top" transition="scale-transition">
        <v-list density="compact" nav>
          <v-list-item
            v-for="item in profileMenuItems"
            :key="item.value"
            :to="item.to"
            :prepend-icon="item.icon"
            :title="item.label"
          />
        </v-list>
      </v-menu>
    </v-btn>

    <v-btn value="explorer" size="x-small">
      <v-icon :icon="mdiCompassOutline" size="22" />
      <span class="text-uppercase">Explorer</span>
      <!-- Idem : dropdown vers les 5 sous-menus d'Explorer plutôt qu'une barre dédiée
           (AppExploreMobileTabs.vue, retiré) — mêmes destinations que la sidebar desktop
           équivalente (AppExploreSidebar.vue), dupliquées ici pour la même raison qu'elle. -->
      <v-menu activator="parent" location="top" transition="scale-transition">
        <v-list density="compact" nav>
          <v-list-item
            v-for="item in exploreMenuItems"
            :key="item.value"
            :prepend-icon="item.icon"
            :title="item.label"
            @click="goToExploreTab(item.value)"
          />
        </v-list>
      </v-menu>
    </v-btn>

    <v-btn v-if="isAuthenticated" value="trip_plans" size="x-small" :to="{ name: RouteName.TRIP_PLANS }">
      <v-icon :icon="mdiMapMarkerPath" size="22" />
      <span class="text-uppercase">Voyage planner</span>
    </v-btn>

    <v-btn v-if="isAuthenticated" value="notifications" size="x-small" @click="openNotifications()">
      <v-badge :model-value="notificationsBadgeVisible" :content="notificationsBadgeContent" color="error" overlap>
        <v-icon :icon="mdiBellOutline" size="22" />
      </v-badge>
      <span class="text-uppercase">Notifications</span>
    </v-btn>
  </v-bottom-navigation>

  <v-bottom-sheet v-model="notificationsSheet" max-width="500">
    <v-card>
      <div class="d-flex align-center justify-space-between ga-2 pa-4 pb-2" style="flex-wrap: nowrap">
        <BaseTypography text="Notifications" :variant="ITypographyVariant.h3" class="font-weight-bold text-no-wrap" />
        <BaseTypography
          v-if="notificationsStore.unreadCount > 0"
          text="Tout marquer comme lu"
          :variant="ITypographyVariant.caption"
          class="text-primary font-weight-semiBold cursor-pointer text-no-wrap flex-shrink-0"
          @click="notificationsStore.markAllRead()"
        />
      </div>
      <v-divider />

      <div style="max-height: 60vh; overflow-y: auto">
        <div v-if="notificationsStore.isLoadingList" class="d-flex justify-center py-6">
          <v-progress-circular indeterminate color="primary" size="24" />
        </div>
        <div v-else-if="!notificationsStore.notifications.length" class="py-6 text-center">
          <v-icon :icon="mdiBellOutline" size="32" color="grey" class="mb-2" />
          <BaseTypography
            text="Aucune notification pour le moment."
            :variant="ITypographyVariant.body2"
            class="text-medium-emphasis"
          />
        </div>
        <NotificationRow
          v-for="notif in notificationsStore.notifications"
          :key="notif.id"
          :notif="notif"
          @close="notificationsSheet = false"
        />
      </div>
    </v-card>
  </v-bottom-sheet>
</template>

<script setup lang="ts">
import NotificationRow from '@/components/app/NotificationRow.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { useProfileNavItems } from '@/composables/utils/useProfileNavItems'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import {
  mdiAccountCircleOutline,
  mdiAccountSearchOutline,
  mdiBellOutline,
  mdiCompassOutline,
  mdiEarth,
  mdiHomeOutline,
  mdiMapMarkerMultipleOutline,
  mdiMapMarkerPath,
  mdiNewspaperVariantOutline,
  mdiTagOutline
} from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const authStore = useAuthStore()
const notificationsStore = useNotificationsStore()
const { homeRoute } = useHomeRoute()

const isAuthenticated = computed(() => authStore.isAuthenticated)
const notificationsSheet = ref(false)

// Dropdown "Mon profil" (bouton du bottom nav ci-dessus) : mêmes 4 destinations que
// AppProfileSidebar.vue/AppProfileMobileTabs.vue, avec des libellés complets plutôt que les
// libellés courts en majuscules de ces barres d'onglets (ex. "ALBUMS"), peu adaptés à un menu.
const currentUsername = computed(() => authStore.currentUsername ?? '')
const profileNavItems = useProfileNavItems(currentUsername)
const PROFILE_MENU_LABELS: Record<string, string> = {
  profil: 'Mon profil',
  albums: 'Mes albums',
  adresses: 'Mes adresses',
  globe: 'Mon globe'
}
const profileMenuItems = computed(() =>
  profileNavItems.value.map((item) => ({ ...item, label: PROFILE_MENU_LABELS[item.value] ?? item.label }))
)

// Dropdown "Explorer" (bouton du bottom nav ci-dessus) : mêmes 5 destinations que
// AppExploreSidebar.vue (sidebar desktop équivalente) — dupliqué plutôt que partagé, même choix
// déjà fait entre elle et ExplorePage.vue.
const exploreMenuItems = [
  { value: 'feed', label: "Fil d'actualité", icon: mdiNewspaperVariantOutline },
  { value: 'theme', label: 'Rechercher par thème', icon: mdiTagOutline },
  { value: 'addressLists', label: 'Adresses de la communauté', icon: mdiMapMarkerMultipleOutline },
  { value: 'communityGlobe', label: 'Globe de la communauté', icon: mdiEarth },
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
    if (name === RouteName.LANDING) return 'home'
    return undefined
  },
  set() {}
})
</script>

<style scoped lang="scss">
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
</style>
