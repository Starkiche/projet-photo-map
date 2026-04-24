<template>
  <BaseDialog max-width="1500">
    <template #dialog-text> 
      <AdresseCardMobile v-if="mobile" :adresse="adresse" />
      <AdresseCard v-else :adresse="adresse" no-margin />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import type { IAdresse } from '../interfaces/IAdresse'
import { useDisplay } from 'vuetify'
import AdresseCard from './AdresseCard.vue'
import AdresseCardMobile from './AdresseCardMobile.vue'

defineProps<{ adresse: IAdresse }>()
const { mobile } = useDisplay()
</script>
