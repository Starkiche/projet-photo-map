<template>
  <v-navigation-drawer
    id="appSidebar"
    v-model="toggle_sidebar"
    location="left"
    width="384"
    disable-resize-watcher
    temporary
    floating
    :touchless="!route.meta.sidebar?.component"
  >
    <div class="sidebar d-flex flex-column" style="height: 100%">
      <v-sheet class="d-flex justify-space-between align-center ps-5 pe-1 py-2 border-b-thin border-b flex-shrink-0">
        <v-icon color="black500" :icon="mdiArrowLeft" id="icon_btn_back" @click="toggle" class="mr-2" />
        <BaseTypography
          :variant="ITypographyVariant.body1"
          :text="`${route.meta.sidebar?.title}`"
          class="font-weight-semiBold flex-grow-1"
        />
      </v-sheet>

      <div class="flex-grow-1 overflow-y-auto">
        <v-container class="pa-0" fluid>
          <component :is="route.meta.sidebar?.component || 'div'" v-bind="sidebarProps" :key="route.path" />
        </v-container>
      </div>

      <div class="pa-3 border-t-thin border-t flex-shrink-0 d-flex flex-column ga-2">
        <PmBtn v-if="sidebarShowReset" block @click="resetFilters">Réinitialiser les filtres</PmBtn>
        <PmBtn v-if="sidebarPendingChanges" block @click="apply">Appliquer</PmBtn>
        <PmBtn variant="outline" v-else block @click="close">Fermer</PmBtn>
      </div>
    </div>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useGlobalStore } from '@/stores/globalStore'
import { mdiArrowLeft } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'

const route = useRoute()
const { toggle_sidebar, sidebarProps, sidebarPendingChanges, sidebarApplyAction, sidebarShowReset, sidebarResetAction } =
  storeToRefs(useGlobalStore())

const toggle = () => {
  toggle_sidebar.value = !toggle_sidebar.value
}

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
</style>
