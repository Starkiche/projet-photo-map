<template>
  <v-menu v-model="isOpen" :close-on-content-click="false" location="bottom end" max-width="340">
    <template #activator="{ props: menuProps }">
      <v-btn
        v-bind="menuProps"
        :icon="comment ? mdiCommentTextOutline : mdiCommentPlusOutline"
        :color="comment ? 'primary' : undefined"
        size="x-small"
        variant="text"
        :title="comment ? 'Modifier le commentaire' : 'Ajouter un commentaire'"
      />
    </template>
    <v-card rounded="lg" class="pa-3" min-width="300">
      <v-textarea
        v-model="draft"
        placeholder="Ex : resto avec Paul, remboursé moitié"
        variant="outlined"
        density="compact"
        rows="3"
        auto-grow
        hide-details
        autofocus
        maxlength="1000"
        @keydown.enter.exact.prevent="save"
        @keydown.esc="isOpen = false"
      />
      <div class="d-flex align-center ga-2 mt-2">
        <span class="fin-small text-medium-emphasis">Entrée pour valider</span>
        <v-spacer />
        <v-btn v-if="comment" size="small" variant="text" color="error" @click="clear">Effacer</v-btn>
        <v-btn size="small" color="primary" variant="flat" rounded="pill" @click="save">Enregistrer</v-btn>
      </div>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import { mdiCommentPlusOutline, mdiCommentTextOutline } from '@mdi/js'
import { ref, watch } from 'vue'

const props = defineProps<{ comment: string }>()
const emit = defineEmits<{ save: [comment: string] }>()

const isOpen = ref(false)
const draft = ref('')

const save = () => {
  isOpen.value = false
  if (draft.value.trim() !== props.comment) emit('save', draft.value.trim())
}

const clear = () => {
  isOpen.value = false
  emit('save', '')
}

// Brouillon réinitialisé à chaque ouverture : fermer sans valider annule la saisie
watch(isOpen, (open) => {
  if (open) draft.value = props.comment
})
</script>
