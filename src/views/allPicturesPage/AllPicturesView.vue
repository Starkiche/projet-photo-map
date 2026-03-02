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
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
</style>
