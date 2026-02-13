<template>
  <div class="all-pictures-container">
    <PhotoGlobeCesium />
  </div>
</template>

<script setup lang="ts">
import PhotoGlobeCesium from '@/components/app/photoGlobeCesium.vue';
</script>

<style scoped lang="scss">
.all-pictures-container {
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
</style>
