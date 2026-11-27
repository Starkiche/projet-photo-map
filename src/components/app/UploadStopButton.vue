<template>
  <!-- « Arrêter l'envoi » de photos (modal d'ajout, création d'album, barre du bas), en deux temps pour
       éviter un arrêt par mégarde. L'envoi s'arrête à la fin du lot en cours (`stopping`). -->
  <span class="d-inline-flex flex-wrap align-center justify-center ga-2">
    <PmBtn v-if="stopping" variant="text" :size="size" text="Arrêt après le lot en cours…" loading disabled />
    <template v-else-if="confirming">
      <span class="pm-text-sm">Arrêter l'envoi ?</span>
      <PmBtn variant="text" :size="size" text="Non" @click="confirming = false" />
      <PmBtn :size="size" tone="danger" text="Oui, arrêter" @click="stop" />
    </template>
    <PmBtn v-else variant="outline" :size="size" tone="danger" :icon="mdiStopCircleOutline" text="Arrêter l'envoi" @click="confirming = true" />
  </span>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { mdiStopCircleOutline } from '@mdi/js'
import { ref } from 'vue'

withDefaults(defineProps<{ stopping?: boolean; size?: 'sm' | 'md' }>(), { stopping: false, size: 'md' })
const emit = defineEmits<{ stop: [] }>()

const confirming = ref(false)
const stop = () => {
  confirming.value = false
  emit('stop')
}
</script>
