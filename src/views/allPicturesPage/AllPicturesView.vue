<template>
  <div class="all-pictures-container">
    <PhotoGlobe />
  </div>
</template>

<script setup lang="ts">
import PhotoGlobe from './components/PhotoGlobe.vue'
</script>

<style scoped lang="scss">
.all-pictures-container {
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: visible;
}
</style>
