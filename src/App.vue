<template>
  <component :is="route.meta.layout || 'div'">
    <RouterView v-slot="{ Component, route }">
      <KeepAlive>
        <Transition>
          <component :is="Component" :key="route.path" />
        </Transition>
      </KeepAlive>
    </RouterView>
  </component>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()
</script>

<style>
.v-overlay__scrim {
  background-color: rgba(0, 0, 0, 0.95) !important;
}
</style>
