<template>
  <div v-if="!mobile">
    <BaseBtnLink
      class="nav-btn"
      v-for="(item, i) in items"
      :key="i"
      v-can-access="item?.accessRights"
      :prepend-icon="item.icon"
      :text="item.label"
      :to="{ name: item.name, query: item.query }"
    />
  </div>

  <BaseBtnLink
    v-else
    class="nav-btn"
    v-for="(item, i) in items"
    :key="i"
    v-can-access="item?.accessRights"
    :to="{ name: item.name, query: item.query }"
    :icon="item.icon"
    max-width="2.5em"
  />
</template>

<script setup lang="ts">
import type { RIGHTS } from '@/interfaces/Rights'
import { type RouteRecordName } from 'vue-router'
import { useDisplay } from 'vuetify'
import type { RouteLocationNormalized } from 'vue-router'

const { mobile } = useDisplay()

interface IProps {
  items?: {
    name?: RouteRecordName
    icon?: string
    label?: string
    query?: RouteLocationNormalized['query']
    accessRights?: RIGHTS[]
  }[]
}
withDefaults(defineProps<IProps>(), {
  isBackBtn: false,
  items: () => [{ name: 'string', icon: 'string', label: 'string' }]
})
</script>
