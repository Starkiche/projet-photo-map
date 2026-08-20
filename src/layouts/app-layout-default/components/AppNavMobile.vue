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
        <v-list-item v-else @click="openAuthModal()" :prepend-icon="mdiLogin" title="Connexion" />

        <v-divider />

        <v-list-item href="mailto:photoMap@gmail.com" :prepend-icon="mdiEmail" title="Email" />
        <v-list-item href="https://mapstr.com" target="_blank" :prepend-icon="mdiPoundBoxOutline" title="Mapstr" />
        <v-list-item href="https://www.instagram.com/" target="_blank" :prepend-icon="mdiInstagram" title="Instagram" />
      </v-list>

      <div class="pa-4">
        <v-btn block variant="outlined" @click="accountSheet = false">Fermer</v-btn>
      </div>
    </v-card>
  </v-bottom-sheet>
</template>

<script setup lang="ts">
import AuthModal from '@/components/app/AuthModal.vue'
import DarkModeToggle from '@/components/app/DarkModeToggle.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import {
  mdiAccount,
  mdiAccountCircleOutline,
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
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const modalStore = useModalStore()
const { homeRoute } = useHomeRoute()

const isAuthenticated = computed(() => authStore.isAuthenticated)
const isAdmin = computed(() => authStore.isAdmin)
const profileParams = computed(() => (authStore.user ? { username: authStore.user.username } : undefined))
const accountSheet = ref(false)
const photosSheet = ref(false)

const activeNavItem = computed({
  get() {
    const name = route.name as string
    if ([RouteName.MAIN_PICTURES, RouteName.VOYAGES, RouteName.ALL_PICTURES].includes(name)) return 'photos'
    if (name === RouteName.ADRESSES) return 'adresses'
    if (name === RouteName.EXPLORE) return 'explorer'
    if (name === RouteName.USER_PROFILE || name === RouteName.LANDING) return 'home'
    return undefined
  },
  set() {}
})

const openAuthModal = () => {
  accountSheet.value = false
  modalStore.open({ component: AuthModal })
}

const onLogout = () => {
  accountSheet.value = false
  authStore.logout()
  router.push({ name: RouteName.LANDING })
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
