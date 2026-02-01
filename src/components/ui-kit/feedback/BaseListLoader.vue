<template>
  <div class="d-flex flex-column align-center justify-center full-height">
    <v-progress-circular indeterminate color="grey700" size="55" width="4" class="mb-3" />
    <BaseTypography :variant="ITypographyVariant.subtitle1" text="Chargement en cours..." />
  </div>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
</script>
