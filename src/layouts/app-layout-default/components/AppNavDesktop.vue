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
          <BaseMenuLink
            :prepend-icon="mdiMapSearch"
            buttonText="Destinations"
            class="mx-3"
            @click="goToDestinationsPage()"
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
          <BaseBtnIcon :icon="mdiEmail" href="mailto:photoMap@gmail.com" class="mx-2" />
          <BaseBtnIcon :icon="mdiPoundBoxOutline" href="https://mapstr.com" target="_blank" class="mx-2" />
          <BaseBtnIcon :icon="mdiInstagram" href="https://www.instagram.com/" target="_blank" class="mx-2" />
        </template>
        <v-btn v-else :prepend-icon="mdiInformationOutline" variant="text" @click="infoSheet = true">
          Informations
        </v-btn>
      </template>
    </v-app-bar>
  </nav>

  <v-bottom-sheet v-model="infoSheet" max-width="500">
    <v-card>
      <v-card-title class="pa-4 pb-2">Informations</v-card-title>

      <v-list>
        <v-list-item>
          <div class="d-flex align-center justify-space-between">
            <BaseTypography text="Thème" :variant="ITypographyVariant.body1" />
            <DarkModeToggle />
          </div>
        </v-list-item>

        <v-divider />

        <v-list-item v-if="isAuthenticated" @click="goToProfilePage()" :prepend-icon="mdiChartBar" title="Mon profil" />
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
        <v-btn block variant="outlined" @click="infoSheet = false">Fermer</v-btn>
      </div>
    </v-card>
  </v-bottom-sheet>
</template>

<script setup lang="ts">
import AuthModal from '@/components/app/AuthModal.vue'
import DarkModeToggle from '@/components/app/DarkModeToggle.vue'
import BaseMenuLink from '@/components/ui-kit/containment/base-menu-link/BaseMenuLink.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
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
  mdiInformationOutline,
  mdiInstagram,
  mdiLogin,
  mdiLogout,
  mdiMapSearch,
  mdiPanoramaVariantOutline,
  mdiPoundBoxOutline,
  mdiSilverwareForkKnife,
  mdiChartBar
} from '@mdi/js'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useDisplay } from 'vuetify'

const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)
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

const goToProfilePage = async () => {
  router.push({ name: RouteName.PROFIL })
}

const accountLogged = ref([
  {
    id: 'profil_btn',
    title: 'Mon profil',
    icon: mdiChartBar,
    name: RouteName.PROFIL
  },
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
    title: 'MES PHOTOS',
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
    title: 'GLOBE',
    name: RouteName.ALL_PICTURES,
    icon: mdiEarth
  }
])
</script>
