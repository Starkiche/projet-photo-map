<template>
  <v-tabs
    :model-value="activeTab"
    grow
    density="compact"
    color="primary"
    class="profile-mobile-tabs"
    :height="PROFILE_MOBILE_TABS_HEIGHT"
  >
    <v-tab v-for="item in items" :key="item.value" :value="item.value" :to="item.to" :aria-label="item.label">
      <v-icon :icon="item.icon" size="22" />
    </v-tab>
  </v-tabs>
</template>

<script setup lang="ts">
import { PROFILE_MOBILE_TABS_HEIGHT, useProfileNavItems } from '@/composables/utils/useProfileNavItems'
import RouteName from '@/router/RouteName'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

// Cible toujours le username de la route courante (profil consulté), pas forcément l'utilisateur
// connecté — mêmes 5 destinations que AppProfileSidebar.vue (pendant desktop), juste réorientées
// en barre horizontale fixe juste au-dessus du bottom nav (AppNavMobile.vue).
const username = computed(() => route.params.username as string)
const items = useProfileNavItems(username)

// Même logique que HomeProfileTabs.vue (retiré depuis) / activeNavItem dans AppNavMobile.vue :
// l'onglet actif se déduit du nom de route courant, la navigation réelle passe par `:to`.
const activeTab = computed(() => {
  switch (route.name) {
    case RouteName.USER_PROFILE:
      return 'profil'
    case RouteName.VOYAGES:
      return 'albums'
    case RouteName.ADRESSES:
      return 'adresses'
    case RouteName.ALL_PICTURES:
      return 'globe'
    case RouteName.PROFILE_STATS:
      return 'stats'
    default:
      return undefined
  }
})
</script>

<style scoped>
.profile-mobile-tabs {
  position: fixed;
  /* 56px = hauteur du bottom nav (AppNavMobile.vue) — juste au-dessus, jamais superposée. */
  bottom: 56px;
  left: 0;
  right: 0;
  z-index: 1000;
  background: rgb(var(--v-theme-surface));
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

/* Resserré (pas la largeur minimale par défaut de Vuetify, ~90px/onglet) : garantit que les 5
   icônes tiennent toujours sans scroll horizontal, même sur l'écran le plus étroit. */
.profile-mobile-tabs :deep(.v-tab) {
  min-width: 0;
  flex: 1 1 0;
  padding: 0 4px;
}
</style>
