<template>
  <v-tooltip :location="location">
    <template #activator="{ props }">
      <v-icon v-bind="props" :icon="icon" />
    </template>
    <BaseTypography :variant="variant" :text="label" />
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
}

withDefaults(defineProps<IProps>(), {
  label: '',
  icon: mdiInformationOutline,
  location: 'end',
  variant: ITypographyVariant.body3
})
</script>
