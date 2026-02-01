<template>
  <v-list
    class="border ma-0 pa-0 w-100 sticky d-flex flex-row flex-md-column flex-sm-wrap flex-wrap flex-md-nowrap position-sticky top-0"
    density="compact"
  >
    <v-list-item
      class="flex-1-1 border-b-sm pa-4"
      v-for="(item, i) in items"
      :key="i"
      :value="item"
      color="primary"
      variant="plain"
      :to="{ name: item.name }"
      v-can-access="item?.accessRights"
    >
      <template v-slot:prepend>
        <v-icon :icon="item.icon"></v-icon>
      </template>

      <v-list-item-title class="">{{ item.label }}</v-list-item-title>
    </v-list-item>
  </v-list>
</template>

<script setup lang="ts">
import type { RIGHTS } from '@/interfaces/Rights'
import { type RouteRecordName } from 'vue-router'

interface IProps {
  items?: {
    name?: RouteRecordName
    icon?: string
    label?: string
    accessRights?: RIGHTS[]
  }[]
}
withDefaults(defineProps<IProps>(), {
  isBackBtn: false,
  items: () => [{ name: 'string', icon: 'string', label: 'string' }]
})
</script>
