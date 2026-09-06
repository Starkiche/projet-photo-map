<template>
  <v-bottom-navigation v-model="activeNavItem" grow :elevation="8" class="app-nav-mobile" color="green800">
    <v-btn value="home" :to="homeRoute()">
      <v-icon :icon="isAuthenticated ? mdiAccountCircleOutline : mdiHomeOutline" size="24" />
    </v-btn>

    <v-btn value="explorer" @click="explorerSheet = true">
      <v-icon :icon="mdiCompassOutline" size="24" />
    </v-btn>

    <v-btn v-if="isAuthenticated" value="notifications" @click="openNotifications()">
      <v-badge :model-value="notificationsBadgeVisible" :content="notificationsBadgeContent" color="error" overlap>
        <v-icon :icon="mdiBellOutline" size="24" />
      </v-badge>
    </v-btn>
  </v-bottom-navigation>

  <!-- Sous-menus d'Explorer directement dans la sheet (plutôt qu'une barre d'onglets en haut de la
       page, retirée d'ExplorePage.vue) : cohérent avec le motif photosSheet ci-dessus, et évite le
       défilement horizontal qu'imposaient 5 onglets sur un écran de téléphone. -->
  <v-bottom-sheet v-model="explorerSheet" max-width="500">
    <v-card>
      <v-list>
        <v-list-item
          :prepend-icon="mdiNewspaperVariantOutline"
          title="Fil d'actualité"
          :to="{ name: RouteName.EXPLORE, query: { tab: 'feed' } }"
          :active="isExploreTabActive('feed')"
          @click="explorerSheet = false"
        />
        <v-list-item
          :prepend-icon="mdiTagOutline"
          title="Rechercher par thème"
          :to="{ name: RouteName.EXPLORE, query: { tab: 'theme' } }"
          :active="isExploreTabActive('theme')"
          @click="explorerSheet = false"
        />
        <v-list-item
          :prepend-icon="mdiMapMarkerMultipleOutline"
          title="Adresses de la communauté"
          :to="{ name: RouteName.EXPLORE, query: { tab: 'addressLists' } }"
          :active="isExploreTabActive('addressLists')"
          @click="explorerSheet = false"
        />
        <v-list-item
          :prepend-icon="mdiEarth"
          title="Globe de la communauté"
          :to="{ name: RouteName.EXPLORE, query: { tab: 'communityGlobe' } }"
          :active="isExploreTabActive('communityGlobe')"
          @click="explorerSheet = false"
        />
        <v-list-item
          :prepend-icon="mdiAccountSearchOutline"
          title="Utilisateurs"
          :to="{ name: RouteName.EXPLORE, query: { tab: 'users' } }"
          :active="isExploreTabActive('users')"
          @click="explorerSheet = false"
        />
      </v-list>
    </v-card>
  </v-bottom-sheet>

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
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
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
const explorerSheet = ref(false)
const notificationsSheet = ref(false)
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

// Les 5 items pointent tous vers le même nom de route (EXPLORE), seul le query `tab` change : la
// détection "active" automatique de v-list-item (basée sur le matching de route, pas la query)
// les considère donc tous actifs en même temps. `:active` explicite ci-dessus contourne ce
// comportement — cf. VListItem.js, un booléen passé en prop prime sur le calcul via le router.
type ExploreTab = 'feed' | 'theme' | 'addressLists' | 'communityGlobe' | 'users'
const isExploreTabActive = (tab: ExploreTab): boolean =>
  route.name === RouteName.EXPLORE && ((route.query.tab as ExploreTab) || 'feed') === tab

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
}
</style>
