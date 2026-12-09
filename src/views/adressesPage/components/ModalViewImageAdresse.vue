<template>
  <BaseDialog fullscreen transparent>
    <template #dialog-text>
      <div class="d-flex align-center justify-center w-screen h-screen">
        <div
          class="d-flex flex-column pa-3 rounded-lg position-relative"
          style="flex: 1; max-width: 40vw; max-height: 90vh"
        >
          <div class="d-flex align-center justify-center overflow-hidden rounded-md" style="flex: 1">
            <img :src="src" alt="Photo de l'adresse" style="max-width: 100%; max-height: 100%; object-fit: contain; display: block" />
          </div>
          <PmIconBtn :icon="mdiClose" label="Fermer" tone="danger" style="position: absolute; top: 8px; right: 8px; z-index: 10"
            @click="close()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import useModalStore from '@/stores/modalStore'
import { mdiClose } from '@mdi/js'
import { onMounted, onUnmounted } from 'vue'

defineProps<{ src: string }>()

const { close } = useModalStore()

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    close()
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onUnmounted(() => window.removeEventListener('keydown', handleKeydown))
</script>
