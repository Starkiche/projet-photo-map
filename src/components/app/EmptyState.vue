<template>
  <div class="d-flex flex-column align-center justify-center text-center pa-8" style="gap: 12px">
    <v-icon :icon="icon" size="56" color="grey" />
    <BaseTypography :text="title" :variant="ITypographyVariant.h3" class="font-weight-bold" />
    <BaseTypography
      v-if="subtitle"
      :text="subtitle"
      :variant="ITypographyVariant.body2"
      class="text-medium-emphasis"
      style="max-width: 420px"
    />
    <PmBtn v-if="ctaText" :text="ctaText" :icon="ctaIcon" class="mt-2" @click="$emit('cta-click')" />
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'

defineProps<{
  icon: string
  title: string
  subtitle?: string
  ctaText?: string
  ctaIcon?: string
}>()

defineEmits<{ 'cta-click': [] }>()
</script>
