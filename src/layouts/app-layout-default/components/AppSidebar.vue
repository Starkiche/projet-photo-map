<template>
  <v-navigation-drawer
    id="appSidebar"
    :key="asSheet ? 'sheet' : 'side'"
    v-model="toggle_sidebar"
    :location="asSheet ? 'bottom' : 'left'"
    width="384"
    :height="asSheet ? '82dvh' : undefined"
    :class="{ 'app-sidebar--sheet': asSheet }"
    disable-resize-watcher
    temporary
    floating
    :touchless="!route.meta.sidebar?.component"
  >
    <div class="sidebar d-flex flex-column" style="height: 100%">
      <!-- Feuille (mobile) : bandeau vert, titre centré, croix à droite. -->
      <header v-if="asSheet" class="sheet-header">
        <div class="sheet-handle" aria-hidden="true" />
        <h2 class="sheet-title">{{ route.meta.sidebar?.title }}</h2>
        <PmIconBtn :icon="mdiClose" label="Fermer" size="sm" variant="plain" tone="light" class="sheet-close" @click="close" />
      </header>
      <!-- Tiroir à gauche : même bandeau vert, titre à gauche, croix à droite. -->
      <header v-else class="drawer-header">
        <div class="drawer-badge">
          <v-icon :icon="mdiTune" size="24" color="primaryText" />
        </div>
        <h2 class="drawer-title">{{ route.meta.sidebar?.title }}</h2>
        <PmIconBtn :icon="mdiClose" label="Fermer" size="sm" variant="plain" tone="light" @click="close" />
      </header>

      <div class="flex-grow-1 overflow-y-auto">
        <v-container class="pa-0" fluid>
          <component :is="route.meta.sidebar?.component || 'div'" v-bind="sidebarProps" :key="route.path" />
        </v-container>
      </div>

      <div class="pa-3 border-t-thin border-t flex-shrink-0 d-flex flex-column ga-2">
        <PmBtn v-if="sidebarShowReset" block @click="resetFilters">Réinitialiser les filtres</PmBtn>
        <PmBtn v-if="sidebarPendingChanges" block :disabled="sidebarApplyDisabled" @click="apply">{{ sidebarApplyLabel ?? 'Appliquer' }}</PmBtn>
        <PmBtn v-else block @click="close">Fermer</PmBtn>
      </div>
    </div>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { useGlobalStore } from '@/stores/globalStore'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { mdiClose, mdiTune } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'

const route = useRoute()
const { mobile } = useDisplay()
// Mobile + route qui le demande (meta.sidebar.sheet) : feuille par le bas plutôt que tiroir à gauche.
const asSheet = computed(() => mobile.value && !!route.meta.sidebar?.sheet)
const { toggle_sidebar, sidebarApplyLabel, sidebarApplyDisabled, sidebarProps, sidebarPendingChanges, sidebarApplyAction, sidebarShowReset, sidebarResetAction } =
  storeToRefs(useGlobalStore())

const close = () => {
  toggle_sidebar.value = false
}

const apply = () => {
  sidebarApplyAction.value?.()
}

const resetFilters = () => {
  sidebarResetAction.value?.()
}
</script>

<style>
/* Voile sombre derrière le panneau de filtres : fixé à l'écran. En position absolue (défaut de
   Vuetify), il ne couvrait que la hauteur de la fenêtre en haut de page et disparaissait dès qu'on
   faisait défiler la page vers le bas. */
.v-navigation-drawer__scrim {
  position: fixed;
}

/* Feuille par le bas (mobile) : coins hauts arrondis et poignée. */
.app-sidebar--sheet {
  border-radius: var(--pm-radius-xl) var(--pm-radius-xl) 0 0 !important;
  overflow: hidden;
}

.sheet-header {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  min-height: 56px;
  padding: 14px 52px 8px;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.drawer-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12px;
  padding: 16px 12px 16px 16px;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

/* Même pastille et même titre que le panneau « Carnets des membres » (AdressesCommunityPanel.vue). */
.drawer-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-sm);
}

.drawer-title {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: var(--pm-text-xl) !important;
  font-weight: 800;
  line-height: 1.2 !important;
}

.sheet-handle {
  position: absolute;
  top: 6px;
  left: 50%;
  width: 40px;
  height: 4px;
  transform: translateX(-50%);
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-50));
}

.sheet-title {
  margin: 0;
  font-size: var(--pm-text-lg) !important;
  font-weight: 700;
  line-height: 1.2 !important;
  text-align: center;
}

.sheet-close {
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-30%);
}
</style>
