<template>
  <div class="settings-page px-5 py-6">
    <div class="d-flex align-center justify-space-between mb-6">
      <BaseTypography text="Paramètres" :variant="ITypographyVariant.h1" class="font-weight-bold" />
      <BaseBtnPrimary
        text="Retour au profil"
        variant="outlined"
        color="primary"
        size="small"
        :prepend-icon="mdiArrowLeft"
        @click="router.push(homeRoute())"
      />
    </div>

    <div class="settings-layout">
      <v-list class="settings-sidebar" nav>
        <v-list-item
          :active="activeSection === 'general'"
          :prepend-icon="mdiAccountCogOutline"
          title="Informations générales"
          rounded="lg"
          color="primary"
          @click="activeSection = 'general'"
        />
        <v-list-item
          :active="activeSection === 'profile'"
          :prepend-icon="mdiPencilOutline"
          title="Modifier mon profil"
          rounded="lg"
          color="primary"
          @click="activeSection = 'profile'"
        />
        <v-list-item
          :active="activeSection === 'account'"
          :prepend-icon="mdiShieldAccountOutline"
          title="Paramètres du compte"
          rounded="lg"
          color="primary"
          @click="activeSection = 'account'"
        />
        <v-list-item
          :active="activeSection === 'badges'"
          :prepend-icon="mdiTrophyOutline"
          title="Badges"
          rounded="lg"
          color="primary"
          @click="activeSection = 'badges'"
        />
        <v-list-item
          v-if="isAdmin"
          :prepend-icon="mdiChartBar"
          title="Administration"
          rounded="lg"
          color="primary"
          @click="goToAdmin"
        />

        <template v-if="mobile">
          <v-divider class="my-2" />
          <v-list-item :prepend-icon="mdiCompassOutline" title="À propos" rounded="lg" color="primary" :to="{ name: RouteName.ABOUT }" />
          <v-list-item :prepend-icon="mdiEmailOutline" title="Contact" rounded="lg" color="primary" :to="{ name: RouteName.CONTACT }" />
          <v-list-item
            :prepend-icon="mdiScaleBalance"
            title="Mentions légales"
            rounded="lg"
            color="primary"
            :to="{ name: RouteName.MENTIONS_LEGALES }"
          />
        </template>

        <v-divider class="my-2" />
        <v-list-item
          :prepend-icon="mdiLogout"
          title="Se déconnecter"
          rounded="lg"
          class="text-error"
          @click="onLogout"
        />
      </v-list>

      <div class="settings-content">
        <HomeAccountInfo v-if="activeSection === 'general'" />
        <SettingsProfileInfo v-else-if="activeSection === 'profile'" />
        <SettingsBadges v-else-if="activeSection === 'badges'" />
        <SettingsAccountOptions v-else />
      </div>
    </div>

    <v-divider class="my-8" />
    <SettingsStorageBar />
  </div>
</template>

<script setup lang="ts">
import ModalConfirmLogout from '@/components/app/ModalConfirmLogout.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import HomeAccountInfo from '@/views/homePage/components/HomeAccountInfo.vue'
import SettingsAccountOptions from './components/SettingsAccountOptions.vue'
import SettingsBadges from './components/SettingsBadges.vue'
import SettingsProfileInfo from './components/SettingsProfileInfo.vue'
import SettingsStorageBar from './components/SettingsStorageBar.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import {
  mdiAccountCogOutline,
  mdiArrowLeft,
  mdiChartBar,
  mdiCompassOutline,
  mdiEmailOutline,
  mdiLogout,
  mdiPencilOutline,
  mdiScaleBalance,
  mdiShieldAccountOutline,
  mdiTrophyOutline
} from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'

const authStore = useAuthStore()
const modalStore = useModalStore()
const route = useRoute()
const { homeRoute } = useHomeRoute()
const { mobile } = useDisplay()
const isAdmin = computed(() => authStore.isAdmin)

type SettingsSection = 'general' | 'profile' | 'account' | 'badges'
const VALID_SECTIONS: SettingsSection[] = ['general', 'profile', 'account', 'badges']

const activeSection = ref<SettingsSection>(
  VALID_SECTIONS.includes(route.query.section as SettingsSection) ? (route.query.section as SettingsSection) : 'general'
)

onMounted(() => {
  useLoaderStore().hide()
})

const goToAdmin = () => {
  router.push({ name: RouteName.ADMIN })
}

const onLogout = () => {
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

<style scoped>
.settings-page {
  max-width: 1000px;
  margin: 0 auto;
}

.settings-layout {
  display: flex;
  align-items: flex-start;
  gap: 32px;
}

.settings-sidebar {
  width: 260px;
  flex-shrink: 0;
}

.settings-content {
  flex: 1 1 auto;
  min-width: 0;
}

@media (max-width: 800px) {
  .settings-layout {
    flex-direction: column;
  }

  .settings-sidebar {
    width: 100%;
  }
}
</style>
