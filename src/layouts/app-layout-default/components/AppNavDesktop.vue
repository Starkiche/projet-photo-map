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
          <BaseMenuLink :items="addressItems" :append-icon="mdiChevronDown" buttonText="Adresses" class="mx-3" />
          <BaseMenuLink
            :prepend-icon="mdiSilverwareForkKnife"
            buttonText="Adresses"
            class="mx-3"
            @click="goToAdressesPage()"
          />
          <BaseMenuLink class="mx-3" :items="account" :icon="mdiAccount" :append-icon="mdiChevronDown">
            <template #btn>
              <BaseBtnPrimary
                :text="i18n.global.t('AppLayoutDefault.menu.account.disconnect')"
                @click="onClick()"
                block
              />
            </template>
          </BaseMenuLink>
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
  </nav>
</template>

<script setup lang="ts">
import BaseMenuLink from '@/components/ui-kit/containment/base-menu-link/BaseMenuLink.vue'
import DarkModeToggle from '@/components/app/DarkModeToggle.vue'
import { i18n } from '@/plugins/i18n'
import RouteName from '@/router/RouteName'
import {
  mdiAccount,
  mdiChevronDown,
  mdiHomeOutline,
  mdiEmail,
  mdiInstagram,
  mdiEarth,
  mdiPanoramaVariantOutline,
  mdiAccountSearch,
  mdiPoundBoxOutline,
  mdiHamburger,
  mdiGlassMugVariant,
  mdiBank,
  mdiSilverwareForkKnife
} from '@mdi/js'
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import router from '@/router'

const onClick = async () => {
  console.error('[AppNavDesktop] Déconnexion utilisateur par clic.')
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

const addressItems = ref([
  {
    id: 'nav_financing_request_list',
    title: 'MANGER',
    name: RouteName.HOME,
    icon: mdiHamburger
  },
  {
    id: 'nav_envelope_request_list',
    title: 'BOIRE',
    name: RouteName.HOME,
    icon: mdiGlassMugVariant
  },
  {
    id: 'nav_cash_reserve_list',
    title: 'VISITER',
    name: RouteName.HOME,
    icon: mdiBank
  }
])
</script>
