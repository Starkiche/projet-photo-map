<template>
  <div
    class="w-fit-content border-sm rounded bg-white pa-1 mb-4"
    :class="{ 'border border-error border-opacity-100': errorMessage }"
  >
    <v-btn-toggle
      v-model="model"
      :disabled="disabled"
      :mandatory="mandatory"
      class="d-flex flex-sm-row h-100"
      density="compact"
    >
      <slot name="content"></slot>
    </v-btn-toggle>
  </div>
  <div>
    <BaseTypography
      v-if="errorMessage && !mandatory"
      :variant="ITypographyVariant.caption"
      class="text-error"
      :text="errorMessage"
    />
  </div>
</template>

<script lang="ts" setup>
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'

const model = defineModel()

interface IProps {
  mandatory?: boolean
  disabled?: boolean
  errorMessage?: string
}

withDefaults(defineProps<IProps>(), {
  mandatory: true,
  disabled: false,
  errorMessage: ''
})
</script>
