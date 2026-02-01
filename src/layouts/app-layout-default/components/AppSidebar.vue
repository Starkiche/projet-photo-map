<template>
  <v-navigation-drawer
    id="appSidebar"
    class="pb-15"
    v-model="toggle_sidebar"
    location="left"
    width="384"
    disable-resize-watcher
    temporary
    floating
  >
    <div class="sidebar d-flex flex-column">
      <v-sheet class="d-flex justify-space-between align-center ps-5 pe-1 py-2 border-b-thin border-b">
        <BaseTypography
          :variant="ITypographyVariant.body1"
          :text="`${route.meta.sidebar?.title}`"
          class="font-weight-semiBold"
        />
        <v-icon color="black500" :icon="mdiClose" id="icon_btn_close" @click="toggle" />
      </v-sheet>

      <div class="d-flex flex-column">
        <v-container class="pa-0" fluid>
          <component :is="route.meta.sidebar?.component || 'div'" v-bind="sidebarProps" :key="route.path" />
        </v-container>
      </div>
    </div>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useGlobalStore } from '@/stores/globalStore'
import { mdiClose } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'

const route = useRoute()
const { toggle_sidebar, sidebarProps } = storeToRefs(useGlobalStore())

const toggle = () => {
  toggle_sidebar.value = !toggle_sidebar.value
}
</script>
