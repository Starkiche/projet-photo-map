<template>
  <v-row class="pa-2 d-flex justify-space-between">
    <v-col cols="12" class="pa-0 text-grey800">
      <BaseTypography :text="label" :variant="ITypographyVariant.body2" />
    </v-col>
    <v-col cols="12" class="pa-0 text-md-right">
      <BaseInputTextarea
        :model-value="value"
        :value="value"
        class="font-weight-semiBold"
        rows="2"
        variant="filled"
        auto-grow
      />
    </v-col>
  </v-row>

  <v-row class="pa-2" v-if="divider">
    <BaseDivider />
  </v-row>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'

interface IProps {
  label: string
  value?: string
  divider?: boolean
}

withDefaults(defineProps<IProps>(), {
  label: '',
  value: 'string',
  divider: false
})
</script>
