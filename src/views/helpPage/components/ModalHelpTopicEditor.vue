<template>
  <BaseDialog :fullscreen="mobile" card-class="rounded-xl">
    <template #dialog-text>
      <div class="topic-editor" :class="{ 'topic-editor--mobile': mobile }">
        <div class="topic-editor__head">
          <div class="topic-editor__title">{{ topic ? 'Modifier le sujet' : 'Nouveau sujet' }}</div>
          <button type="button" class="topic-editor__close" aria-label="Fermer" :disabled="isSaving" @click="close()">
            <v-icon :icon="mdiClose" size="20" />
          </button>
        </div>

        <div class="topic-editor__body">
          <div class="topic-editor__row">
            <v-text-field v-model="form.title" label="Titre" variant="outlined" density="comfortable" rounded="lg" :maxlength="120" />
            <v-select
              v-model="form.categoryId"
              :items="categories"
              item-title="title"
              item-value="id"
              label="Catégorie"
              variant="outlined"
              density="comfortable"
              rounded="lg"
            />
          </div>
          <v-text-field
            v-model="form.summary"
            label="Résumé (sous le titre de la carte)"
            variant="outlined"
            density="comfortable"
            rounded="lg"
            :maxlength="200"
            counter
          />

          <div class="topic-editor__label">Icône de la carte</div>
          <HelpIconPicker v-model="form.icon" />

          <div class="topic-editor__content-head">
            <div class="topic-editor__label">Contenu</div>
            <v-btn-toggle v-model="tab" mandatory density="compact" rounded="lg" color="primary">
              <v-btn value="edit" size="small">Écrire</v-btn>
              <v-btn value="preview" size="small">Aperçu</v-btn>
            </v-btn-toggle>
            <v-spacer />
            <v-btn
              v-if="tab === 'edit'"
              size="small"
              variant="tonal"
              color="primary"
              :prepend-icon="mdiImagePlusOutline"
              :loading="isUploading"
              @click="fileInputRef?.click()"
            >
              Capture
            </v-btn>
            <input ref="fileInputRef" type="file" accept="image/*" class="d-none" @change="onImageSelected" />
          </div>
          <template v-if="tab === 'edit'">
            <textarea
              ref="textareaRef"
              v-model="form.content"
              class="topic-editor__textarea"
              placeholder="Texte en Markdown : ## Titre, **gras**, - liste, > astuce…"
            />
            <div class="topic-editor__hint">
              Markdown : <code>## Titre</code>, <code>**gras**</code>, <code>- liste</code>, <code>1. étape</code>,
              <code>&gt; astuce</code>. « Capture » insère une image à l'emplacement du curseur.
            </div>
          </template>
          <div v-else class="topic-editor__preview">
            <HelpMarkdown :content="form.content" />
          </div>

          <label class="topic-editor__switch">
            <v-switch v-model="form.published" color="primary" density="compact" hide-details inset />
            <span>{{ form.published ? 'Publié : visible par tous les utilisateurs' : 'Brouillon : visible par les admins seulement' }}</span>
          </label>
        </div>

        <div class="topic-editor__footer">
          <BaseBtnPrimary
            v-if="topic"
            text="Supprimer"
            variant="text"
            color="error"
            :prepend-icon="mdiTrashCanOutline"
            :disabled="isSaving"
            @click="remove()"
          />
          <v-spacer />
          <BaseBtnPrimary text="Annuler" variant="outlined" :disabled="isSaving" @click="close()" />
          <BaseBtnPrimary text="Enregistrer" :prepend-icon="mdiCheck" :loading="isSaving" :disabled="!canSave" @click="save()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import useToast from '@/composables/utils/useToast'
