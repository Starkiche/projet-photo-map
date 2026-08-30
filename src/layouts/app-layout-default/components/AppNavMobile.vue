<template>
  <v-bottom-navigation v-model="activeNavItem" grow :elevation="8" class="app-nav-mobile" color="green800">
    <v-btn value="home" :to="homeRoute()">
      <v-icon :icon="isAuthenticated ? mdiAccountCircleOutline : mdiHomeOutline" />
      <BaseTypography :text="isAuthenticated ? 'Profil' : 'Accueil'" :variant="ITypographyVariant.body2" />
    </v-btn>

    <v-btn v-if="isAuthenticated" value="photos" @click="photosSheet = true">
      <v-icon :icon="mdiCamera" />
      <BaseTypography text="Photos" :variant="ITypographyVariant.body2" />
    </v-btn>

    <v-btn v-if="isAuthenticated" value="adresses" :to="{ name: RouteName.ADRESSES, params: profileParams }">
      <v-icon :icon="mdiSilverwareForkKnife" />
      <BaseTypography text="Adresses" :variant="ITypographyVariant.body2" />
    </v-btn>

    <v-btn value="explorer" @click="explorerSheet = true">
      <v-icon :icon="mdiCompassOutline" />
      <BaseTypography text="Explorer" :variant="ITypographyVariant.body2" />
    </v-btn>

    <v-btn v-if="isAuthenticated" value="notifications" @click="openNotifications()">
      <v-badge :model-value="notificationsBadgeVisible" :content="notificationsBadgeContent" color="error" overlap>
        <v-icon :icon="mdiBellOutline" />
      </v-badge>
      <BaseTypography text="Notifications" :variant="ITypographyVariant.body2" />
    </v-btn>
  </v-bottom-navigation>

  <v-bottom-sheet v-model="photosSheet" max-width="500">
    <v-card>
      <v-list>
        <v-list-item
          :prepend-icon="mdiCamera"
          title="Mes photos"
          :to="{ name: RouteName.MAIN_PICTURES, params: profileParams }"
          @click="photosSheet = false"
        />
        <v-list-item
          :prepend-icon="mdiPanoramaVariantOutline"
          title="Albums"
          :to="{ name: RouteName.VOYAGES, params: profileParams }"
          @click="photosSheet = false"
        />
        <v-list-item
          :prepend-icon="mdiEarth"
          title="Globe"
          :to="{ name: RouteName.ALL_PICTURES, params: profileParams }"
          @click="photosSheet = false"
        />
      </v-list>
    </v-card>
  </v-bottom-sheet>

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

      <div class="pa-4">
        <v-btn block variant="outlined" @click="notificationsSheet = false">Fermer</v-btn>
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
  mdiCamera,
  mdiCompassOutline,
  mdiEarth,
  mdiHomeOutline,
  mdiMapMarkerMultipleOutline,
  mdiNewspaperVariantOutline,
  mdiPanoramaVariantOutline,
  mdiSilverwareForkKnife,
  mdiTagOutline
} from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const authStore = useAuthStore()
const notificationsStore = useNotificationsStore()
const { homeRoute } = useHomeRoute()

const isAuthenticated = computed(() => authStore.isAuthenticated)
const profileParams = computed(() => (authStore.user ? { username: authStore.user.username } : undefined))
const photosSheet = ref(false)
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

// Ces onglets ciblent les pages de l'utilisateur connecté (mes photos, mes albums, mon profil...) :
// on ne les affiche comme actifs que si on consulte bien ce contenu-là, pas celui de quelqu'un
// d'autre atteint via la même route (ex: la page "photos" de quelqu'un d'autre).
const isOwnScopedPage = computed(() => !route.params.username || route.params.username === authStore.currentUsername)

const activeNavItem = computed({
  get() {
    const name = route.name as string
    if ([RouteName.MAIN_PICTURES, RouteName.VOYAGES, RouteName.ALL_PICTURES].includes(name) && isOwnScopedPage.value)
      return 'photos'
    if (name === RouteName.ADRESSES && isOwnScopedPage.value) return 'adresses'
    if (name === RouteName.EXPLORE) return 'explorer'
    if ((name === RouteName.USER_PROFILE && isOwnScopedPage.value) || name === RouteName.LANDING) return 'home'
    return undefined
  },
  set() {}
})
</script>

<style scoped lang="scss">
.app-nav-mobile {
  :deep(.v-btn) {
    font-size: 0.7rem;
    min-width: 0;
  }
}
</style>
