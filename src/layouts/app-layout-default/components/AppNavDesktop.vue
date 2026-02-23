<template>
  <nav>
    <v-app-bar :elevation="0" class="border-sm border border-opacity-30 px-lg-10 px-md-2">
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
          <!-- Menu compte ou bouton connexion -->
          <template v-if="authStore.isAuthenticated">
            <BaseMenuLink class="mx-3" :items="account" :icon="mdiAccount" :append-icon="mdiChevronDown">
              <template #btn>
                <BaseBtnPrimary text="Déconnexion" @click="onLogout()" block />
              </template>
            </BaseMenuLink>
          </template>
          <template v-else>
            <v-btn variant="text" :prepend-icon="mdiAccount" @click="openAuthModal()" class="mx-3"> Connexion </v-btn>
          </template>
        </div>
      </template>

      <template v-slot:append>
        <div class="px-5">
          <DarkModeToggle />
        </div>
        <BaseBtnIcon :icon="mdiEmail" href="mailto:photoMap@gmail.com" class="mx-2" />
        <BaseBtnIcon :icon="mdiPoundBoxOutline" href="https://mapstr.com" target="_blank" class="mx-2" />
        <BaseBtnIcon :icon="mdiInstagram" href="https://www.instagram.com/" target="_blank" class="mx-2" />
      </template>
    </v-app-bar>
    <AuthModal ref="authModal" />
  </nav>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import DarkModeToggle from '@/components/app/DarkModeToggle.vue'
import AuthModal from '@/components/app/AuthModal.vue'
import BaseMenuLink from '@/components/ui-kit/containment/base-menu-link/BaseMenuLink.vue'
import { useAuthStore } from '@/stores/authStore'
import { i18n } from '@/plugins/i18n'
import router from '@/router'
import RouteName from '@/router/RouteName'
import {
  mdiAccount,
  mdiAccountSearch,
  mdiChevronDown,
  mdiEarth,
  mdiEmail,
  mdiHomeOutline,
  mdiInstagram,
  mdiPanoramaVariantOutline,
  mdiPoundBoxOutline,
  mdiSilverwareForkKnife
} from '@mdi/js'

const authStore = useAuthStore()
const authModal = ref<InstanceType<typeof AuthModal> | null>(null)

const openAuthModal = () => {
  authModal.value?.openModal()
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

const account = ref([
  {
    id: 'nav_account_infos',
    title: i18n.global.t('AppLayoutDefault.menu.account.informations'),
    name: RouteName.HOME
  },
  {
    id: 'nav_account_users_list',
    title: i18n.global.t('AppLayoutDefault.menu.account.users'),
    name: RouteName.HOME
  },
  {
    id: 'nav_account_admins_list',
    title: i18n.global.t('AppLayoutDefault.menu.account.admin'),
    name: RouteName.HOME
  },
  {
    id: 'nav_account_claims',
    title: i18n.global.t('AppLayoutDefault.menu.account.claims'),
    href: 'mailto:locam.reclamations@locam.fr'
  }
])

const photoItems = ref([
  {
    id: 'nav_financing_request_list',
    title: 'ABOUT ME',
    name: RouteName.HOME,
    icon: mdiAccountSearch
  },
  {
    id: 'nav_envelope_request_list',
    title: 'ALL PICS',
    name: RouteName.ALL_PICTURES,
    icon: mdiPanoramaVariantOutline
  },
  {
    id: 'nav_voyages',
    title: 'VOYAGES',
    name: RouteName.VOYAGES,
    icon: mdiEarth
  }
])
</script>
