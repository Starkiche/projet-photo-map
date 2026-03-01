<template>
  <v-row class="py-3">
    <v-col v-for="adresse in adresses" :key="adresse.id" cols="12">
      <AdresseCard :adresse="adresse" />
    </v-col>
  </v-row>
</template>

<script setup lang="ts">
import type { IAdresse } from '../interfaces/IAdresse'
import AdresseCard from './AdresseCard.vue'

interface Props {
  adresses: IAdresse[]
}

defineProps<Props>()
</script>
