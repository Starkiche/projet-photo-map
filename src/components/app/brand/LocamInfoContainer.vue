<template>
  <v-row class="pa-0 d-flex justify-space-between align-center">
    <v-col cols="12" md="6" class="pa-0 text-grey800">
      <BaseTypography :text="label" :variant="ITypographyVariant.body2" />
    </v-col>
    <v-col cols="12" md="6" class="d-flex justify-end align-center pa-0 text-md-right">
      <slot name="action"></slot>
      <BaseTypography :variant="ITypographyVariant.body2" :text="valueText" class="font-weight-semiBold" />
    </v-col>
  </v-row>

  <v-row class="pa-1" v-if="divider">
    <BaseDivider />
  </v-row>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { computed } from 'vue'

interface IProps {
  label: string
  value?: string
  divider?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  label: '',
  value: '',
  divider: false
})

const valueText = computed(() => {
  return props.value ? String(props.value) : ''
})
</script>
