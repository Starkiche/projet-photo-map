<template>
  <!-- Ses photos sans tag dans l'album (typiquement juste après un ajout) : en un appui, leur ajouter
       les thèmes de l'album comme tags, ou choisir les tags (fenêtre de lot). Refermé, le bandeau ne
       revient que si d'autres photos sans tag arrivent. -->
  <div v-if="visible" class="untagged-banner" role="status">
    <span class="untagged-banner__icon">
      <v-icon :icon="mdiTagPlusOutline" size="20" />
    </span>
    <div class="untagged-banner__body">
      <span class="untagged-banner__title">{{ title }}</span>
      <span class="untagged-banner__text">
        {{
          suggested.length
            ? `Leur ajouter ${quoted} ?`
            : 'Les tags permettent de les retrouver dans la recherche par thème.'
        }}
      </span>
      <div class="d-flex flex-wrap ga-2 mt-2">
        <PmBtn v-if="suggested.length" :text="applyLabel" size="sm" :loading="isSaving" @click="apply()" />
        <PmBtn
          :text="suggested.length ? 'Choisir les tags' : 'Ajouter des tags'"
          size="sm"
          :variant="suggested.length ? 'outline' : 'fill'"
          :disabled="isSaving"
          @click="emit('choose', suggested)"
        />
      </div>
    </div>
    <PmIconBtn :icon="mdiClose" label="Masquer" size="sm" class="untagged-banner__close" @click="dismiss()" />
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import useToast from '@/composables/utils/useToast'
import { themeTag } from '@/constants/themeTags'
import { normalizeTag } from '@/helpers/tags.helper'
import type { IPhoto } from '@/interfaces/IPhoto'
import { bulkUpdatePhotoTags, type IBulkTagsResult } from '@/services/photoTagsService'
import { mdiClose, mdiTagPlusOutline } from '@mdi/js'
import { computed, ref } from 'vue'

const props = defineProps<{
  folder: string
  // Ses photos de l'album sans aucun tag.
  photos: IPhoto[]
  // Thèmes de l'album (clés de PHOTOGRAPHY_INTERESTS).
  albumThemes: string[]
}>()
const emit = defineEmits<{ updated: [updated: IBulkTagsResult['updated']]; choose: [presetTags: string[]] }>()

const toast = useToast()
const isSaving = ref(false)

// Refermé à N photos sans tag : affiché de nouveau seulement au-delà (nouvelles photos ajoutées).
const storageKey = computed(() => `pm-untagged-banner:${props.folder}`)
const dismissedAt = ref(Number(localStorage.getItem(storageKey.value) ?? 0))
const visible = computed(() => props.photos.length > dismissedAt.value)

const count = computed(() => props.photos.length)
const title = computed(() =>
  count.value > 1
    ? `${count.value.toLocaleString('fr-FR')} de vos photos n’ont pas de tag`
    : 'Une de vos photos n’a pas de tag'
)
const suggested = computed(() => [...new Set(props.albumThemes.map((key) => normalizeTag(themeTag(key))))].slice(0, 5))
const quoted = computed(() => suggested.value.map((t) => `« ${t} »`).join(', '))
const applyLabel = computed(() =>
  count.value > 1 ? `Ajouter aux ${count.value.toLocaleString('fr-FR')} photos` : 'Ajouter'
)

const dismiss = () => {
  dismissedAt.value = count.value
  localStorage.setItem(storageKey.value, String(count.value))
}

const apply = async () => {
  const dbIds = props.photos.map((p) => p.dbId).filter((id): id is number => id !== undefined)
  if (!dbIds.length || !suggested.value.length) return
  isSaving.value = true
  try {
    const result = await bulkUpdatePhotoTags(dbIds, suggested.value, [])
    toast.displaySuccess({
      message: `Tags ajoutés à ${result.updated.length.toLocaleString('fr-FR')} photo${result.updated.length > 1 ? 's' : ''}.`,
      hideCloseButton: true
    })
    emit('updated', result.updated)
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : 'Impossible d’ajouter les tags.' })
  } finally {
    isSaving.value = false
  }
}
</script>

<style scoped>
.untagged-banner {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin: 4px 0 12px;
  padding: 12px 8px 12px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-18));
}

.untagged-banner__icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-primary));
}

.untagged-banner__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.untagged-banner__title {
  font-size: var(--pm-text-md);
  font-weight: 800;
}

.untagged-banner__text {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.untagged-banner__close {
  flex-shrink: 0;
}
</style>
