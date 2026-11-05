<template>
  <PmBtn variant="outline" id="btn_filter" text="Filter la liste" @click="toggleSidebar" :icon="mdiTune" :class="isActiveFilters ? 'bg-black500' : 'unset'" />
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { useGlobalStore } from '@/stores/globalStore'
import { mdiTune } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const { toggle_sidebar } = storeToRefs(useGlobalStore())
const route = useRoute()

const isActiveFilters = computed((): boolean => {
  const ignoreKeys = new Set(['page', 'sort', 'typeSearch'])

  return Object.entries(route.query).some(
    ([key, value]) => !ignoreKeys.has(key) && value !== '' && !(Array.isArray(value) && value.length === 0)
  )
})

const toggleSidebar = () => {
  toggle_sidebar.value = !toggle_sidebar.value
}
</script>
