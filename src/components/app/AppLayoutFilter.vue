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
            <PmBtn variant="outline" id="btn_filter_refresh" :icon="mdiRefresh" text="Réinitialiser" @click="resetFilters" />
          </v-col>

          <v-col cols="8" class="d-flex justify-end gc-2">
            <PmBtn id="btn_filter_close" :icon="mdiClose" text="Fermer" @click="globalStore.resetSidebar" />

            <PmBtn id="btn_filter_apply" :icon="mdiCheck" text="Appliquer" type="submit" />
          </v-col>
        </v-row>
      </template>
    </v-sheet>
  </v-row>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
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