import { helpErrorOf, helpService, type HelpCategory, type HelpTopic, type HelpTopicInput, type HelpTopicSummary } from '@/services/helpService'
import useModalStore from '@/stores/modalStore'
import { mdiCheck, mdiClose, mdiImagePlusOutline, mdiTrashCanOutline } from '@mdi/js'
import { computed, nextTick, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'
import HelpIconPicker from './HelpIconPicker.vue'
import HelpMarkdown from './HelpMarkdown.vue'

// Création / modification / suppression d'un sujet du centre d'aide (admin) : titre, catégorie,
// résumé, icône, contenu Markdown avec aperçu et captures (envoyées sur R2), publié / brouillon.
const props = defineProps<{
  categories: HelpCategory[]
  // Sujet existant (sans contenu : relu ici) ou catégorie de départ pour un nouveau sujet.
  topic?: HelpTopicSummary | HelpTopic
  categoryId?: number
  onSaved: (topic: HelpTopicSummary | null) => void
}>()

const { close } = useModalStore()
const toast = useToast()
const { mobile } = useDisplay()

const form = ref<HelpTopicInput>({
  categoryId: props.topic?.categoryId ?? props.categoryId ?? props.categories[0]?.id ?? 0,
  title: props.topic?.title ?? '',
  summary: props.topic?.summary ?? '',
  icon: props.topic?.icon ?? 'mdiHelpCircleOutline',
  content: props.topic && 'content' in props.topic ? props.topic.content : '',
  published: props.topic?.published ?? true
})
const tab = ref<'edit' | 'preview'>('edit')
const isSaving = ref(false)
const isUploading = ref(false)
const fileInputRef = ref<HTMLInputElement>()
const textareaRef = ref<HTMLTextAreaElement>()

const canSave = computed(() => !!form.value.title.trim() && !!form.value.categoryId)

onMounted(async () => {
  if (props.topic && !('content' in props.topic)) {
    try {
      form.value.content = (await helpService.topic(props.topic.slug)).content
    } catch (err) {
      toast.displayError({ message: helpErrorOf(err, 'Impossible de charger le contenu.') })
    }
  }
})

// Capture : envoyée puis insérée à l'emplacement du curseur.
const onImageSelected = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  isUploading.value = true
  try {
    const url = await helpService.uploadImage(file)
    const el = textareaRef.value
    const at = el?.selectionStart ?? form.value.content.length
    const snippet = `\n\n![Capture](${url})\n\n`
    form.value.content = form.value.content.slice(0, at) + snippet + form.value.content.slice(at)
    await nextTick()
    el?.focus()
    el?.setSelectionRange(at + snippet.length, at + snippet.length)
  } catch (err) {
    toast.displayError({ message: helpErrorOf(err, "La capture n'a pas pu être envoyée.") })
  } finally {
    isUploading.value = false
  }
}

const save = async () => {
  isSaving.value = true
  try {
    const input = { ...form.value, title: form.value.title.trim(), summary: form.value.summary.trim() }
    const saved = props.topic ? await helpService.updateTopic(props.topic.id, input) : await helpService.createTopic(input)
    toast.displaySuccess({ message: props.topic ? 'Sujet enregistré.' : 'Sujet créé.', hideCloseButton: true })
    close()
    props.onSaved(saved)
  } catch (err) {
    toast.displayError({ message: helpErrorOf(err) })
  } finally {
    isSaving.value = false
  }
}

const remove = async () => {
  if (!props.topic || !window.confirm(`Supprimer « ${props.topic.title} » ?`)) return
  isSaving.value = true
  try {
    await helpService.deleteTopic(props.topic.id)
    close()
    props.onSaved(null)
  } catch (err) {
    toast.displayError({ message: helpErrorOf(err) })
  } finally {
    isSaving.value = false
  }
}
</script>

<style scoped>
.topic-editor {
  display: flex;
  flex-direction: column;
  width: 820px;
  max-width: 100%;
  max-height: 92vh;
}

.topic-editor--mobile {
  width: 100%;
  height: 100dvh;
  max-height: none;
}

.topic-editor__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px 10px;
}

.topic-editor__title {
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.topic-editor__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: inherit;
  cursor: pointer;
}

.topic-editor__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 20px 12px;
}

.topic-editor__row {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 12px;
}

.topic-editor--mobile .topic-editor__row {
  grid-template-columns: 1fr;
  gap: 0;
}

.topic-editor__label {
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.topic-editor__content-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

.topic-editor__textarea {
  width: 100%;
  min-height: 320px;
  padding: 12px 14px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-surface));
  color: inherit;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--pm-text-md);
  line-height: 1.55;
  resize: vertical;
  outline: none;
}

.topic-editor__textarea:focus {
  border-color: rgb(var(--v-theme-primary));
}

.topic-editor__hint {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.topic-editor__preview {
  min-height: 320px;
  padding: 12px 16px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-md);
}

.topic-editor__switch {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: var(--pm-text-md);
  font-weight: 600;
  cursor: pointer;
}

.topic-editor__footer {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px calc(16px + env(safe-area-inset-bottom));
  border-top: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}
</style>
