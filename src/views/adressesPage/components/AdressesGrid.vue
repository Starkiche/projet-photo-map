<template>
  <v-row class="py-3">
    <v-col v-for="adresse in adresses" :key="adresse.id" cols="12">
      <AdressCard :adresse="adresse" />
    </v-col>
  </v-row>
</template>

<script setup lang="ts">
import type { IAdresse } from '../interfaces/IAdresse'
import AdressCard from './AdressCard.vue'

interface Props {
  adresses: IAdresse[]
}

defineProps<Props>()
</script>
