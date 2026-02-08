<template>
  <StyleProvider>
    <component :is="route.meta.layout || 'div'">
      <RouterView v-slot="{ Component, route }">
        <KeepAlive>
          <Transition>
            <component :is="Component" :key="route.path" />
          </Transition>
        </KeepAlive>
      </RouterView>
      <CookieBanner />
    </component>
  </StyleProvider>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import StyleProvider from '@/providers/StyleProvider.vue'
import CookieBanner from './components/app/CookieBanner.vue'

const route = useRoute()
</script>

<style>
.v-overlay__scrim {
  background-color: rgba(0, 0, 0, 0.95) !important;
}
</style>
