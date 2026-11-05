<template>
  <v-tooltip :location="location" :color="color" :content-class="color === 'white' ? 'tooltip-white' : undefined">
    <template #activator="{ props }">
      <v-icon v-bind="props" :icon="icon" />
    </template>
    <BaseTypography :variant="variant" :text="label" :style="preWrap ? 'white-space: pre-line' : undefined" />
  </v-tooltip>
</template>

<script lang="ts" setup>
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { mdiInformationOutline } from '@mdi/js'

interface IProps {
  label: string
  icon?: string
  location?: 'start' | 'end'
  variant?: ITypographyVariant
  preWrap?: boolean
  color?: string
}

withDefaults(defineProps<IProps>(), {
  label: '',
  icon: mdiInformationOutline,
  location: 'end',
  variant: ITypographyVariant.body3,
  preWrap: false,
  color: undefined
})
</script>

<style>
.tooltip-white {
  background: white !important;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-90)) !important;
  box-shadow: var(--pm-shadow-md) !important;
  border: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-12)) !important;
}
</style>
