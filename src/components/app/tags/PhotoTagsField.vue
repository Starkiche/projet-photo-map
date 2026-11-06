<template>
  <!-- Tags d'une photo, dans ses détails (panneau PC, feuille du bas sur mobile). Chaque tag ouvre la
       recherche par thème. Ses propres photos : « Ajouter des tags » / « Modifier » ouvre la saisie
       sur place, enregistrée au fur et à mesure (pas de bouton Valider). -->
  <div class="photo-tags">
    <div v-if="!editing" class="d-flex flex-wrap align-center ga-1" :class="{ 'justify-center': centered }">
      <PmChip
        v-for="tag in savedTags"
        :key="tag"
        :text="tag"
        :icon="mdiPound"
        size="sm"
        :title="`Voir les photos « ${tag} »`"
        @click="searchTag(tag)"
      />
      <PmChip
        v-if="editable"
        :text="savedTags.length ? 'Modifier' : 'Ajouter des tags'"
        :icon="savedTags.length ? mdiPencilOutline : mdiTagPlusOutline"
        size="sm"
        @click="openEditor()"
      />
    </div>

    <div v-else class="photo-tags__editor">
      <div class="photo-tags__head">
        <span class="photo-tags__title">
          <v-icon :icon="mdiTagOutline" size="16" />
          Tags
        </span>
        <span class="photo-tags__status" aria-live="polite">
          <template v-if="isSaving">Enregistrement…</template>
          <template v-else-if="justSaved"><v-icon :icon="mdiCheck" size="14" /> Enregistré</template>
        </span>
        <PmBtn text="Terminé" size="sm" variant="text" @click="closeEditor()" />
      </div>

      <TagInput
        ref="inputRef"
        v-model="draft"
        :known="suggestions.known.value"
        :allow-long="savedTags"
        placeholder="Ajouter un tag (mer, montagne, ville…)"
        autofocus
      />
      <p v-if="featuredError" class="photo-tags__warning">
        Cette photo est dans la vitrine de votre profil : elle doit garder au moins un tag.
      </p>

      <TagSuggestionGroups
        class="mt-3"
        :groups="suggestions.groups.value"
        :exclude="draft"
        :is-loading="suggestions.isLoading.value"
        :disabled="draft.length >= MAX_PHOTO_TAGS"
        @add="addSuggestion"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import TagInput from '@/components/app/tags/TagInput.vue'
import TagSuggestionGroups from '@/components/app/tags/TagSuggestionGroups.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import { photoFolderOf } from '@/composables/photos/photoFolder'
import { useTagSuggestions } from '@/composables/photos/useTagSuggestions'
import useToast from '@/composables/utils/useToast'
import { MAX_PHOTO_TAGS } from '@/constants/tagLimits'
import type { IPhoto } from '@/interfaces/IPhoto'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { modifyPhotoEndpoint } from '@/services/photosService'
import useModalStore from '@/stores/modalStore'
import { mdiCheck, mdiPencilOutline, mdiPound, mdiTagOutline, mdiTagPlusOutline } from '@mdi/js'
import { computed, onBeforeUnmount, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    photo?: IPhoto
    // Sa propre photo : tags modifiables.
    editable?: boolean
    centered?: boolean
  }>(),
  { photo: undefined, editable: false, centered: false }
)

const modalStore = useModalStore()
const toast = useToast()
const suggestions = useTagSuggestions()

const SAVE_DELAY_MS = 500
const SAVED_BADGE_MS = 1800

const identity = (p?: IPhoto) => (p ? `${p.dbId ?? ''}:${photoFolderOf(p)}:${p.id}` : '')

// Tags enregistrés (ceux de la photo, puis ceux de nos enregistrements) et saisie en cours.
const savedTags = ref<string[]>([...(props.photo?.tags ?? [])])
const draft = ref<string[]>([...savedTags.value])
const editing = ref(false)
const isSaving = ref(false)
const justSaved = ref(false)
const inputRef = ref<InstanceType<typeof TagInput>>()

const isFeatured = computed(() => props.photo?.isDisplayedOnHomePage === true)
const featuredError = computed(() => isFeatured.value && draft.value.length === 0)

