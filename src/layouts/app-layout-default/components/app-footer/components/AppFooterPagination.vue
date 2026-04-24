<template>
  <v-container class="d-flex align-left" v-if="!!footerComponent">
    <component :is="footerComponent || 'p'" :key="route.path" />
  </v-container>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Component } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const footerComponent = computed(() => {
  const meta = route.meta as Record<string, unknown>
  const footer = meta?.['footer'] as { component?: Component } | undefined
  return footer?.component
})

