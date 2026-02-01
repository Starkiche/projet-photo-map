<template>
  <BaseBtnTertiary
    id="btn_filter"
    :text="labelFilter"
    @click="toggleSidebar"
    :prepend-icon="mdiTune"
    :class="isActiveFilters ? 'bg-black500' : 'unset'"
  />
</template>

<script setup lang="ts">
import { i18n } from '@/plugins/i18n'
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

const labelFilter = computed(() =>
  i18n.global.t(`base.filters.toolbarBtn.${isActiveFilters.value ? 'active' : 'inactive'}`)
)

const toggleSidebar = () => {
  toggle_sidebar.value = !toggle_sidebar.value
}
</script>
