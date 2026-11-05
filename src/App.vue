<template>
  <StyleProvider>
    <component :is="route.meta.layout || 'div'">
      <RouterView v-slot="{ Component, route }">
        <component :is="Component" :key="route.path" />
      </RouterView>
    </component>
    <ColdStartScreen />
  </StyleProvider>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import StyleProvider from '@/providers/StyleProvider.vue'
import ColdStartScreen from '@/components/app/ColdStartScreen.vue'

const route = useRoute()
</script>

<style>
.v-overlay__scrim {
  background-color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-90)) !important;
}
</style>
