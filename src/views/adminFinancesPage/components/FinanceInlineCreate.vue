<template>
  <div v-if="isCreating" class="d-flex align-center ga-2">
    <v-text-field
      ref="nameField"
      v-model="newName"
      :placeholder="placeholder"
      density="compact"
      variant="outlined"
      rounded="lg"
      hide-details
      @keyup.enter="submit"
      @keyup.esc="cancel"
    />
    <v-btn :icon="mdiCheck" size="small" color="primary" variant="flat" :disabled="!newName.trim()" @click="submit" />
    <v-btn :icon="mdiClose" size="small" variant="text" @click="cancel" />
  </div>
  <v-btn v-else :prepend-icon="icon" variant="outlined" rounded="lg" class="flex-grow-1" @click="startCreating">
    {{ label }}
  </v-btn>
</template>

<script setup lang="ts">
import { mdiCheck, mdiClose } from '@mdi/js'
import { nextTick, ref } from 'vue'

defineProps<{ label: string; placeholder: string; icon: string }>()
const emit = defineEmits<{ create: [name: string] }>()

const isCreating = ref(false)
const newName = ref('')
const nameField = ref<{ focus: () => void } | null>(null)

// Focus explicite : `autofocus` ne se redéclenche pas de façon fiable au remontage du champ
const startCreating = async () => {
  isCreating.value = true
  await nextTick()
  nameField.value?.focus()
}

const submit = () => {
  if (!newName.value.trim()) return
  emit('create', newName.value.trim())
  cancel()
}

const cancel = () => {
  isCreating.value = false
  newName.value = ''
}
</script>
