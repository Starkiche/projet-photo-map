<template>
  <v-tabs
    :model-value="activeTab"
    grow
    density="compact"
    color="primary"
    class="explore-mobile-tabs"
    :height="PROFILE_MOBILE_TABS_HEIGHT"
    @update:model-value="goToTab($event as string)"
  >
    <v-tab v-for="item in items" :key="item.value" :value="item.value" :aria-label="item.label">
      <v-icon :icon="item.icon" size="22" />
    </v-tab>
  </v-tabs>
</template>

<script setup lang="ts">
import { PROFILE_MOBILE_TABS_HEIGHT } from '@/composables/utils/useProfileNavItems'
import router from '@/router'
import RouteName from '@/router/RouteName'
import {
  mdiAccountSearchOutline,
  mdiEarth,
  mdiMapMarkerMultipleOutline,
  mdiNewspaperVariantOutline,
  mdiTagOutline
} from '@mdi/js'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

// Mêmes 5 destinations que la sidebar desktop d'ExplorePage.vue (un seul onglet `tab` en query,
// une seule route EXPLORE) — remplace l'ancienne bottom-sheet d'AppNavMobile.vue par une barre
// horizontale fixe juste au-dessus du bottom nav, même patron qu'AppProfileMobileTabs.vue pour les
// pages profil.
const items = [
  { value: 'feed', label: "Fil d'actualité", icon: mdiNewspaperVariantOutline },
  { value: 'theme', label: 'Rechercher par thème', icon: mdiTagOutline },
  { value: 'addressLists', label: 'Adresses de la communauté', icon: mdiMapMarkerMultipleOutline },
  { value: 'communityGlobe', label: 'Globe de la communauté', icon: mdiEarth },
  { value: 'users', label: 'Utilisateurs', icon: mdiAccountSearchOutline }
]

const activeTab = computed(() => (route.query.tab as string) || 'feed')

// Pas de `:to` sur les v-tab (contrairement à AppProfileMobileTabs.vue) : les 5 onglets pointent
// vers la MÊME route nommée (EXPLORE), seule la query change — la détection "actif" automatique de
// VTab via son `to` se base sur le matching de route (ignore la query), les considère donc tous
// actifs en même temps et n'en retient qu'un (le dernier), écrasant le `model-value` explicite
// ci-dessus. Navigation pilotée manuellement à la place, cf. `activeTab` (dérivé de la query) qui
// reste la seule source de vérité pour la sélection visible.
const goToTab = (tab: string) => {
  if (!tab || tab === activeTab.value) return
  router.push({ name: RouteName.EXPLORE, query: { ...route.query, tab } })
}
</script>

<style scoped>
.explore-mobile-tabs {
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
.explore-mobile-tabs :deep(.v-tab) {
  min-width: 0;
  flex: 1 1 0;
  padding: 0 4px;
}
</style>
