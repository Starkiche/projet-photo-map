<template>
  <v-container class="d-flex align-left" v-if="!!route.meta.footer?.component">
    <component :is="route.meta.footer?.component || 'p'" :key="route.path" />
  </v-container>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()
</script>
