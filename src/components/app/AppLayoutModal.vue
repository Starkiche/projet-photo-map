<template>
  <!-- Modales empilées (ouvertes avec `stacked: true`) rendues sous la modale du dessus, et gardées
       montées : en revenant dessus (close()), elles retrouvent leur état intact. Clé = id stable de
       chaque modale (modalStore), pour que Vue réutilise la même instance. Seule la modale du dessus
       écoute la fermeture. -->
  <!-- Clic à côté = fermer (souris) ; au clavier, Échap (géré par chaque fenêtre, v-dialog). -->
  <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
  <div v-if="state.isOpen && state.component" id="modal-layout" @click.self="close">
    <component
      :is="entry.component"
      v-for="(entry, index) in entries"
      :key="entry.id"
      v-bind="{ ...entry.componentProps, modelValue: true }"
      v-on="index === entries.length - 1 ? { 'update:modelValue': handleModelUpdate, close } : {}"
    />
  </div>
</template>

<script setup lang="ts">
import useModalStore from '@/stores/modalStore'
import { storeToRefs } from 'pinia'
import { computed } from 'vue'

const { close } = useModalStore()
const { state, stack } = storeToRefs(useModalStore())

const entries = computed(() => [...stack.value, state.value])

const handleModelUpdate = (val: unknown) => {
  if (!val) close()
}
</script>
