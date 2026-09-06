<template>
  <v-app id="layout" class="bg-mainBg" translate="no" :full-height="true">
    <!-- Pas de menu de navigation pour un utilisateur déconnecté (demande explicite) : sans
         session, il n'a accès qu'à /bienvenue (et aux pages publiques atteintes par lien direct,
         ex: un profil partagé) — un menu qui l'emmènerait vers Explorer ou d'autres sections
         n'a pas lieu d'être affiché. -->
    <AppNavDesktop v-if="!mobile && isAuthenticated" />
    <AppNavMobile v-if="mobile && isAuthenticated" />
    <!-- Desktop : sidebar persistante de navigation entre les pages d'un profil (le sien ou celui
         d'un autre), affichée tant que la route consultée porte `meta.showProfileSidebar` — peu
         importe laquelle, contrairement à `AppSidebar` (drawer temporaire "Filtres" ci-dessous, un
         tout autre composant). Sur mobile, même rôle mais réorientée en barre horizontale fixe
         juste au-dessus du bottom nav (AppProfileMobileTabs.vue) : pas de place pour une colonne
         latérale sur un écran étroit. -->
    <AppProfileSidebar v-if="!mobile && isAuthenticated && showProfileSidebar" />
    <AppProfileMobileTabs v-if="mobile && isAuthenticated && showProfileSidebar" />

    <v-main
      id="main"
      class="position-relative d-flex flex-column scrollable pt-0 mr-0 overflow-y-auto"
      :style="{ marginTop: mainMarginTop }"
      :max-height="mainMaxHeight"
    >
      <div id="content" class="flex-grow-1">
        <slot></slot>
      </div>

      <AppFooter v-if="!mobile" />
      <AppSidebar />
    </v-main>
    <Teleport to="#modal">
      <AppLayoutModal />
    </Teleport>

    <Teleport to="#snackbar">
      <BaseSnackbar />
    </Teleport>

    <AppLoader />
  </v-app>
</template>

<script setup lang="ts">
import AppLayoutModal from '@/components/app/AppLayoutModal.vue'
import AppLoader from '@/components/app/AppLoader.vue'
import BaseSnackbar from '@/components/ui-kit/feedback/BaseSnackbar.vue'
import { useAuthStore } from '@/stores/authStore'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import AppFooter from './components/app-footer/AppFooter.vue'
import AppNavDesktop from './components/AppNavDesktop.vue'
import AppNavMobile from './components/AppNavMobile.vue'
import AppProfileMobileTabs from './components/AppProfileMobileTabs.vue'
import AppProfileSidebar from './components/AppProfileSidebar.vue'
import AppSidebar from './components/AppSidebar.vue'
import { PROFILE_MOBILE_TABS_HEIGHT } from '@/composables/utils/useProfileNavItems'

const { mobile } = useDisplay()
const authStore = useAuthStore()
const route = useRoute()
const isAuthenticated = computed(() => authStore.isAuthenticated)
const showProfileSidebar = computed(() => !!route.meta.showProfileSidebar)

// AppProfileMobileTabs.vue (barre fixe juste au-dessus du bottom nav, mobile uniquement) réserve
// sa propre hauteur en plus de celle du bottom nav — sans ça le bas de la page se retrouverait
// caché derrière les deux barres empilées.
const mobileProfileTabsOffset = computed(() => (mobile.value && showProfileSidebar.value ? PROFILE_MOBILE_TABS_HEIGHT : 0))

const mainMarginTop = computed(() => {
  if (!isAuthenticated.value) return '0px'
  if (mobile.value) return '0px'
  return '4rem'
})

const mainMaxHeight = computed(() => {
  if (!isAuthenticated.value) return '100vh'
  if (mobile.value) return `calc(100vh - 56px - ${mobileProfileTabsOffset.value}px)`
  return 'calc(100vh - 4rem)'
})
</script>
