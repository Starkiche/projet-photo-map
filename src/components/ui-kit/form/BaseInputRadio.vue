<template>
  <v-radio-group inline :true-icon="mdiCheckCircle" color="red500">
    <template #label>
      <span class="text-body-2">{{ label }}</span>
      <span class="text-red" v-if="required"><strong> *</strong></span>
    </template>
    <v-radio v-for="item in items" :key="item.title" :value="item.value" @click="handleClick(String(item.value))">
      <template #label>
        <BaseTypography :variant="ITypographyVariant.body2" :text="item.title" />
        <BaseToolTip v-if="item.tooltiptext" :label="item.tooltiptext" />
      </template>
    </v-radio>
  </v-radio-group>
</template>

<script lang="ts" setup>
import type { IOptionsInput } from '@/interfaces/IOptions'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { mdiCheckCircle } from '@mdi/js'

interface IProps {
  items: IOptionsInput
  label?: string
  required?: boolean
  handleRadioClick?: (value: string) => void
}

const props = withDefaults(defineProps<IProps>(), {
  items: () => [],
  handleRadioClick: undefined
})

const handleClick = (value: string) => {
  if (props.handleRadioClick) {
    props.handleRadioClick(value)
  }
}
</script>
