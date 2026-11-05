<template>
  <!-- Sidebar d'une rubrique du menu principal sur PC (ex : « Photos » → Bibliothèque, Toutes mes
       photos, Mon globe) : même gabarit que AppExploreSidebar.vue (pastille + nom de la rubrique,
       liste des sous-menus, repliable), stockage du compte en bas si demandé. -->
  <v-navigation-drawer
    permanent
    :rail="collapsed"
    :width="PROFILE_SIDEBAR_WIDTH"
    :rail-width="PROFILE_SIDEBAR_RAIL_WIDTH"
    location="left"
    class="app-section-sidebar"
  >
    <PmIconBtn :icon="collapsed ? mdiChevronDoubleRight : mdiChevronDoubleLeft" :label="collapsed ? 'Agrandir le menu' : 'Réduire le menu'" size="sm" variant="frost" class="sidebar-collapse-btn"
     
      @click="collapsed = !collapsed" />

    <div class="d-flex flex-column" style="height: 100%">
      <div class="d-flex flex-column align-center text-center py-4 border-b-thin border-b" :class="collapsed ? 'px-1' : 'px-4'">
        <v-avatar :size="collapsed ? 32 : 64" color="primary">
          <v-icon :icon="icon" :size="collapsed ? 18 : 32" color="white" />
        </v-avatar>
        <BaseTypography v-if="!collapsed" :text="title" :variant="ITypographyVariant.body1" class="font-weight-semiBold mt-2" />
      </div>

      <v-list nav density="comfortable" class="flex-grow-1">
        <v-list-item
          v-for="item in items"
          :key="item.value"
          :to="item.to"
          :active="item.active"
          :prepend-icon="item.icon"
          :title="item.label"
          rounded="lg"
          class="mx-2"
        />
      </v-list>

      <div v-if="showStorage && !collapsed" class="px-4 py-3 border-t-thin border-t">
        <SettingsStorageBar hide-quota-hint />
      </div>
    </div>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { PROFILE_SIDEBAR_RAIL_WIDTH, PROFILE_SIDEBAR_WIDTH, useProfileSidebarCollapsed } from '@/composables/utils/useProfileSidebarCollapsed'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import SettingsStorageBar from '@/views/settingsPage/components/SettingsStorageBar.vue'
import { mdiChevronDoubleLeft, mdiChevronDoubleRight } from '@mdi/js'
import type { RouteLocationRaw } from 'vue-router'

export interface ISectionSidebarItem {
  value: string
  label: string
  icon: string
  to: RouteLocationRaw
  active?: boolean
}

defineProps<{ title: string; icon: string; items: ISectionSidebarItem[]; showStorage?: boolean }>()

const collapsed = useProfileSidebarCollapsed()
</script>

<style scoped>
.app-section-sidebar {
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

.app-section-sidebar:hover .sidebar-collapse-btn,
.sidebar-collapse-btn:hover {
  opacity: 1;
}
</style>
