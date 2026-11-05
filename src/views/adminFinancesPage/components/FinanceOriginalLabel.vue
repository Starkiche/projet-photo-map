<template>
  <v-tooltip location="top" max-width="340" :open-on-click="isTouchScreen" :open-on-hover="!isTouchScreen">
    <template #activator="{ props: tooltipProps }">
      <v-icon
        v-bind="tooltipProps"
        :icon="mdiInformationOutline"
        size="15"
        class="original-label-icon ml-1"
        :aria-label="`Libellé du relevé : ${label}`"
        @click.stop
      />
    </template>
    <div class="fin-small">Libellé du relevé</div>
    <div>{{ label }}</div>
  </v-tooltip>
</template>

<script setup lang="ts">
// Libellé d'origine du relevé derrière un "i", quand une correspondance affiche le vrai nom du
// commerce à sa place : survol sur ordinateur, appui sur écran tactile.
import { mdiInformationOutline } from '@mdi/js'

defineProps<{ label: string }>()

const isTouchScreen = typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches
</script>

<style scoped>
.original-label-icon {
  cursor: help;
  opacity: var(--pm-alpha-60);
  vertical-align: -2px;
}

.original-label-icon:hover {
  opacity: var(--pm-alpha-90);
}
</style>
