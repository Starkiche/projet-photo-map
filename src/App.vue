<template>
  <StyleProvider>
    <component :is="route.meta.layout || 'div'">
      <RouterView v-slot="{ Component, route }">
        <Transition>
          <component :is="Component" :key="route.path" />
        </Transition>
      </RouterView>
    </component>
  </StyleProvider>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import StyleProvider from '@/providers/StyleProvider.vue'

const route = useRoute()
</script>

<style>
.v-overlay__scrim {
  background-color: rgba(0, 0, 0, 0.95) !important;
}
</style>