const sameTags = (a: string[], b: string[]) => a.length === b.length && a.every((t, i) => t === b[i])

let saveTimer: ReturnType<typeof setTimeout> | null = null
let savedBadgeTimer: ReturnType<typeof setTimeout> | null = null
let saving: Promise<void> | null = null

// Enregistre `tags` sur `photo` (pris au moment de l'appel : la photo affichée peut changer entre-
// temps) ; une modification faite pendant l'enregistrement repart juste après.
const save = async (photo: IPhoto, tags: string[]) => {
  while (saving) await saving
  const isCurrent = () => identity(photo) === identity(props.photo)
  if (isCurrent() && sameTags(tags, savedTags.value)) return
  // Une photo de la vitrine garde au moins un tag (le backend le refuserait).
  if (photo.isDisplayedOnHomePage && tags.length === 0) return
  const folder = photoFolderOf(photo)
  isSaving.value = true
  saving = (async () => {
    try {
      await modifyPhotoEndpoint(photo.id, folder, { tags })
      suggestions.learn(tags)
      bus.emit(EventBusName.PHOTO_UPDATED, { folder, photo: { ...photo, tags } })
      if (isCurrent()) {
        savedTags.value = tags
        justSaved.value = true
        if (savedBadgeTimer) clearTimeout(savedBadgeTimer)
        savedBadgeTimer = setTimeout(() => (justSaved.value = false), SAVED_BADGE_MS)
      }
    } catch (err) {
      toast.displayError({ message: err instanceof Error ? err.message : 'Impossible d’enregistrer les tags.' })
      if (isCurrent()) draft.value = [...savedTags.value]
    } finally {
      isSaving.value = false
    }
  })()
  await saving
  saving = null
  if (isCurrent() && editing.value && !sameTags(draft.value, savedTags.value)) scheduleSave()
}

const scheduleSave = () => {
  const photo = props.photo
  if (!photo) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    void save(photo, [...draft.value])
  }, SAVE_DELAY_MS)
}

// Saisie pas encore enregistrée envoyée tout de suite (on referme, on change de photo).
const flush = (photo = props.photo) => {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
  if (photo && editing.value && !sameTags(draft.value, savedTags.value)) void save(photo, [...draft.value])
}

watch(draft, (tags) => {
  if (editing.value && !sameTags(tags, savedTags.value)) scheduleSave()
})

const openEditor = () => {
  if (!props.editable || !props.photo) return
  draft.value = [...savedTags.value]
  editing.value = true
  if (props.photo.dbId) void suggestions.load([props.photo.dbId])
}

const closeEditor = () => {
  inputRef.value?.commit()
  flush()
  editing.value = false
}

const addSuggestion = (tag: string) => {
  if (draft.value.length >= MAX_PHOTO_TAGS || draft.value.includes(tag)) return
  draft.value = [...draft.value, tag]
}

// Autre photo affichée (visualiseur) : la saisie de la précédente est enregistrée, l'éditeur se ferme.
watch(
  () => props.photo,
  (photo, previous) => {
    if (identity(photo) !== identity(previous)) {
      flush(previous)
      editing.value = false
      savedTags.value = [...(photo?.tags ?? [])]
      draft.value = [...savedTags.value]
    } else if (!editing.value) {
      savedTags.value = [...(photo?.tags ?? [])]
    }
  }
)

// Tag touché : la recherche par thème sur ce tag.
const searchTag = async (tag: string) => {
  modalStore.close()
  await router.push({ name: RouteName.EXPLORE, query: { tab: 'theme', tags: tag } })
}

onBeforeUnmount(() => {
  if (editing.value) inputRef.value?.commit()
  flush()
  if (savedBadgeTimer) clearTimeout(savedBadgeTimer)
})

defineExpose({ openEditor })
</script>

<style scoped>
.photo-tags__editor {
  padding: 12px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.photo-tags__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.photo-tags__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--pm-text-md);
  font-weight: 800;
}

.photo-tags__status {
  flex: 1;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.photo-tags__warning {
  margin: 6px 0 0;
  font-size: var(--pm-text-xs);
  color: rgb(var(--v-theme-error));
}
</style>
