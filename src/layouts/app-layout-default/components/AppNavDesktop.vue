<template>
  <nav>
    <v-app-bar :elevation="1" class="px-lg-10 px-md-2">
      <template v-slot:prepend>
        <v-app-bar-nav-icon class="px-13 pt-2" id="nav_home">
          <RouterLink :to="{ name: RouteName.HOME }">
            <img src="@/assets/images/logo-photo-map.jpg" id="nav_home_logo" height="32px" alt="locam-logo" />
          </RouterLink>
        </v-app-bar-nav-icon>

        <BaseBtnSecondary
          id="nav_financing_request_new"
          :prepend-icon="mdiHomeCircle"
          text="Accueil"
          :to="{ name: RouteName.HOME }"
        />

        <div class="ml-4">
          <BaseMenuLink :items="photoItems" :append-icon="mdiChevronDown" buttonText="Photo" />
          <BaseMenuLink :items="addressItems" :append-icon="mdiChevronDown" buttonText="Adresses" />
        </div>
      </template>

      <template v-slot:append>
        <div>
          <BaseMenuLink
            class="border-sm border-lightBorder border-opacity-100 me-3"
            :items="account"
            :icon="mdiAccount"
            :append-icon="mdiChevronDown"
          >
            <template #btn>
              <BaseBtnPrimary
                :text="i18n.global.t('AppLayoutDefault.menu.account.disconnect')"
                @click="onClick()"
                block
              />
            </template>
          </BaseMenuLink>

          <BaseBtnSecondary
            id="nav_financing_request_new"
            :prepend-icon="mdiPlus"
            :text="i18n.global.t('AppLayoutDefault.menu.baseMenu.financingRequest')"
            :to="{ name: RouteName.HOME }"
          />
        </div>
      </template>
    </v-app-bar>
  </nav>
</template>

<script setup lang="ts">
import BaseMenuLink from '@/components/ui-kit/containment/base-menu-link/BaseMenuLink.vue'
import { i18n } from '@/plugins/i18n'
import RouteName from '@/router/RouteName'
import { mdiAccount, mdiHomeCircle, mdiChevronDown, mdiPlus } from '@mdi/js'
import { ref } from 'vue'
import { RouterLink } from 'vue-router'

const onClick = async () => {
  console.error('[AppNavDesktop] Déconnexion utilisateur par clic.')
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
    title: 'Personel',
    name: RouteName.HOME
  },
  {
    id: 'nav_envelope_request_list',
    title: 'Journal',
    name: RouteName.HOME
  },
  {
    id: 'nav_cash_reserve_list',
    title: 'Voyages',
    name: RouteName.HOME
  }
])

const addressItems = ref([
  {
    id: 'nav_financing_request_list',
    title: 'Manger',
    name: RouteName.HOME
  },
  {
    id: 'nav_envelope_request_list',
    title: 'Boire',
    name: RouteName.HOME
  },
  {
    id: 'nav_cash_reserve_list',
    title: 'Visiter',
    name: RouteName.HOME
  }
])
</script>
