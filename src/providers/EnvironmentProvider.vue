<template>
  <slot></slot>
</template>

<script setup lang="ts">
import { useGetConfig } from '@/composables/config/useGetConfig'
import { useGlobalStore } from '@/stores/globalStore'
import { storeToRefs } from 'pinia'
import { computed, onMounted, watch } from 'vue'

const { is_loading } = storeToRefs(useGlobalStore())

const { doRequest: getConfig, isLoading: isLoadingConfig } = useGetConfig()

const isLoading = computed(() => {
  return isLoadingConfig.value
})

onMounted(async () => {
  await getConfig()
})

watch(isLoading, () => {
  is_loading.value = isLoading.value
})
</script>
