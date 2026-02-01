<template>
  <v-chip :class="statusInfos?.tagBg" :color="statusInfos?.borderColor" label>
    <v-icon v-if="statusInfos?.icon" :icon="statusInfos.icon" :color="statusInfos.iconColor" start></v-icon>
    <BaseTypography class="font-weight-semiBold text-black500" :text="label" :variant="ITypographyVariant.body2" />
  </v-chip>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { STATUS_DOCUMENT } from '@/interfaces/Status'
import { mdiCheck, mdiClockOutline } from '@mdi/js'
import { computed } from 'vue'

interface IProps {
  status: STATUS_DOCUMENT
  label: string
}

const props = defineProps<IProps>()

const statusInfos = computed(() => {
  switch (props.status) {
    case STATUS_DOCUMENT.UPLOADED:
      return { icon: mdiCheck, tagBg: 'bg-green50', iconColor: 'green700', borderColor: 'green100' }
    case STATUS_DOCUMENT.VALIDATED:
      return { icon: mdiClockOutline, tagBg: 'bg-blue50', iconColor: 'blue700', borderColor: 'blue100' }
    case STATUS_DOCUMENT.NO_STATUS:
    default:
      return null
  }
})
</script>
