<template>
  <BaseDialog max-width="1500">
    <template #dialog-text>
      <AdresseCard :adresse="adresse" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import type { IAdresse } from '../interfaces/IAdresse'
import AdresseCard from './AdresseCard.vue'

defineProps<{ adresse: IAdresse }>()
</script>
