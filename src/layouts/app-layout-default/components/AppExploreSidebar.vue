<template>
  <v-navigation-drawer
    permanent
    :rail="collapsed"
    :width="PROFILE_SIDEBAR_WIDTH"
    :rail-width="PROFILE_SIDEBAR_RAIL_WIDTH"
    location="left"
    class="app-explore-sidebar"
  >
    <PmIconBtn :icon="collapsed ? mdiChevronDoubleRight : mdiChevronDoubleLeft" :label="collapsed ? 'Agrandir le menu' : 'Réduire le menu'" size="sm" variant="frost" class="sidebar-collapse-btn"
     
      @click="collapsed = !collapsed" />

    <div class="d-flex flex-column" style="height: 100%">
      <!-- Même en-tête que AppProfileSidebar.vue (avatar + nom), mais sans profil réel à afficher :
           icône "boussole" (même que le bouton Explorer du bottom nav mobile) à la place de
           l'avatar, "Explorer" à la place du nom — pas de badges ni de stockage, ça n'a pas de sens
           hors d'un profil. -->
      <div class="d-flex flex-column align-center text-center py-4 border-b-thin border-b" :class="collapsed ? 'px-1' : 'px-4'">
        <v-avatar :size="collapsed ? 32 : 64" color="primary">
          <v-icon :icon="mdiCompassOutline" :size="collapsed ? 18 : 32" color="white" />
        </v-avatar>
        <BaseTypography v-if="!collapsed" text="Explorer" :variant="ITypographyVariant.body1" class="font-weight-semiBold mt-2" />
      </div>

      <v-list nav density="comfortable" class="flex-grow-1">
        <v-list-item
          v-for="item in items"
          :key="item.value"
          :active="isActive(item.value)"
          :prepend-icon="item.icon"
          :title="item.label"
          rounded="lg"
          class="mx-2"
          @click="goToTab(item.value)"
        >
          <!-- Défi du jour pas encore commencé. -->
          <template v-if="item.value === CHALLENGE && showNewBadge && !collapsed" #append>
            <span class="sidebar-new-chip">NEW</span>
          </template>
        </v-list-item>
      </v-list>
    </div>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { PROFILE_SIDEBAR_RAIL_WIDTH, PROFILE_SIDEBAR_WIDTH, useProfileSidebarCollapsed } from '@/composables/utils/useProfileSidebarCollapsed'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import {
  mdiAccountSearchOutline,
  mdiChevronDoubleLeft,
  mdiChevronDoubleRight,
  mdiCompassOutline,
  mdiEarth,
  mdiMapMarkerQuestionOutline,
  mdiMapMarkerMultipleOutline,
  mdiNewspaperVariantOutline,
  mdiTagOutline
} from '@mdi/js'
import { computed } from 'vue'
import { useChallengeNewBadge } from '@/composables/challenge/useChallengeNewBadge'
import { useRoute } from 'vue-router'

const route = useRoute()
const collapsed = useProfileSidebarCollapsed()

// Mêmes 5 destinations que le dropdown "Explorer" du bottom nav mobile (AppNavMobile.vue) —
// dupliqué plutôt que partagé, même choix déjà fait entre ExplorePage.vue et cette dernière.
// Pas un onglet d'Explorer : page à part (/defi), rangée ici sous le fil d'actualité.
const CHALLENGE = 'challenge'
const items = [
  { value: 'feed', label: "FIL D'ACTUALITÉ", icon: mdiNewspaperVariantOutline },
  { value: CHALLENGE, label: 'DÉFI DU JOUR', icon: mdiMapMarkerQuestionOutline },
  { value: 'communityGlobe', label: 'PHOTOS DE LA COMMUNAUTÉ', icon: mdiEarth },
  { value: 'addressLists', label: 'ADRESSES DE LA COMMUNAUTÉ', icon: mdiMapMarkerMultipleOutline },
  { value: 'theme', label: 'RECHERCHER PAR THÈME', icon: mdiTagOutline },
  { value: 'users', label: 'UTILISATEURS', icon: mdiAccountSearchOutline }
]

const activeTab = computed(() => (route.query.tab as string) || 'feed')
const isChallengePage = computed(() => route.name === RouteName.CHALLENGES || route.name === RouteName.CHALLENGE_GAME)
const isActive = (value: string) => (value === CHALLENGE ? isChallengePage.value : !isChallengePage.value && activeTab.value === value)
const { showNewBadge } = useChallengeNewBadge()

// Pas de `:to` sur les v-list-item (même raison que le dropdown "Explorer" d'AppNavMobile.vue) :
// les 5 items pointent
// vers la MÊME route nommée (EXPLORE), seule la query change — navigation pilotée manuellement,
// `activeTab` (dérivé de la query) reste la seule source de vérité pour la sélection visible.
const goToTab = (tab: string) => {
  if (tab === CHALLENGE) {
    if (route.name !== RouteName.CHALLENGES) router.push({ name: RouteName.CHALLENGES })
    return
  }
  if (!isChallengePage.value && tab === activeTab.value) return
  if (isChallengePage.value) {
    router.push({ name: RouteName.EXPLORE, query: { tab } })
    return
  }
  router.push({ name: RouteName.EXPLORE, query: { ...route.query, tab } })
}
</script>

<style scoped>
/* Pastille "NEW" violette (défi du jour pas encore ouvert), comme dans la barre du haut. */
.sidebar-new-chip {
  padding: 1px 6px;
  border-radius: var(--pm-radius-pill);
  font-size: 0.6rem;
  font-weight: 800;
  line-height: 1.4;
  letter-spacing: 0.04em;
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-pmViolet));
}

.app-explore-sidebar {
  top: 64px !important;
  height: calc(100% - 64px) !important;
}

.sidebar-collapse-btn {
  position: absolute;
  top: 12px;
  right: -14px;
  z-index: 10;
  border-radius: 50%;
  box-shadow: var(--pm-shadow-strong);
  opacity: 0;
  transition: opacity 0.15s ease;
}

/* Visible seulement au survol de la sidebar (ou du bouton lui-même — nécessaire en plus du premier
   sélecteur car il déborde légèrement de la sidebar via `right: -14px`, ce morceau ne compte donc
   pas comme un survol de `.app-explore-sidebar` au sens CSS). */
.app-explore-sidebar:hover .sidebar-collapse-btn,
.sidebar-collapse-btn:hover {
  opacity: 1;
}
</style>
