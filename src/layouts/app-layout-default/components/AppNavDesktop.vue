<template>
  <nav>
    <v-app-bar :elevation="0" class="px-lg-10 px-md-2">
      <template v-slot:prepend>
        <v-app-bar-nav-icon class="px-13 pt-2" id="nav_home">
          <RouterLink :to="{ name: RouteName.HOME }">
            <img src="@/assets/images/logophotomapcolored.png" id="nav_home_logo" height="60px" alt="photo-map-logo" />
          </RouterLink>
        </v-app-bar-nav-icon>

        <div class="mx-4">
          <BaseMenuLink :prepend-icon="mdiHomeOutline" buttonText="Accueil" class="mx-3" @click="goToHomePage()" />
          <BaseMenuLink :items="photoItems" :append-icon="mdiChevronDown" buttonText="Photos" class="mx-3" />
          <BaseMenuLink
            :prepend-icon="mdiSilverwareForkKnife"
            buttonText="Adresses"
            class="mx-3"
            @click="goToAdressesPage()"
          />
          <BaseMenuLink
            :prepend-icon="mdiMapSearch"
            buttonText="Destinations"
            class="mx-3"
            @click="goToDestinationsPage()"
          />
        </div>
        <div class="px-5">
          <DarkModeToggle />
        </div>
      </template>

      <template v-slot:append>
        <BaseMenuLink
          class="mx-3"
          :items="isAuthenticated ? accountLogged : accountUnLogged"
          :icon="mdiAccount"
          :append-icon="mdiChevronDown"
        />
        <BaseBtnIcon :icon="mdiEmail" href="mailto:photoMap@gmail.com" class="mx-2" />
        <BaseBtnIcon :icon="mdiPoundBoxOutline" href="https://mapstr.com" target="_blank" class="mx-2" />
        <BaseBtnIcon :icon="mdiInstagram" href="https://www.instagram.com/" target="_blank" class="mx-2" />
      </template>
    </v-app-bar>
  </nav>
</template>

<script setup lang="ts">
import AuthModal from '@/components/app/AuthModal.vue'
import DarkModeToggle from '@/components/app/DarkModeToggle.vue'
import BaseMenuLink from '@/components/ui-kit/containment/base-menu-link/BaseMenuLink.vue'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import {
  mdiAccount,
  mdiCamera,
  mdiChevronDown,
  mdiEarth,
  mdiEmail,
  mdiHomeOutline,
  mdiInstagram,
  mdiLogin,
  mdiLogout,
  mdiMapSearch,
  mdiPanoramaVariantOutline,
  mdiPoundBoxOutline,
  mdiSilverwareForkKnife
} from '@mdi/js'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)
const modalStore = useModalStore()

const openAuthModal = () => {
  modalStore.open({
    component: AuthModal
  })
}

const onLogout = () => {
  authStore.logout()
}

const goToHomePage = async () => {
  router.push({ name: RouteName.HOME })
}

const goToAdressesPage = async () => {
  router.push({ name: RouteName.ADRESSES })
}

const goToDestinationsPage = async () => {
  router.push({ name: RouteName.DESTINATIONS })
}

const accountLogged = ref([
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

const photoItems = ref([
  {
    id: 'nav_main',
    title: 'A LA UNE',
    name: RouteName.MAIN_PICTURES,
    icon: mdiCamera
  },
  {
    id: 'nav_voyages',
    title: 'VOYAGES',
    name: RouteName.VOYAGES,
    icon: mdiPanoramaVariantOutline
  },
  {
    id: 'nav_envelope_request_list',
    title: 'ALL PICS',
    name: RouteName.ALL_PICTURES,
    icon: mdiEarth
  }
])
</script>
