<template>
  <v-overlay :model-value="isWakingUp" persistent z-index="9999" class="d-flex align-center justify-center">
    <div class="text-center pa-8">
      <v-progress-circular indeterminate size="64" color="primary" class="mb-6" />
      <div class="text-white text-h6 font-weight-bold mb-3">
        Démarrage du serveur en cours...
      </div>
      <div class="text-white text-body-2" style="opacity: 0.7">
        Le serveur s'est mis en veille après 15 min d'inactivité.<br />
        Cela peut prendre jusqu'à 40 secondes.
      </div>
    </div>
  </v-overlay>
</template>

<script setup lang="ts">
import { useColdStartStore } from '@/stores/coldStartStore'
import { storeToRefs } from 'pinia'

const { isWakingUp } = storeToRefs(useColdStartStore())
</script>
