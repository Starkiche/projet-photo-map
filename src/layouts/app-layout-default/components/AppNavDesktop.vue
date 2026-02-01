<template>
  <nav>
    <v-app-bar :elevation="1" class="px-lg-10 px-md-2">
      <template v-slot:prepend>
        <v-app-bar-nav-icon class="px-13 pt-2" id="nav_home">
          <RouterLink :to="{ name: RouteName.HOME }">
            <img src="@/assets/images/logo-photo-map.jpg" id="nav_home_logo" height="32px" alt="locam-logo" />
          </RouterLink>
        </v-app-bar-nav-icon>

        <div class="ml-4">
          <BaseMenuLink :items="requests" :append-icon="mdiChevronDown" buttonText="test 1" />
          <BaseMenuLink :items="files" :append-icon="mdiChevronDown" buttonText="test 2" />
          <BaseMenuLink :append-icon="mdiChevronDown" :items="documents" buttonText="test 3" />
          <BaseMenuLink :append-icon="mdiChevronDown" buttonText="test 4" />
          <BaseMenuLink :append-icon="mdiChevronDown" :items="solutionBusiness" buttonText="test 5" />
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
          <BaseBtnLink
            id="nav_help"
            class="nav-btn no-anim text-body-2 me-4 text-uppercase border-sm rounded border-lightBorder border-opacity-100"
            :icon="mdiHelp"
            :href="crispUrl"
            target="_blank"
          />
          <BaseBtnSecondary
            id="nav_financing_request_new"
            :prepend-icon="mdiPlus"
            :text="i18n.global.t('AppLayoutDefault.menu.baseMenu.financingRequest')"
            :to="{ name: RouteName.HOME }"
            v-can-access="[RIGHTS.NOUVELLE_DEMANDE_MODIFICATION]"
          />
        </div>
      </template>
    </v-app-bar>
  </nav>
</template>

<script setup lang="ts">
import { RIGHTS } from '@/interfaces/Rights'
import { i18n } from '@/plugins/i18n'
import RouteName from '@/router/RouteName'
import { useConfigStore } from '@/stores/configStore'
import { mdiAccount, mdiChevronDown, mdiHelp, mdiPlus } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { ref } from 'vue'
import { RouterLink } from 'vue-router'

// const modalStore = useModalStore()
const { animationUrl, mixDataUrl, crispUrl, signatureUrl } = storeToRefs(useConfigStore())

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

const documents = ref([
  {
    id: 'nav_documents_invoices',
    title: i18n.global.t('AppLayoutDefault.menu.documents.invoices'),
    name: RouteName.HOME
  },
  {
    id: 'nav_documents_disbursement',
    title: i18n.global.t('AppLayoutDefault.menu.documents.disbursement'),
    name: RouteName.HOME
  }
  /**
   * @todo add following menu when ready
   {
      id: 'nav_documents_commissions',
      title: i18n.global.t('AppLayoutDefault.menu.documents.commissions'),
      name: RouteName.DOCUMENTS_COMMISSION
    },
    {
      id: 'nav_documents_prestations',
      title: i18n.global.t('AppLayoutDefault.menu.documents.services'),
      name: RouteName.DOCUMENTS_SERVICES_PROVISION
    }
  */
])

const requests = ref([
  {
    id: 'nav_financing_request_list',
    title: i18n.global.t('AppLayoutDefault.menu.baseMenu.dfi'),
    name: RouteName.HOME,
    rights: RIGHTS.LISTE_DEMANDES
  },
  {
    id: 'nav_envelope_request_list',
    title: i18n.global.t('AppLayoutDefault.menu.baseMenu.envelope'),
    name: RouteName.HOME
  },
  {
    id: 'nav_cash_reserve_list',
    title: i18n.global.t('AppLayoutDefault.menu.baseMenu.cashReserve'),
    name: RouteName.HOME
  }
])

const files = ref([
  {
    id: 'nav_financing_request_list',
    title: 'De financement',
    name: RouteName.HOME,
    rights: RIGHTS.LISTE_DEMANDES
  },
  {
    id: 'nav_envelope_request_list',
    title: i18n.global.t('AppLayoutDefault.menu.baseMenu.envelopeDossier'),
    name: RouteName.HOME
  },
  {
    id: 'nav_cash_reserve_list',
    title: 'De réserve de trésorerie',
    name: RouteName.HOME,
    rights: RIGHTS.LISTE_DEMANDES
  }
])

const solutionBusiness = ref([
  {
    id: 'nav_solutionBusiness_Mixdata',
    title: i18n.global.t('AppLayoutDefault.menu.solutionBusiness.mixData'),
    href: mixDataUrl.value
    // onClick: () => {
    //   modalStore.open({
    //     component: ModalMixData
    //   })
    // }
  },
  {
    id: 'nav_solutionBusiness_Animation',
    title: i18n.global.t('AppLayoutDefault.menu.solutionBusiness.animation'),
    href: animationUrl.value
  },
  {
    id: 'nav_solutionBusiness_Signature',
    title: i18n.global.t('AppLayoutDefault.menu.solutionBusiness.signature'),
    href: signatureUrl.value
  }
])
</script>
