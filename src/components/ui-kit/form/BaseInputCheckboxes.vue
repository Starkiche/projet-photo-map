<template>
  <v-checkbox hide-details :center-affix="false" color="red500 rounded-xl">
    <template #label>
      <aside class="d-flex flex-column">
        <div class="d-flex flex-row align-center gap-2">
          <BaseTypography v-if="!!label" :text="label" :variant="ITypographyVariant.body2" />
          <v-icon v-if="icon" :icon="icon" size="small" class="mx-1" />
        </div>
        <div class="d-flex flex-row">
          <BaseTypography v-if="!!subLabel" :text="subLabel" :variant="ITypographyVariant.body2" />
          <span class="text-red mt-n2" v-if="required">*</span>
        </div>
      </aside>
    </template>
  </v-checkbox>
</template>

<script lang="ts" setup>
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'

interface IProps {
  required?: boolean
  label?: string
  subLabel?: string
  icon?: string
}
withDefaults(defineProps<IProps>(), {
  required: false
})
</script>
