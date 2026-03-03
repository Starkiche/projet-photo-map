<template>
  <v-bottom-navigation grow :elevation="8" class="app-nav-mobile">
    <v-btn :to="{ name: RouteName.HOME }" :active="isActive(RouteName.HOME)">
      <v-icon :icon="mdiHomeOutline" />
      <span>Accueil</span>
    </v-btn>

    <v-btn :to="{ name: RouteName.VOYAGES }" :active="isActive(RouteName.VOYAGES)">
      <v-icon :icon="mdiPanoramaVariantOutline" />
      <span>Voyages</span>
    </v-btn>

    <v-btn :to="{ name: RouteName.ALL_PICTURES }" :active="isActive(RouteName.ALL_PICTURES)">
      <v-icon :icon="mdiEarth" />
      <span>Photos</span>
    </v-btn>

    <v-btn :to="{ name: RouteName.ADRESSES }" :active="isActive(RouteName.ADRESSES)">
      <v-icon :icon="mdiSilverwareForkKnife" />
      <span>Adresses</span>
    </v-btn>

    <v-btn @click="accountSheet = true">
      <v-icon :icon="mdiInformationOutline" />
      <span>Informations</span>
    </v-btn>
  </v-bottom-navigation>

  <v-bottom-sheet v-model="accountSheet" max-width="500">
    <v-card>
      <v-card-title class="pa-4 pb-2">Informations</v-card-title>

      <v-list>
        <v-list-item>
          <div class="d-flex align-center justify-space-between">
            <span class="text-body-1">Thème</span>
            <DarkModeToggle />
          </div>
        </v-list-item>

        <v-divider />

        <v-list-item
          v-if="isAuthenticated"
          @click="onLogout()"
          :prepend-icon="mdiLogout"
          title="Se déconnecter"
          class="text-error"
        />
        <v-list-item
          v-else
          @click="openAuthModal()"
          :prepend-icon="mdiLogin"
          title="Connexion"
        />

        <v-divider />

        <v-list-item
          href="mailto:photoMap@gmail.com"
          :prepend-icon="mdiEmail"
          title="Email"
        />
        <v-list-item
          href="https://mapstr.com"
          target="_blank"
          :prepend-icon="mdiPoundBoxOutline"
          title="Mapstr"
        />
        <v-list-item
          href="https://www.instagram.com/"
          target="_blank"
          :prepend-icon="mdiInstagram"
          title="Instagram"
        />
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
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import {
  mdiEarth,
  mdiEmail,
  mdiHomeOutline,
  mdiInformationOutline,
  mdiInstagram,
  mdiLogin,
  mdiLogout,
  mdiPanoramaVariantOutline,
  mdiPoundBoxOutline,
  mdiSilverwareForkKnife
} from '@mdi/js'
import { ref } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const authStore = useAuthStore()
const modalStore = useModalStore()

const isAuthenticated = ref(authStore.isAuthenticated)
const accountSheet = ref(false)

const isActive = (routeName: string) => route.name === routeName

const openAuthModal = () => {
  accountSheet.value = false
  modalStore.open({ component: AuthModal })
}

const onLogout = () => {
  accountSheet.value = false
  authStore.logout()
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
