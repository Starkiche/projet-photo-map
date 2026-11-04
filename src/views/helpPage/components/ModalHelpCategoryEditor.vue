<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="help-editor">
        <div class="help-editor__title">{{ category ? 'Modifier la catégorie' : 'Nouvelle catégorie' }}</div>
        <v-text-field v-model="title" label="Titre" variant="outlined" density="comfortable" rounded="lg" :maxlength="120" autofocus />
        <div class="help-editor__label">Icône</div>
        <HelpIconPicker v-model="icon" />
        <div class="d-flex ga-3 mt-5">
          <BaseBtnPrimary
            v-if="category"
            text="Supprimer"
            variant="text"
            color="error"
            :prepend-icon="mdiTrashCanOutline"
            :disabled="isSaving"
            @click="remove()"
          />
          <v-spacer />
          <BaseBtnPrimary text="Annuler" variant="outlined" :disabled="isSaving" @click="close()" />
          <BaseBtnPrimary text="Enregistrer" :loading="isSaving" :disabled="!title.trim()" @click="save()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import useToast from '@/composables/utils/useToast'
import { helpErrorOf, helpService, type HelpCategory } from '@/services/helpService'
import useModalStore from '@/stores/modalStore'
import { mdiTrashCanOutline } from '@mdi/js'
import { ref } from 'vue'
import HelpIconPicker from './HelpIconPicker.vue'

// Création / modification / suppression (si vide) d'une catégorie du centre d'aide (admin).
const props = defineProps<{ category?: HelpCategory; onSaved: () => void }>()

const { close } = useModalStore()
const toast = useToast()
const title = ref(props.category?.title ?? '')
const icon = ref(props.category?.icon ?? 'mdiFolderOutline')
const isSaving = ref(false)

const save = async () => {
  isSaving.value = true
  try {
    if (props.category) await helpService.updateCategory(props.category.id, title.value.trim(), icon.value)
    else await helpService.createCategory(title.value.trim(), icon.value)
    close()
    props.onSaved()
  } catch (err) {
    toast.displayError({ message: helpErrorOf(err) })
  } finally {
    isSaving.value = false
  }
}

const remove = async () => {
  if (!props.category || !window.confirm(`Supprimer la catégorie « ${props.category.title} » ?`)) return
  isSaving.value = true
  try {
    await helpService.deleteCategory(props.category.id)
    close()
    props.onSaved()
  } catch (err) {
    toast.displayError({ message: helpErrorOf(err) })
  } finally {
    isSaving.value = false
  }
}
</script>

<style scoped>
.help-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 24px;
  width: 460px;
  max-width: 100%;
}

.help-editor__title {
  margin-bottom: 8px;
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.help-editor__label {
  font-size: var(--pm-text-sm);
  font-weight: 700;
}
</style>
