<template>
  <v-expansion-panels id="locam-group-by-date" class="rounded" v-model="openPanel" elevation="0">
    <v-expansion-panel height="3rem" maxHeight="3rem" class="pa-0">
      <v-expansion-panel-title class="bg-mainBg font-weight-semiBold px-0 pl-1 height-3">
        <slot name="expansion-panel-title"></slot>
      </v-expansion-panel-title>

      <v-expansion-panel-text class="ma-0 pa-0 bg-mainBg">
        <slot name="expansion-panel-text"></slot>
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
</template>

<script lang="ts" setup>
import { ref } from 'vue'

const openPanel = ref([0])
</script>
