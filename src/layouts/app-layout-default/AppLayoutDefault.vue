<template>
  <v-app id="layout" class="bg-mainBg" translate="no" :full-height="true">
    <AppNavDesktop v-if="!mobile" />
    <AppNavMobile v-if="mobile" />

    <v-main
      id="main"
      class="position-relative d-flex flex-column scrollable pt-0 mr-0 overflow-y-auto"
      :class="mobile ? 'mt-0' : 'mt-16'"
      :max-height="mobile ? 'calc(100vh - 56px)' : 'calc(100vh - 4rem)'"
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
import { useDisplay } from 'vuetify'
import AppFooter from './components/app-footer/AppFooter.vue'
import AppNavDesktop from './components/AppNavDesktop.vue'
import AppNavMobile from './components/AppNavMobile.vue'
import AppSidebar from './components/AppSidebar.vue'

const { mobile } = useDisplay()
</script>
