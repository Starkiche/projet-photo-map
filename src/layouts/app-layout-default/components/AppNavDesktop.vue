<template>
  <nav>
    <v-app-bar :elevation="0" class="px-lg-10 px-md-2">
      <template v-slot:prepend>
        <v-app-bar-nav-icon class="px-13 pt-2" id="nav_home">
          <RouterLink :to="homeRoute()">
            <img src="@/assets/images/logophotomapcolored.png" id="nav_home_logo" height="60px" alt="photo-map-logo" />
          </RouterLink>
        </v-app-bar-nav-icon>

        <div class="mx-4">
          <BaseMenuLink
            :prepend-icon="isAuthenticated ? mdiAccountCircleOutline : mdiHomeOutline"
            :buttonText="isAuthenticated ? 'Profil' : 'Accueil'"
            class="mx-3"
            @click="goToHomePage()"
          />
          <template v-if="isAuthenticated">
            <BaseMenuLink
              :items="photoItems"
              :append-icon="mdiChevronDown"
              :prepend-icon="mdiCamera"
              buttonText="Photos"
              class="mx-3"
            />
            <BaseMenuLink
              :prepend-icon="mdiSilverwareForkKnife"
              buttonText="Adresses"
              class="mx-3"
              @click="goToAdressesPage()"
            />
          </template>
          <BaseMenuLink
            :prepend-icon="mdiCompassOutline"
            buttonText="Explorer"
            class="mx-3"
            @click="goToExplorePage()"
          />
        </div>
      </template>

      <template v-slot:append>
        <template v-if="lgAndUp">
          <div class="px-5">
            <DarkModeToggle />
          </div>
          <BaseMenuLink
            class="mx-3"
            :items="isAuthenticated ? accountLogged : accountUnLogged"
            :icon="mdiAccount"
            :append-icon="mdiChevronDown"
          />
        </template>
        <v-btn v-else :prepend-icon="mdiCog" variant="text" @click="infoSheet = true">
          Réglages
        </v-btn>
      </template>
    </v-app-bar>
  </nav>

  <v-bottom-sheet v-model="infoSheet" max-width="500">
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

        <v-list-item v-if="isAdmin" @click="goToAdminPage()" :prepend-icon="mdiChartBar" title="Administration" />
        <v-list-item
          v-if="isAuthenticated"
          @click="onLogout()"
          :prepend-icon="mdiLogout"
          title="Se déconnecter"
          class="text-error"
        />
        <v-list-item v-else @click="openAuthModal()" :prepend-icon="mdiLogin" title="Connexion" />
      </v-list>

      <div class="pa-4">
        <v-btn block variant="outlined" @click="infoSheet = false">Fermer</v-btn>
      </div>
    </v-card>
  </v-bottom-sheet>
</template>

<script setup lang="ts">
import AuthModal from '@/components/app/AuthModal.vue'
import DarkModeToggle from '@/components/app/DarkModeToggle.vue'
import BaseMenuLink from '@/components/ui-kit/containment/base-menu-link/BaseMenuLink.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import {
  mdiAccount,
  mdiAccountCircleOutline,
  mdiCamera,
  mdiChartBar,
  mdiChevronDown,
  mdiCog,
  mdiCompassOutline,
  mdiEarth,
  mdiHomeOutline,
  mdiLogin,
  mdiLogout,
  mdiPanoramaVariantOutline,
  mdiSilverwareForkKnife
} from '@mdi/js'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useDisplay } from 'vuetify'

const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)
const isAdmin = computed(() => authStore.isAdmin)
const { homeRoute } = useHomeRoute()
const modalStore = useModalStore()
const { lgAndUp } = useDisplay()
const infoSheet = ref(false)

const openAuthModal = () => {
  infoSheet.value = false
  modalStore.open({ component: AuthModal })
}

const onLogout = () => {
  infoSheet.value = false
  authStore.logout()
  router.push({ name: RouteName.LANDING })
}

const goToHomePage = async () => {
  router.push(homeRoute())
}

const goToAdressesPage = async () => {
  if (!authStore.user) return
  router.push({ name: RouteName.ADRESSES, params: { username: authStore.user.username } })
}

const goToExplorePage = async () => {
  router.push({ name: RouteName.EXPLORE })
}

const goToAdminPage = async () => {
  router.push({ name: RouteName.ADMIN })
}

const accountLogged = computed(() => [
  {
    id: 'profil_btn',
    title: 'Mon profil',
    icon: mdiAccount,
    name: RouteName.USER_PROFILE,
    params: authStore.user ? { username: authStore.user.username } : undefined
  },
  ...(isAdmin.value
    ? [
        {
          id: 'admin_btn',
          title: 'Administration',
          icon: mdiChartBar,
          name: RouteName.ADMIN
        }
      ]
    : []),
  {
    id: 'disconnect_btn',
    title: 'Se déconnecter',
    icon: mdiLogout,
    onClick: () => onLogout()
  }
])

const accountUnLogged = ref([
  {
    id: 'connect_btn',
    title: 'Connexion',
    icon: mdiLogin,
    onClick: () => openAuthModal()
  }
])

const photoItems = computed(() => {
  const params = authStore.user ? { username: authStore.user.username } : undefined
  return [
    {
      id: 'nav_main',
      title: 'MES PHOTOS',
      name: RouteName.MAIN_PICTURES,
      params,
      icon: mdiCamera
    },
    {
      id: 'nav_voyages',
      title: 'ALBUMS',
      name: RouteName.VOYAGES,
      params,
      icon: mdiPanoramaVariantOutline
    },
    {
      id: 'nav_envelope_request_list',
      title: 'GLOBE',
      name: RouteName.ALL_PICTURES,
      params,
      icon: mdiEarth
    }
  ]
})
</script>
