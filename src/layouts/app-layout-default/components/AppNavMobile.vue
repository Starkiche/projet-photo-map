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

    <v-btn value="explorer" :to="{ name: RouteName.EXPLORE }">
      <v-icon :icon="mdiCompassOutline" />
      <BaseTypography text="Explorer" :variant="ITypographyVariant.body2" />
    </v-btn>

    <v-btn value="reglages" @click="accountSheet = true">
      <v-icon :icon="mdiCog" />
      <BaseTypography text="Réglages" :variant="ITypographyVariant.body2" />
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

  <v-bottom-sheet v-model="accountSheet" max-width="500">
    <v-card>
      <v-card-title class="pa-4 pb-2">Réglages</v-card-title>

      <v-list>
        <v-list-item>
          <div class="d-flex align-center justify-space-between">
            <BaseTypography text="Thème" :variant="ITypographyVariant.body1" />
            <DarkModeToggle />
          </div>
        </v-list-item>

        <v-divider />

        <v-list-item
          v-if="isAuthenticated"
          :to="{ name: RouteName.USER_PROFILE, params: profileParams }"
          :prepend-icon="mdiAccount"
          title="Mon profil"
          @click="accountSheet = false"
        />
        <v-list-item
          v-if="isAuthenticated"
          :prepend-icon="mdiBellOutline"
          title="Notifications"
          @click="accountSheet = false; notificationsSheet = true"
        >
          <template v-if="notificationsStore.unreadCount > 0" #append>
            <v-badge
              :content="notificationsStore.unreadCount > 99 ? '99+' : String(notificationsStore.unreadCount)"
              color="error"
              inline
            />
          </template>
        </v-list-item>
        <v-list-item
          v-if="isAdmin"
          :to="{ name: RouteName.ADMIN }"
          :prepend-icon="mdiChartBar"
          title="Administration"
          @click="accountSheet = false"
        />
        <v-list-item
          v-if="isAuthenticated"
          @click="onLogout()"
          :prepend-icon="mdiLogout"
          title="Se déconnecter"
          class="text-error"
        />
        <template v-else>
          <v-list-item @click="openAuthModal()" :prepend-icon="mdiLogin" title="Connexion" />
          <v-list-item @click="goToRegister()" :prepend-icon="mdiAccountPlusOutline" title="S'inscrire" />
        </template>

        <v-divider />

        <v-list-item href="mailto:photomapdev@proton.me" :prepend-icon="mdiEmail" title="Email" />
        <v-list-item href="https://mapstr.com" target="_blank" :prepend-icon="mdiPoundBoxOutline" title="Mapstr" />
        <v-list-item href="https://www.instagram.com/" target="_blank" :prepend-icon="mdiInstagram" title="Instagram" />
      </v-list>

      <div class="pa-4">
        <v-btn block variant="outlined" @click="accountSheet = false">Fermer</v-btn>
      </div>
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
import AuthModal from '@/components/app/AuthModal.vue'
import DarkModeToggle from '@/components/app/DarkModeToggle.vue'
import ModalConfirmLogout from '@/components/app/ModalConfirmLogout.vue'
import NotificationRow from '@/components/app/NotificationRow.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { useNotificationsStore } from '@/stores/notificationsStore'
import {
  mdiAccount,
  mdiAccountCircleOutline,
  mdiAccountPlusOutline,
  mdiBellOutline,
  mdiCamera,
  mdiChartBar,
  mdiCog,
  mdiCompassOutline,
  mdiEarth,
  mdiEmail,
  mdiHomeOutline,
  mdiInstagram,
  mdiLogin,
  mdiLogout,
  mdiPanoramaVariantOutline,
  mdiPoundBoxOutline,
  mdiSilverwareForkKnife
} from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const modalStore = useModalStore()
const notificationsStore = useNotificationsStore()
const { homeRoute } = useHomeRoute()

const isAuthenticated = computed(() => authStore.isAuthenticated)
const isAdmin = computed(() => authStore.isAdmin)
const profileParams = computed(() => (authStore.user ? { username: authStore.user.username } : undefined))
const accountSheet = ref(false)
const photosSheet = ref(false)
const notificationsSheet = ref(false)

// Cf. AppNavDesktop.vue : le polling suit l'état de connexion, pas le cycle de vie du composant.
watch(
  isAuthenticated,
  (authenticated) => (authenticated ? notificationsStore.startPolling() : notificationsStore.stopPolling()),
  { immediate: true }
)

watch(notificationsSheet, (open) => {
  if (open) notificationsStore.fetchList()
})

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

const openAuthModal = () => {
  accountSheet.value = false
  modalStore.open({ component: AuthModal })
}

const goToRegister = () => {
  accountSheet.value = false
  router.push({ name: RouteName.REGISTER })
}

const onLogout = () => {
  accountSheet.value = false
  modalStore.open({
    component: ModalConfirmLogout,
    componentProps: {
      onConfirmed: () => {
        authStore.logout()
        router.push({ name: RouteName.LANDING })
      }
    }
  })
}
</script>

<style scoped lang="scss">
.app-nav-mobile {
  :deep(.v-btn) {
    font-size: 0.7rem;
    min-width: 0;
  }
}
</style>
