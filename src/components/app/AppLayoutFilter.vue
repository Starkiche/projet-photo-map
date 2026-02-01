<template>
  <v-row class="d-flex flex-column ma-4">
    <slot name="content"></slot>
  </v-row>

  <v-row class="w-100 ma-0">
    <v-sheet
      class="d-flex justify-space-between position-fixed w-100 ma-0 px-4 py-3 bottom-0 border-t-sm"
      color="white"
    >
      <slot v-if="slots.footer" name="footer"></slot>
      <template v-else>
        <v-row class="d-flex">
          <v-col cols="4" class="d-flex">
            <BaseBtnTertiary
              id="btn_filter_refresh"
              :prepend-icon="mdiRefresh"
              :text="$t('FinancingRequestListView.filter.action.resetFilter')"
              @click="resetFilters"
            />
          </v-col>

          <v-col cols="8" class="d-flex justify-end gc-2">
            <BaseBtnSecondary
              id="btn_filter_close"
              :prepend-icon="mdiClose"
              :text="$t('FinancingRequestListView.filter.action.closeFilter')"
              @click="globalStore.resetSidebar"
            />

            <BaseBtnPrimary
              id="btn_filter_apply"
              :prepend-icon="mdiCheck"
              :text="$t('FinancingRequestListView.filter.action.applyFilter')"
              type="submit"
            />
          </v-col>
        </v-row>
      </template>
    </v-sheet>
  </v-row>
</template>

<script setup lang="ts">
import { useGlobalStore } from '@/stores/globalStore'
import { mdiCheck, mdiClose, mdiRefresh } from '@mdi/js'
import { onMounted, onUnmounted } from 'vue'

const globalStore = useGlobalStore()

interface IProps {
  resetFilters?: () => void
}

withDefaults(defineProps<IProps>(), {
  resetFilters: () => {}
})

const slots = defineSlots()

const emit = defineEmits(['onSubmit'])

const enterEvent = (e: KeyboardEvent) => {
  if (e.key === 'Enter') {
    emit('onSubmit')
  }
}

onMounted(() => {
  document.body.addEventListener('keypress', enterEvent)
})

onUnmounted(() => {
  document.body.removeEventListener('keypress', enterEvent)
})
</script>
