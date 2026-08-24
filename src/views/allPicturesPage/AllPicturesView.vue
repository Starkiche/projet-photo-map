<template>
  <div class="all-pictures-container">
    <PhotoGlobeCesium :username="username" />
    <HelpButton v-if="isOwnProfile" page-key="globe" :raised="false" />
  </div>
</template>

<script setup lang="ts">
import HelpButton from '@/components/app/HelpButton.vue'
import { useAuthStore } from '@/stores/authStore'
import { computed } from 'vue'
import PhotoGlobeCesium from './components/PhotoGlobeCesium.vue'

const { username } = defineProps<{ username: string }>()
const authStore = useAuthStore()
const isOwnProfile = computed(() => authStore.currentUsername === username)
</script>

<style scoped lang="scss">
.all-pictures-container {
  width: 100%;
  height: 100%;
  min-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

@media (max-width: 1023px) {
  .all-pictures-container {
    align-items: stretch;
  }
}
</style>
