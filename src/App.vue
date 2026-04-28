<template>
  <StyleProvider>
    <component :is="route.meta.layout || 'div'">
      <RouterView v-slot="{ Component, route }">
        <component :is="Component" :key="route.path" />
      </RouterView>
    </component>
    <ColdStartOverlay />
  </StyleProvider>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import StyleProvider from '@/providers/StyleProvider.vue'
import ColdStartOverlay from '@/components/app/ColdStartOverlay.vue'

const route = useRoute()
</script>

<style>
.v-overlay__scrim {
  background-color: rgba(0, 0, 0, 0.95) !important;
}
</style>
