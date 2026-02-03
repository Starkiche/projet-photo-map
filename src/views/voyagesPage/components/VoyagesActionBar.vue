<template>
  <AppLayoutActionBar :class="mdAndDown ? ' position-absolute top-0 left-0 rounded-t-0' : ''">
    <template #left-side>
      <AppBtnFilter :disabled="props.isLoading" />

      <BaseBtnTertiary
        id="btn_refresh"
        :disabled="isLoading"
        :icon="mdiRefresh"
        title="Rafraichir"
        @click="$emit('reload-list')"
      />
    </template>
  </AppLayoutActionBar>
</template>

<script setup lang="ts">
import AppBtnFilter from '@/components/app/AppBtnFilter.vue'
import AppLayoutActionBar from '@/components/app/AppLayoutActionBar.vue'
import { mdiRefresh } from '@mdi/js'
import { onMounted } from 'vue'
import { useDisplay } from 'vuetify'

const { mdAndDown } = useDisplay()

interface IProps {
  isLoading?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  isLoading: false
})

defineEmits(['reload-list'])

onMounted(() => {})
</script>
