<template>
  <div class="all-pictures-container">
    <PhotoGlobeCesium />
  </div>
</template>

<script setup lang="ts">
import PhotoGlobeCesium from './components/PhotoGlobeCesium.vue'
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
